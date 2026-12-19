import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../components/AuthProvider';
import {
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import type {
  ContactRequestRecord,
  LocationEntry,
  MatchNotification,
  TransferListing,
} from '../types';

const DISMISSED_NOTIF_KEY = 'nepal_teacher_dismissed_notifs_v2';

function readLocalDismissed(): string[] {
  try {
    const raw = window.localStorage.getItem(DISMISSED_NOTIF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
    }
  } catch {
    // Ignore
  }
  return [];
}

function mapDocToListing(
  id: string,
  data: Record<string, unknown>,
  uid: string
): TransferListing {
  const rawLocations = Array.isArray(data.desiredLocations) ? data.desiredLocations : [];
  const desiredLocations: LocationEntry[] = rawLocations
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .slice(0, 5)
    .map((loc) => ({
      province: String(loc.province ?? '').slice(0, 80),
      district: String(loc.district ?? '').slice(0, 80),
      palika: String(loc.palika ?? '').slice(0, 120),
      ward: loc.ward ? String(loc.ward).slice(0, 10) : undefined,
    }));

  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? ''),
    phone: '',
    level: String(data.level ?? ''),
    subject: String(data.subject ?? ''),
    appointmentType: String(data.appointmentType ?? ''),
    appointmentDate: data.appointmentDate ? String(data.appointmentDate) : undefined,
    grade: data.grade ? String(data.grade) : undefined,
    transferType:
      data.transferType === 'अन्तर-पालिका' ? 'अन्तर-पालिका' : 'अन्तर-जिल्ला',
    currentProvince: String(data.currentProvince ?? ''),
    currentDistrict: String(data.currentDistrict ?? ''),
    currentPalika: String(data.currentPalika ?? ''),
    currentWard: data.currentWard ? String(data.currentWard) : undefined,
    school: String(data.school ?? ''),
    desiredLocations,
    remarks: String(data.remarks ?? ''),
    createdAt: String(data.createdAtLabel ?? ''),
    isMine: data.ownerId === uid,
    isHidden: Boolean(data.isHidden),
  };
}

function sanitizeDesiredLocations(locations: LocationEntry[]) {
  return locations.slice(0, 5).map((loc) => ({
    province: String(loc.province ?? '').trim().slice(0, 80),
    district: String(loc.district ?? '').trim().slice(0, 80),
    palika: String(loc.palika ?? '').trim().slice(0, 120),
    ...(loc.ward ? { ward: String(loc.ward).trim().slice(0, 10) } : {}),
  }));
}

export function useTransferStore() {
  const { user, authReady } = useAuth();
  const [listings, setListings] = useState<TransferListing[]>([]);
  const [loading, setLoading] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [checkedDocs, setCheckedDocs] = useState<string[]>([]);
  const [contactRequests, setContactRequests] = useState<Record<string, ContactRequestRecord>>({});
  const [notifications, setNotifications] = useState<MatchNotification[]>([]);
  const [dismissedNotificationIds, setDismissedNotificationIds] =
    useState<string[]>(readLocalDismissed);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DISMISSED_NOTIF_KEY,
        JSON.stringify(dismissedNotificationIds)
      );
    } catch {
      // Ignore
    }
  }, [dismissedNotificationIds]);

  const reloadData = useCallback(async () => {
    if (!user) {
      setListings([]);
      setSavedIds([]);
      setCheckedDocs([]);
      setContactRequests({});
      setNotifications([]);
      return;
    }

    setLoading(true);
    try {
      // 1. Load own listings + active matching pool (zero composite index needed)
      const [mineSnap, activeSnap, contactsSnap, profileSnap, sentReqSnap] =
        await Promise.all([
          getDocs(
            query(
              collection(db, 'transfer_listings'),
              where('ownerId', '==', user.uid),
              limit(20)
            )
          ),
          getDocs(
            query(
              collection(db, 'transfer_listings'),
              where('isHidden', '==', false),
              limit(150)
            )
          ),
          getDocs(
            query(
              collection(db, 'transfer_contacts'),
              where('ownerId', '==', user.uid),
              limit(20)
            )
          ),
          getDoc(doc(db, 'users', user.uid)),
          getDocs(
            query(
              collection(db, 'contact_requests'),
              where('senderId', '==', user.uid),
              limit(50)
            )
          ),
        ]);

      const contactsByListingId = new Map<string, { phone: string; email?: string }>();
      contactsSnap.docs.forEach((d) => {
        const data = d.data();
        contactsByListingId.set(d.id, {
          phone: String(data.phone ?? ''),
          email: data.email ? String(data.email) : undefined,
        });
      });

      const merged = new Map<string, TransferListing>();
      activeSnap.docs.forEach((d) => {
        merged.set(d.id, mapDocToListing(d.id, d.data() as Record<string, unknown>, user.uid));
      });
      mineSnap.docs.forEach((d) => {
        const item = mapDocToListing(d.id, d.data() as Record<string, unknown>, user.uid);
        const ownContact = contactsByListingId.get(d.id);
        if (ownContact) {
          item.phone = ownContact.phone;
          item.email = ownContact.email;
        }
        merged.set(d.id, item);
      });
      setListings(Array.from(merged.values()));

      if (profileSnap.exists()) {
        const pData = profileSnap.data();
        setSavedIds(Array.isArray(pData.savedIds) ? pData.savedIds.slice(0, 100) : []);
        setCheckedDocs(Array.isArray(pData.checkedDocs) ? pData.checkedDocs.slice(0, 50) : []);
      } else {
        setSavedIds([]);
        setCheckedDocs([]);
      }

      const reqMap: Record<string, ContactRequestRecord> = {};
      sentReqSnap.docs.forEach((d) => {
        const data = d.data();
        const targetId = String(data.recipientListingId ?? '');
        if (!targetId) return;
        reqMap[targetId] = {
          listingId: targetId,
          requestId: d.id,
          requestedAt: data.createdAt?.toDate
            ? data.createdAt.toDate().toISOString().split('T')[0]
            : '',
          note: String(data.note ?? ''),
          status:
            data.status === 'accepted'
              ? 'accepted'
              : data.status === 'declined'
              ? 'declined'
              : 'pending',
          recipientPhone: data.recipientPhone ? String(data.recipientPhone) : undefined,
        };
      });
      setContactRequests(reqMap);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'transfer_listings');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    void reloadData();
  }, [authReady, reloadData]);

  const persistUserPrefs = useCallback(
    async (nextSaved: string[], nextChecked: string[]) => {
      if (!user) return;
      const userRef = doc(db, 'users', user.uid);
      const path = `users/${user.uid}`;
      try {
        const existing = await getDoc(userRef);
        if (existing.exists()) {
          await updateDoc(userRef, {
            displayName: (user.displayName ?? 'शिक्षक').slice(0, 120),
            savedIds: nextSaved.slice(0, 100),
            checkedDocs: nextChecked.slice(0, 50),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(userRef, {
            displayName: (user.displayName ?? 'शिक्षक').slice(0, 120),
            savedIds: nextSaved.slice(0, 100),
            checkedDocs: nextChecked.slice(0, 50),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user]
  );

  const addListing = useCallback(
    async (listing: TransferListing): Promise<TransferListing | null> => {
      if (!user) return null;
      const safeId = makeSafeDocId('listing');
      const createdAtLabel = listing.createdAt || new Date().toLocaleDateString('en-CA');
      const listingRef = doc(db, 'transfer_listings', safeId);
      const contactRef = doc(db, 'transfer_contacts', safeId);

      const cleanListingData: Record<string, unknown> = {
        ownerId: user.uid,
        name: listing.name.trim().slice(0, 120),
        level: listing.level.trim().slice(0, 80),
        subject: listing.subject.trim().slice(0, 80),
        appointmentType: listing.appointmentType.trim().slice(0, 80),
        ...(listing.appointmentDate
          ? { appointmentDate: listing.appointmentDate.trim().slice(0, 40) }
          : {}),
        ...(listing.grade ? { grade: listing.grade.trim().slice(0, 60) } : {}),
        transferType:
          listing.transferType === 'अन्तर-पालिका' ? 'अन्तर-पालिका' : 'अन्तर-जिल्ला',
        currentProvince: listing.currentProvince.trim().slice(0, 80),
        currentDistrict: listing.currentDistrict.trim().slice(0, 80),
        currentPalika: listing.currentPalika.trim().slice(0, 120),
        ...(listing.currentWard
          ? { currentWard: listing.currentWard.trim().slice(0, 10) }
          : {}),
        school: listing.school.trim().slice(0, 180),
        desiredLocations: sanitizeDesiredLocations(listing.desiredLocations),
        remarks: listing.remarks.trim().slice(0, 800),
        isHidden: Boolean(listing.isHidden),
        createdAtLabel: createdAtLabel.slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const cleanContactData: Record<string, unknown> = {
        ownerId: user.uid,
        listingId: safeId,
        phone: listing.phone.trim().slice(0, 20),
        ...(listing.email?.trim() ? { email: listing.email.trim().slice(0, 160) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        const batch = writeBatch(db);
        batch.set(listingRef, cleanListingData);
        batch.set(contactRef, cleanContactData);
        await batch.commit();

        const created: TransferListing = {
          ...listing,
          id: safeId,
          ownerId: user.uid,
          createdAt: createdAtLabel,
          isMine: true,
        };
        setListings((prev) => [created, ...prev]);
        return created;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `transfer_listings/${safeId}`);
      }
    },
    [user]
  );

  const updateListing = useCallback(
    async (updated: TransferListing) => {
      if (!user || !updated.isMine) return;
      const listingRef = doc(db, 'transfer_listings', updated.id);
      const contactRef = doc(db, 'transfer_contacts', updated.id);
      try {
        const batch = writeBatch(db);
        batch.update(listingRef, {
          name: updated.name.trim().slice(0, 120),
          level: updated.level.trim().slice(0, 80),
          subject: updated.subject.trim().slice(0, 80),
          appointmentType: updated.appointmentType.trim().slice(0, 80),
          ...(updated.appointmentDate
            ? { appointmentDate: updated.appointmentDate.trim().slice(0, 40) }
            : {}),
          ...(updated.grade ? { grade: updated.grade.trim().slice(0, 60) } : {}),
          transferType:
            updated.transferType === 'अन्तर-पालिका' ? 'अन्तर-पालिका' : 'अन्तर-जिल्ला',
          currentProvince: updated.currentProvince.trim().slice(0, 80),
          currentDistrict: updated.currentDistrict.trim().slice(0, 80),
          currentPalika: updated.currentPalika.trim().slice(0, 120),
          ...(updated.currentWard
            ? { currentWard: updated.currentWard.trim().slice(0, 10) }
            : {}),
          school: updated.school.trim().slice(0, 180),
          desiredLocations: sanitizeDesiredLocations(updated.desiredLocations),
          remarks: updated.remarks.trim().slice(0, 800),
          isHidden: Boolean(updated.isHidden),
          updatedAt: serverTimestamp(),
        });
        batch.update(contactRef, {
          phone: updated.phone.trim().slice(0, 20),
          ...(updated.email?.trim() ? { email: updated.email.trim().slice(0, 160) } : {}),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

        setListings((prev) =>
          prev.map((item) =>
            item.id === updated.id && item.isMine ? { ...updated, isMine: true } : item
          )
        );
        setNotifications((prev) => prev.filter((n) => n.myListingId !== updated.id));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `transfer_listings/${updated.id}`);
      }
    },
    [user]
  );

  const toggleListingHidden = useCallback(
    async (id: string): Promise<boolean> => {
      const target = listings.find((item) => item.id === id && item.isMine);
      if (!user || !target) return false;
      const nowHidden = !target.isHidden;
      try {
        await updateDoc(doc(db, 'transfer_listings', id), {
          isHidden: nowHidden,
          updatedAt: serverTimestamp(),
        });
        setListings((prev) =>
          prev.map((item) =>
            item.id === id && item.isMine ? { ...item, isHidden: nowHidden } : item
          )
        );
        return nowHidden;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `transfer_listings/${id}`);
      }
    },
    [user, listings]
  );

  const deleteListing = useCallback(
    async (id: string) => {
      const target = listings.find((item) => item.id === id && item.isMine);
      if (!user || !target) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'transfer_listings', id));
        batch.delete(doc(db, 'transfer_contacts', id));
        await batch.commit();

        setListings((prev) => prev.filter((item) => item.id !== id));
        setSavedIds((prev) => prev.filter((s) => s !== id));
        setNotifications((prev) =>
          prev.filter((n) => n.myListingId !== id && n.partnerListingId !== id)
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `transfer_listings/${id}`);
      }
    },
    [user, listings]
  );

  const toggleSave = useCallback(
    (id: string): boolean => {
      let isNowSaved = false;
      setSavedIds((prev) => {
        const exists = prev.includes(id);
        isNowSaved = !exists;
        const next = exists ? prev.filter((savedId) => savedId !== id) : [...prev, id];
        void persistUserPrefs(next, checkedDocs);
        return next;
      });
      return isNowSaved;
    },
    [checkedDocs, persistUserPrefs]
  );

  const sendContactRequest = useCallback(
    async (listingId: string, note: string) => {
      if (!user) return;
      const recipient = listings.find((l) => l.id === listingId);
      const myListing = listings.find((l) => l.isMine && !l.isHidden);
      if (!recipient?.ownerId || !myListing) return;

      const reqId = makeSafeDocId('creq');
      const requestedAt = new Date().toLocaleDateString('en-CA');
      try {
        await setDoc(doc(db, 'contact_requests', reqId), {
          senderId: user.uid,
          recipientId: recipient.ownerId,
          senderListingId: myListing.id,
          recipientListingId: recipient.id,
          senderName: myListing.name.slice(0, 120),
          senderPhone: myListing.phone.slice(0, 20),
          note: note.trim().slice(0, 500),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setContactRequests((prev) => ({
          ...prev,
          [listingId]: {
            listingId,
            requestId: reqId,
            requestedAt,
            note: note.trim(),
            status: 'pending',
          },
        }));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `contact_requests/${reqId}`);
      }
    },
    [user, listings]
  );

  const cancelContactRequest = useCallback(
    async (listingId: string) => {
      const existing = contactRequests[listingId];
      if (!user || !existing?.requestId) return;
      try {
        await deleteDoc(doc(db, 'contact_requests', existing.requestId));
        setContactRequests((prev) => {
          const next = { ...prev };
          delete next[listingId];
          return next;
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `contact_requests/${existing.requestId}`
        );
      }
    },
    [user, contactRequests]
  );

  const toggleDocCheck = useCallback(
    (docId: string) => {
      setCheckedDocs((prev) => {
        const exists = prev.includes(docId);
        const next = exists ? prev.filter((id) => id !== docId) : [...prev, docId];
        void persistUserPrefs(savedIds, next);
        return next;
      });
    },
    [savedIds, persistUserPrefs]
  );

  const resetDocChecklist = useCallback(() => {
    setCheckedDocs([]);
    void persistUserPrefs(savedIds, []);
  }, [savedIds, persistUserPrefs]);

  const addNotifications = useCallback((incoming: MatchNotification[]) => {
    if (incoming.length === 0) return;
    setNotifications((prev) => {
      const existingIds = new Set(prev.map((n) => n.id));
      const dismissedIds = new Set(dismissedNotificationIds);
      const fresh = incoming.filter(
        (n) => !existingIds.has(n.id) && !dismissedIds.has(n.id)
      );
      if (fresh.length === 0) return prev;
      return [...fresh, ...prev];
    });
  }, [dismissedNotificationIds]);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setDismissedNotificationIds((prev) =>
      Array.from(new Set([...prev, ...notifications.map((n) => n.id)]))
    );
    setNotifications([]);
  }, [notifications]);

  return {
    listings,
    loading,
    savedIds,
    contactRequests,
    checkedDocs,
    notifications,
    dismissedNotificationIds,
    reloadData,
    addListing,
    updateListing,
    toggleListingHidden,
    deleteListing,
    toggleSave,
    sendContactRequest,
    cancelContactRequest,
    toggleDocCheck,
    resetDocChecklist,
    addNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
  };
}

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
  isQuotaExceededError,
  makeChatId,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import type {
  BlockedUserRecord,
  ContactRequestRecord,
  IncomingContactRequestRecord,
  LocationEntry,
  MatchNotification,
  ReportReason,
  TransferListing,
} from '../types';
import {
  dedupeInFlight,
  isInQuotaCooldown,
  markQuotaCooldown,
  readUltraCache,
  readVaultCache,
  subscribeCacheSync,
  writeUltraCache,
} from '../utils/cache';
import { getAdaptiveCacheTtlMs } from '../utils/network';

const DISMISSED_NOTIF_KEY = 'nepal_teacher_dismissed_notifs_v2';
const TRANSFER_CACHE_TTL_MS = 2 * 60 * 60 * 1000;
const RARE_DATA_TTL_MS = 24 * 60 * 60 * 1000;
const PROFILE_EXISTS_PREFIX = 'shikshak_profile_exists_v1_';

function readProfileExists(uid: string): boolean {
  try {
    return window.localStorage.getItem(`${PROFILE_EXISTS_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

function markProfileExists(uid: string, exists: boolean): void {
  try {
    if (exists) window.localStorage.setItem(`${PROFILE_EXISTS_PREFIX}${uid}`, '1');
    else window.localStorage.removeItem(`${PROFILE_EXISTS_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}

interface CachedTransferData {
  listings: TransferListing[];
  savedIds: string[];
  contactRequests: Record<string, ContactRequestRecord>;
  incomingRequests: IncomingContactRequestRecord[];
  blockedUsers: BlockedUserRecord[];
  consentAccepted?: boolean;
  rareSyncedAt?: number;
}

const CONSENT_STORAGE_PREFIX = 'shikshak_consent_v1_';

function readLocalConsent(uid: string): boolean {
  try {
    return window.localStorage.getItem(`${CONSENT_STORAGE_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

function writeLocalConsent(uid: string): void {
  try {
    window.localStorage.setItem(`${CONSENT_STORAGE_PREFIX}${uid}`, '1');
  } catch {
    // Ignore storage errors
  }
}

function readTransferCache(uid: string): { data: CachedTransferData; fresh: boolean } | null {
  const hit = readUltraCache<CachedTransferData>(`transfer_${uid}`);
  if (!hit || !hit.value || !Array.isArray(hit.value.listings)) return null;
  return { data: hit.value, fresh: hit.fresh };
}

function writeTransferCache(uid: string, data: CachedTransferData) {
  writeUltraCache(`transfer_${uid}`, data, getAdaptiveCacheTtlMs(TRANSFER_CACHE_TTL_MS));
}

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
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [contactRequests, setContactRequests] = useState<Record<string, ContactRequestRecord>>({});
  const [incomingRequests, setIncomingRequests] = useState<IncomingContactRequestRecord[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserRecord[]>([]);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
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

  const reloadData = useCallback(async (force = false) => {
    if (!user) {
      setListings([]);
      setSavedIds([]);
      setConsentAccepted(false);
      setContactRequests({});
      setIncomingRequests([]);
      setBlockedUsers([]);
      setQuotaExceeded(false);
      setNotifications([]);
      return;
    }

    const vaultHit = await readVaultCache<CachedTransferData>(`transfer_${user.uid}`);
    const localHit = vaultHit && Array.isArray(vaultHit.value?.listings) ? null : readTransferCache(user.uid);
    const cachedHit =
      vaultHit && Array.isArray(vaultHit.value?.listings)
        ? vaultHit
        : localHit
        ? { value: localHit.data, fresh: localHit.fresh }
        : null;
    const cached = cachedHit?.value ?? null;
    if (cached) {
      setListings(cached.listings);
      setSavedIds(cached.savedIds);
      setConsentAccepted(Boolean(cached.consentAccepted || readLocalConsent(user.uid)));
      setContactRequests(cached.contactRequests);
      setIncomingRequests(cached.incomingRequests);
      setBlockedUsers(cached.blockedUsers);
      if (!force && cachedHit?.fresh) {
        return;
      }
    } else if (readLocalConsent(user.uid)) {
      setConsentAccepted(true);
    }

    if (!force && isInQuotaCooldown()) {
      setQuotaExceeded(true);
      return;
    }

    if (!cached || force) {
      setLoading(true);
    }
    try {
      const rareFresh =
        !force &&
        Boolean(cached?.rareSyncedAt) &&
        Date.now() - (cached?.rareSyncedAt ?? 0) < getAdaptiveCacheTtlMs(RARE_DATA_TTL_MS);

      // Deduplicate in-flight loads + skip rarely-changing queries when 24h cache is fresh
      const [
        mineRes,
        activeRes,
        contactsRes,
        profileRes,
        sentReqRes,
        receivedReqRes,
        blockedRes,
      ] = await dedupeInFlight(`transfer_load_${user.uid}`, () =>
        Promise.allSettled([
          getDocs(
            query(
              collection(db, 'transfer_listings'),
              where('ownerId', '==', user.uid),
              limit(5)
            )
          ),
          getDocs(
            query(
              collection(db, 'transfer_listings'),
              where('isHidden', '==', false),
              limit(60)
            )
          ),
          rareFresh
            ? Promise.resolve(null)
            : getDocs(
                query(
                  collection(db, 'transfer_contacts'),
                  where('ownerId', '==', user.uid),
                  limit(5)
                )
              ),
          rareFresh
            ? Promise.resolve(null)
            : getDoc(doc(db, 'users', user.uid)),
          getDocs(
            query(
              collection(db, 'contact_requests'),
              where('senderId', '==', user.uid),
              limit(15)
            )
          ),
          getDocs(
            query(
              collection(db, 'contact_requests'),
              where('recipientId', '==', user.uid),
              limit(15)
            )
          ),
          rareFresh
            ? Promise.resolve(null)
            : getDocs(
                query(
                  collection(db, 'blocked_users'),
                  where('ownerId', '==', user.uid),
                  limit(20)
                )
              ),
        ])
      );

      const rejectedReasons = [
        mineRes,
        activeRes,
        contactsRes,
        profileRes,
        sentReqRes,
        receivedReqRes,
        blockedRes,
      ]
        .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
        .map((r) => r.reason);
      const hitQuota = rejectedReasons.some((reason) => isQuotaExceededError(reason));
      if (hitQuota) markQuotaCooldown();
      setQuotaExceeded(hitQuota);

      if (mineRes.status === 'rejected' && !isQuotaExceededError(mineRes.reason)) {
        console.error('Failed to load own transfer_listings:', mineRes.reason);
      }
      if (activeRes.status === 'rejected' && !isQuotaExceededError(activeRes.reason)) {
        console.error('Failed to load active transfer_listings:', activeRes.reason);
      }
      if (contactsRes.status === 'rejected' && !isQuotaExceededError(contactsRes.reason)) {
        console.error('Failed to load transfer_contacts:', contactsRes.reason);
      }
      if (profileRes.status === 'rejected' && !isQuotaExceededError(profileRes.reason)) {
        console.error('Failed to load user profile:', profileRes.reason);
      }
      if (sentReqRes.status === 'rejected' && !isQuotaExceededError(sentReqRes.reason)) {
        console.error('Failed to load sent contact_requests:', sentReqRes.reason);
      }
      if (receivedReqRes.status === 'rejected' && !isQuotaExceededError(receivedReqRes.reason)) {
        console.error('Failed to load received contact_requests:', receivedReqRes.reason);
      }
      if (blockedRes.status === 'rejected' && !isQuotaExceededError(blockedRes.reason)) {
        console.error('Failed to load blocked_users:', blockedRes.reason);
      }

      let nextListings = cached?.listings ?? [];
      let nextSavedIds = cached?.savedIds ?? [];
      let nextConsentAccepted = Boolean(cached?.consentAccepted || readLocalConsent(user.uid));
      let nextContactRequests = cached?.contactRequests ?? {};
      let nextIncoming = cached?.incomingRequests ?? [];
      let nextBlocked = cached?.blockedUsers ?? [];

      const contactsByListingId = new Map<string, { phone: string; email?: string }>();
      // Seed from cache so skipped 24h contacts query never drops own phone/email
      if (cached?.listings) {
        cached.listings.forEach((l) => {
          if (l.isMine && l.phone) {
            contactsByListingId.set(l.id, { phone: l.phone, email: l.email });
          }
        });
      }
      if (contactsRes.status === 'fulfilled' && contactsRes.value) {
        contactsRes.value.docs.forEach((d) => {
          const data = d.data();
          contactsByListingId.set(d.id, {
            phone: String(data.phone ?? ''),
            email: data.email ? String(data.email) : undefined,
          });
        });
      }

      if (activeRes.status === 'fulfilled' || mineRes.status === 'fulfilled') {
        const merged = new Map<string, TransferListing>();
        if (activeRes.status === 'fulfilled') {
          activeRes.value.docs.forEach((d) => {
            merged.set(d.id, mapDocToListing(d.id, d.data() as Record<string, unknown>, user.uid));
          });
        }
        if (mineRes.status === 'fulfilled') {
          mineRes.value.docs.forEach((d) => {
            const item = mapDocToListing(d.id, d.data() as Record<string, unknown>, user.uid);
            const ownContact = contactsByListingId.get(d.id);
            if (ownContact) {
              item.phone = ownContact.phone;
              item.email = ownContact.email;
            }
            merged.set(d.id, item);
          });
        }
        nextListings = Array.from(merged.values());
        setListings(nextListings);
      }

      if (profileRes.status === 'fulfilled' && profileRes.value) {
        if (profileRes.value.exists()) {
          markProfileExists(user.uid, true);
          const pData = profileRes.value.data();
          nextSavedIds = Array.isArray(pData.savedIds) ? pData.savedIds.slice(0, 100) : [];
          if (pData.consentAccepted === true) {
            nextConsentAccepted = true;
            writeLocalConsent(user.uid);
          }
        } else {
          markProfileExists(user.uid, false);
          nextSavedIds = [];
        }
        setSavedIds(nextSavedIds);
        setConsentAccepted(nextConsentAccepted);
      }

      if (sentReqRes.status === 'fulfilled') {
        const reqMap: Record<string, ContactRequestRecord> = {};
        sentReqRes.value.docs.forEach((d) => {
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
        nextContactRequests = reqMap;
        setContactRequests(reqMap);
      }

      if (receivedReqRes.status === 'fulfilled') {
        const loadedIncoming: IncomingContactRequestRecord[] = receivedReqRes.value.docs.map((d) => {
          const data = d.data();
          return {
            requestId: d.id,
            senderId: String(data.senderId ?? ''),
            senderListingId: String(data.senderListingId ?? ''),
            recipientListingId: String(data.recipientListingId ?? ''),
            senderName: String(data.senderName ?? 'शिक्षक'),
            senderPhone: data.senderPhone ? String(data.senderPhone) : undefined,
            note: String(data.note ?? ''),
            status:
              data.status === 'accepted'
                ? 'accepted'
                : data.status === 'declined'
                ? 'declined'
                : 'pending',
            requestedAt: data.createdAt?.toDate
              ? data.createdAt.toDate().toISOString().split('T')[0]
              : '',
          };
        });
        nextIncoming = loadedIncoming;
        setIncomingRequests(loadedIncoming);
      }

      if (blockedRes.status === 'fulfilled' && blockedRes.value) {
        const loadedBlocked: BlockedUserRecord[] = blockedRes.value.docs.map((d) => {
          const data = d.data();
          return {
            blockId: d.id,
            blockedUserId: String(data.blockedUserId ?? ''),
            blockedName: String(data.blockedName ?? 'शिक्षक'),
          };
        });
        nextBlocked = loadedBlocked;
        setBlockedUsers(loadedBlocked);
      }

      const nextRareSyncedAt =
        !rareFresh &&
        contactsRes.status === 'fulfilled' &&
        profileRes.status === 'fulfilled' &&
        blockedRes.status === 'fulfilled'
          ? Date.now()
          : cached?.rareSyncedAt;

      if (!hitQuota) {
        writeTransferCache(user.uid, {
          listings: nextListings,
          savedIds: nextSavedIds,
          contactRequests: nextContactRequests,
          incomingRequests: nextIncoming,
          blockedUsers: nextBlocked,
          consentAccepted: nextConsentAccepted,
          rareSyncedAt: nextRareSyncedAt,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    void reloadData();
  }, [authReady, reloadData]);

  useEffect(() => {
    if (!user) return;
    const key = `transfer_${user.uid}`;
    return subscribeCacheSync((msg) => {
      if (msg.type === 'QUOTA_COOLDOWN') {
        setQuotaExceeded(true);
        return;
      }
      if (msg.type === 'CACHE_UPDATED' && msg.key === key) {
        void readVaultCache<CachedTransferData>(key).then((hit) => {
          if (hit && hit.value && Array.isArray(hit.value.listings)) {
            setListings(hit.value.listings);
            setSavedIds(hit.value.savedIds);
            setContactRequests(hit.value.contactRequests);
            setIncomingRequests(hit.value.incomingRequests);
            setBlockedUsers(hit.value.blockedUsers);
          }
        });
      }
    });
  }, [user]);

  const persistUserPrefs = useCallback(
    async (nextSaved: string[]) => {
      if (!user) return;
      const userRef = doc(db, 'users', user.uid);
      const path = `users/${user.uid}`;
      const localConsent = readLocalConsent(user.uid);
      const knownExists = readProfileExists(user.uid);
      try {
        if (knownExists) {
          const payload: Record<string, unknown> = {
            displayName: (user.displayName ?? 'शिक्षक').slice(0, 120),
            savedIds: nextSaved.slice(0, 100),
            checkedDocs: [],
            updatedAt: serverTimestamp(),
          };
          if (localConsent) {
            payload.consentAccepted = true;
            payload.consentAcceptedAt = new Date().toISOString().slice(0, 40);
          }
          await updateDoc(userRef, payload);
          return;
        }
        const existing = await getDoc(userRef);
        if (existing.exists()) {
          markProfileExists(user.uid, true);
          const existingData = existing.data() as Record<string, unknown>;
          const payload: Record<string, unknown> = {
            displayName: (user.displayName ?? 'शिक्षक').slice(0, 120),
            savedIds: nextSaved.slice(0, 100),
            checkedDocs: [],
            updatedAt: serverTimestamp(),
          };
          if (localConsent && existingData.consentAccepted !== true) {
            payload.consentAccepted = true;
            payload.consentAcceptedAt = new Date().toISOString().slice(0, 40);
          }
          await updateDoc(userRef, payload);
        } else {
          const payload: Record<string, unknown> = {
            displayName: (user.displayName ?? 'शिक्षक').slice(0, 120),
            savedIds: nextSaved.slice(0, 100),
            checkedDocs: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (localConsent) {
            payload.consentAccepted = true;
            payload.consentAcceptedAt = new Date().toISOString().slice(0, 40);
          }
          await setDoc(userRef, payload);
          markProfileExists(user.uid, true);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user]
  );

  const recordConsent = useCallback(async () => {
    if (!user) return;
    const alreadyLocal = readLocalConsent(user.uid);
    writeLocalConsent(user.uid);
    setConsentAccepted(true);
    const cached = readTransferCache(user.uid);
    if (cached?.data) {
      writeTransferCache(user.uid, { ...cached.data, consentAccepted: true });
    }
    if (alreadyLocal && readProfileExists(user.uid)) return;

    const userRef = doc(db, 'users', user.uid);
    const path = `users/${user.uid}`;
    const acceptedAt = new Date().toISOString().slice(0, 40);
    try {
      if (readProfileExists(user.uid)) {
        await updateDoc(userRef, {
          displayName: (user.displayName ?? 'शिक्षक').slice(0, 120),
          consentAccepted: true,
          consentAcceptedAt: acceptedAt,
          updatedAt: serverTimestamp(),
        });
        return;
      }
      const existing = await getDoc(userRef);
      if (existing.exists()) {
        markProfileExists(user.uid, true);
        const existingData = existing.data() as Record<string, unknown>;
        if (existingData.consentAccepted === true) return;
        await updateDoc(userRef, {
          displayName: (user.displayName ?? 'शिक्षक').slice(0, 120),
          consentAccepted: true,
          consentAcceptedAt: acceptedAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          displayName: (user.displayName ?? 'शिक्षक').slice(0, 120),
          savedIds: savedIds.slice(0, 100),
          checkedDocs: [],
          consentAccepted: true,
          consentAcceptedAt: acceptedAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        markProfileExists(user.uid, true);
      }
    } catch (error) {
      if (isQuotaExceededError(error)) {
        markQuotaCooldown();
        setQuotaExceeded(true);
        return;
      }
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, [user, savedIds]);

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
        void persistUserPrefs(next);
        return next;
      });
      return isNowSaved;
    },
    [persistUserPrefs]
  );

  const sendContactRequest = useCallback(
    async (listingId: string, note: string, senderListingId?: string) => {
      if (!user) return;
      const recipient = listings.find((l) => l.id === listingId);
      const myListing =
        (senderListingId
          ? listings.find((l) => l.id === senderListingId && l.isMine && !l.isHidden)
          : undefined) ?? listings.find((l) => l.isMine && !l.isHidden);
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

  const respondToContactRequest = useCallback(
    async (requestId: string, recipientListingId: string, decision: 'accepted' | 'declined') => {
      if (!user) return;
      const myListing = listings.find((l) => l.id === recipientListingId && l.isMine);
      const path = `contact_requests/${requestId}`;
      try {
        const payload: Record<string, unknown> = {
          status: decision,
          updatedAt: serverTimestamp(),
        };
        if (decision === 'accepted' && myListing?.phone) {
          payload.recipientPhone = myListing.phone.slice(0, 20);
        }
        await updateDoc(doc(db, 'contact_requests', requestId), payload);
        setIncomingRequests((prev) =>
          prev.map((r) => (r.requestId === requestId ? { ...r, status: decision } : r))
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, listings]
  );

  const blockUser = useCallback(
    async (blockedUserId: string, blockedName: string) => {
      if (!user || !blockedUserId || blockedUserId === user.uid) return;
      const blockId = makeChatId(user.uid, blockedUserId);
      const path = `blocked_users/${blockId}`;
      try {
        await setDoc(doc(db, 'blocked_users', blockId), {
          ownerId: user.uid,
          blockedUserId,
          blockedName: (blockedName || 'शिक्षक').slice(0, 120),
          createdAt: serverTimestamp(),
        });
        setBlockedUsers((prev) =>
          prev.some((b) => b.blockedUserId === blockedUserId)
            ? prev
            : [...prev, { blockId, blockedUserId, blockedName: blockedName || 'शिक्षक' }]
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user]
  );

  const unblockUser = useCallback(
    async (blockedUserId: string) => {
      if (!user) return;
      const existing = blockedUsers.find((b) => b.blockedUserId === blockedUserId);
      const blockId = existing?.blockId ?? makeChatId(user.uid, blockedUserId);
      const path = `blocked_users/${blockId}`;
      try {
        await deleteDoc(doc(db, 'blocked_users', blockId));
        setBlockedUsers((prev) => prev.filter((b) => b.blockedUserId !== blockedUserId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, blockedUsers]
  );

  const submitUserReport = useCallback(
    async (input: {
      reportedUserId: string;
      reportedListingId?: string;
      reportedName: string;
      reason: ReportReason;
      details?: string;
    }) => {
      if (!user || !input.reportedUserId || input.reportedUserId === user.uid) return;
      const reportId = makeSafeDocId('urep');
      const path = `user_reports/${reportId}`;
      const payload: Record<string, unknown> = {
        reporterId: user.uid,
        reportedUserId: input.reportedUserId,
        reportedName: (input.reportedName || 'शिक्षक').slice(0, 120),
        reason: input.reason,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.reportedListingId) {
        payload.reportedListingId = input.reportedListingId.slice(0, 128);
      }
      if (input.details?.trim()) {
        payload.details = input.details.trim().slice(0, 500);
      }
      try {
        await setDoc(doc(db, 'user_reports', reportId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user]
  );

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
    quotaExceeded,
    savedIds,
    consentAccepted,
    contactRequests,
    incomingRequests,
    blockedUsers,
    notifications,
    dismissedNotificationIds,
    reloadData,
    recordConsent,
    addListing,
    updateListing,
    toggleListingHidden,
    deleteListing,
    toggleSave,
    sendContactRequest,
    cancelContactRequest,
    respondToContactRequest,
    blockUser,
    unblockUser,
    submitUserReport,
    addNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
  };
}

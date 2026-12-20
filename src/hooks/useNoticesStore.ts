import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../components/AuthProvider';
import type { ShareNoticePayload } from '../components/ShareNoticeModal';
import {
  db,
  handleFirestoreError,
  isQuotaExceededError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import type { SaruwaNotice } from '../types';
import { sanitizeExternalUrl, sanitizeNoticeImageUrl } from '../utils/url';

const SEEN_NOTICE_IDS_KEY = 'nepal_teacher_seen_notice_ids_v2';
const REPORTED_NOTICE_IDS_KEY = 'nepal_teacher_reported_notice_ids_v2';
const CACHED_NOTICES_KEY = 'shikshak_cached_notices_v1';
const NOTICES_CACHE_TTL_MS = 30 * 60 * 1000;

interface CachedNoticesEnvelope {
  savedAt: number;
  items: SaruwaNotice[];
}

function readCachedNotices(): CachedNoticesEnvelope | null {
  try {
    const raw = window.localStorage.getItem(CACHED_NOTICES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedNoticesEnvelope>;
    if (typeof parsed.savedAt === 'number' && Array.isArray(parsed.items)) {
      return { savedAt: parsed.savedAt, items: parsed.items as SaruwaNotice[] };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeCachedNotices(items: SaruwaNotice[]) {
  const sliced = items.slice(0, 40);
  try {
    const payload: CachedNoticesEnvelope = {
      savedAt: Date.now(),
      items: sliced,
    };
    window.localStorage.setItem(CACHED_NOTICES_KEY, JSON.stringify(payload));
  } catch {
    // Fallback: cache notice text/links without large base64 images so notices stay visible
    try {
      const compact: CachedNoticesEnvelope = {
        savedAt: Date.now(),
        items: sliced.map((item) =>
          item.imageUrl && item.imageUrl.startsWith('data:')
            ? { ...item, imageUrl: undefined }
            : item
        ),
      };
      window.localStorage.setItem(CACHED_NOTICES_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors
    }
  }
}

function readIdList(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

interface UseNoticesOptions {
  onNewLiveNotice?: (notice: SaruwaNotice) => void;
}

export function useNoticesStore(options?: UseNoticesOptions) {
  const { user } = useAuth();
  const [notices, setNotices] = useState<SaruwaNotice[]>(
    () => readCachedNotices()?.items ?? []
  );
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>(() => readIdList(SEEN_NOTICE_IDS_KEY));
  const [reportedIds, setReportedIds] = useState<string[]>(() =>
    readIdList(REPORTED_NOTICE_IDS_KEY)
  );
  const onNewLiveNoticeRef = useRef(options?.onNewLiveNotice);
  onNewLiveNoticeRef.current = options?.onNewLiveNotice;
  const selfSubmittedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      window.localStorage.setItem(SEEN_NOTICE_IDS_KEY, JSON.stringify(seenIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [seenIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(REPORTED_NOTICE_IDS_KEY, JSON.stringify(reportedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [reportedIds]);

  // Cached fetch on public saruwa_notices to stay well within Firestore free daily read limits
  useEffect(() => {
    let cancelled = false;
    const cached = readCachedNotices();
    if (cached && cached.items.length > 0 && Date.now() - cached.savedAt < NOTICES_CACHE_TTL_MS) {
      return;
    }

    const loadNotices = async () => {
      const noticesPath = 'saruwa_notices';
      try {
        const q = query(
          collection(db, noticesPath),
          where('isPublic', '==', true),
          limit(25)
        );
        const snapshot = await getDocs(q);
        if (cancelled) return;

        const items: SaruwaNotice[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId ? String(data.ownerId) : undefined,
            title: String(data.title ?? ''),
            location: data.location ? String(data.location) : undefined,
            sourceType: (data.sourceType ?? 'Facebook') as SaruwaNotice['sourceType'],
            postedByName: data.postedByName ? String(data.postedByName) : undefined,
            imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
            externalUrl: data.externalUrl ? String(data.externalUrl) : undefined,
            description: String(data.description ?? ''),
            publishedAt: String(data.publishedAt ?? ''),
            reportCount: typeof data.reportCount === 'number' ? data.reportCount : 0,
            isPublic: Boolean(data.isPublic),
          };
        });

        items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id));
        setQuotaExceeded(false);
        setNotices(items);
        writeCachedNotices(items);
      } catch (error) {
        if (cancelled) return;
        if (isQuotaExceededError(error)) {
          setQuotaExceeded(true);
          console.warn('Firestore daily read quota exceeded while loading notices.');
          return;
        }
        console.error('Failed to load saruwa_notices:', error);
      }
    };

    void loadNotices();
    return () => {
      cancelled = true;
    };
  }, []);

  const shareNotice = useCallback(
    async (
      payload: ShareNoticePayload
    ): Promise<{ ok: boolean; notice?: SaruwaNotice; error?: string }> => {
      if (!user) {
        return {
          ok: false,
          error: 'सूचना सेयर गर्न पहिले Google लगइन गर्नुहोस्।',
        };
      }

      const safeTitle = payload.title.trim().slice(0, 200);
      const safeDescription = payload.description.trim().slice(0, 1200);
      const safeExternal = payload.externalUrl
        ? sanitizeExternalUrl(payload.externalUrl)
        : null;
      const safeImage = payload.imageUrl ? sanitizeNoticeImageUrl(payload.imageUrl) : null;

      if (!safeTitle || !safeDescription) {
        return { ok: false, error: 'कृपया शीर्षक र संक्षिप्त विवरण भर्नुहोस्।' };
      }
      if (payload.externalUrl && !safeExternal) {
        return { ok: false, error: 'कृपया मान्य https:// वा http:// लिङ्क मात्र राख्नुहोस्।' };
      }
      if (safeImage && safeImage.length > 500_000) {
        return { ok: false, error: 'फोटोको साइज धेरै ठूलो भयो। कृपया सानो फोटो छान्नुहोस्।' };
      }

      const id = makeSafeDocId('notice');
      const publishedAt = new Date().toISOString().split('T')[0];
      const postedByName = (payload.postedByName || user.displayName || 'शिक्षक प्रयोगकर्ता')
        .trim()
        .slice(0, 100);

      selfSubmittedIdsRef.current.add(id);
      const path = `saruwa_notices/${id}`;
      try {
        await setDoc(doc(db, 'saruwa_notices', id), {
          ownerId: user.uid,
          title: safeTitle,
          ...(payload.location?.trim()
            ? { location: payload.location.trim().slice(0, 120) }
            : {}),
          sourceType: String(payload.sourceType || 'Facebook').slice(0, 40),
          postedByName,
          ...(safeImage ? { imageUrl: safeImage } : {}),
          ...(safeExternal ? { externalUrl: safeExternal } : {}),
          description: safeDescription,
          publishedAt,
          reportCount: 0,
          isPublic: true,
          createdAt: serverTimestamp(),
        });

        const created: SaruwaNotice = {
          id,
          ownerId: user.uid,
          title: safeTitle,
          location: payload.location?.trim() || undefined,
          sourceType: payload.sourceType,
          postedByName,
          imageUrl: safeImage ?? undefined,
          externalUrl: safeExternal ?? undefined,
          description: safeDescription,
          publishedAt,
          reportCount: 0,
          isPublic: true,
        };
        setSeenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
        setNotices((prev) => {
          const next = [created, ...prev.filter((n) => n.id !== created.id)];
          writeCachedNotices(next);
          return next;
        });
        return { ok: true, notice: created };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user]
  );

  const reportNotice = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user) {
        return { ok: false, error: 'रिपोर्ट गर्न पहिले Google लगइन गर्नुहोस्।' };
      }
      if (reportedIds.includes(id)) {
        return { ok: true };
      }
      const path = `saruwa_notices/${id}`;
      try {
        await updateDoc(doc(db, 'saruwa_notices', id), {
          reportCount: increment(1),
        });
        setReportedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
        return { ok: true };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, reportedIds]
  );

  const removeNoticeLocally = useCallback((id: string) => {
    setNotices((prev) => {
      const next = prev.filter((n) => n.id !== id);
      writeCachedNotices(next);
      return next;
    });
  }, []);

  const markNoticeRead = useCallback((id: string) => {
    setSeenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const markAllNoticesRead = useCallback(() => {
    setSeenIds((prev) => Array.from(new Set([...prev, ...notices.map((n) => n.id)])));
  }, [notices]);

  const unreadNoticeIds = notices
    .filter((n) => !seenIds.includes(n.id))
    .map((n) => n.id);

  return {
    notices,
    quotaExceeded,
    unreadNoticeIds,
    reportedIds,
    shareNotice,
    reportNotice,
    removeNoticeLocally,
    markNoticeRead,
    markAllNoticesRead,
  };
}

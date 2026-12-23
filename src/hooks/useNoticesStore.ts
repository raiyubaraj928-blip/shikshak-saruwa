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
  isQuotaExceededError,
  makeSafeDocId,
} from '../lib/firebase';
import type { SaruwaNotice } from '../types';
import {
  dedupeInFlight,
  isInQuotaCooldown,
  markQuotaCooldown,
  readUltraCache,
  readVaultCache,
  subscribeCacheSync,
  writeUltraCache,
} from '../utils/cache';
import { getAdaptiveCacheTtlMs, withTimeoutRetry } from '../utils/network';
import { sanitizeExternalUrl, sanitizeNoticeImageUrl } from '../utils/url';

const SEEN_NOTICE_IDS_KEY = 'nepal_teacher_seen_notice_ids_v2';
const REPORTED_NOTICE_IDS_KEY = 'nepal_teacher_reported_notice_ids_v2';
const NOTICES_ULTRA_KEY = 'notices';
const NOTICES_CACHE_TTL_MS = 60 * 60 * 1000;

function readCachedNotices(): { items: SaruwaNotice[]; fresh: boolean } | null {
  const hit = readUltraCache<SaruwaNotice[]>(NOTICES_ULTRA_KEY);
  if (!hit || !Array.isArray(hit.value)) return null;
  return { items: hit.value, fresh: hit.fresh };
}

function writeCachedNotices(items: SaruwaNotice[]) {
  const sliced = items.slice(0, 40);
  const compact = sliced.map((item) =>
    item.imageUrl && item.imageUrl.startsWith('data:')
      ? { ...item, imageUrl: undefined }
      : item
  );
  writeUltraCache(
    NOTICES_ULTRA_KEY,
    sliced,
    getAdaptiveCacheTtlMs(NOTICES_CACHE_TTL_MS),
    compact
  );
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
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>(() => readIdList(SEEN_NOTICE_IDS_KEY));
  const [reportedIds, setReportedIds] = useState<string[]>(() =>
    readIdList(REPORTED_NOTICE_IDS_KEY)
  );
  const onNewLiveNoticeRef = useRef(options?.onNewLiveNotice);
  onNewLiveNoticeRef.current = options?.onNewLiveNotice;
  const selfSubmittedIdsRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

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

  // Cached fetch on public saruwa_notices + cross-tab BroadcastChannel sync + manual refresh
  const loadNotices = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh) {
      const vaultHit = await readVaultCache<SaruwaNotice[]>(NOTICES_ULTRA_KEY);
      if (
        mountedRef.current &&
        vaultHit &&
        Array.isArray(vaultHit.value) &&
        vaultHit.value.length > 0
      ) {
        setNotices(vaultHit.value);
        if (vaultHit.fresh) return;
      }
    }
    if (isInQuotaCooldown()) {
      if (mountedRef.current) {
        setQuotaExceeded(true);
        setLoading(false);
      }
      return;
    }

    if (mountedRef.current) {
      setLoading(true);
      setLoadError(null);
    }

    const noticesPath = 'saruwa_notices';
    try {
      const items = await withTimeoutRetry(
        () =>
          dedupeInFlight('fetch_public_notices', async () => {
            const q = query(
              collection(db, noticesPath),
              where('isPublic', '==', true),
              limit(12)
            );
            const snapshot = await getDocs(q);
            const mapped: SaruwaNotice[] = snapshot.docs.map((d) => {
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
            mapped.sort(
              (a, b) => b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id)
            );
            return mapped;
          }),
        { timeoutMs: 12000, retries: 1, retryDelayMs: 700 }
      );

      if (!mountedRef.current) return;
      setQuotaExceeded(false);
      setLoadError(null);
      setNotices(items);
      if (items.length > 0) {
        writeCachedNotices(items);
      }
    } catch (error) {
      if (!mountedRef.current) return;
      if (isQuotaExceededError(error)) {
        markQuotaCooldown();
        setQuotaExceeded(true);
        return;
      }
      console.error('Failed to load saruwa_notices:', error);
      setLoadError('सरुवा सूचनाहरू लोड गर्न समय लाग्यो। कृपया "ताजा गर्नुहोस्" बटन थिचेर पुनः प्रयास गर्नुहोस्।');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubSync = subscribeCacheSync((msg) => {
      if (msg.type === 'QUOTA_COOLDOWN') {
        setQuotaExceeded(true);
        return;
      }
      if (msg.type === 'CACHE_UPDATED' && msg.key === NOTICES_ULTRA_KEY) {
        void readVaultCache<SaruwaNotice[]>(NOTICES_ULTRA_KEY).then((hit) => {
          if (mountedRef.current && hit && Array.isArray(hit.value)) {
            setNotices(hit.value);
          }
        });
      }
    });

    void loadNotices(false);
    return () => {
      unsubSync();
    };
  }, [loadNotices]);

  const refreshNotices = useCallback(() => loadNotices(true), [loadNotices]);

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
      if (!user.emailVerified) {
        return {
          ok: false,
          error: 'सूचना अपलोड गर्न प्रमाणित (verified) Google खाता चाहिन्छ। कृपया पुनः लगइन गर्नुहोस्।',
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
        console.error('Failed to share saruwa_notice:', path, error);
        if (isQuotaExceededError(error)) {
          markQuotaCooldown();
          setQuotaExceeded(true);
          return {
            ok: false,
            error: 'आजको Firebase निःशुल्क सीमा पूरा भएको छ। कृपया पछि पुनः प्रयास गर्नुहोस्।',
          };
        }
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
          return {
            ok: false,
            error: 'सूचना सुरक्षित गर्न अनुमति मिलेन। फोटो सानो बनाएर वा बिना फोटो पुनः प्रयास गर्नुहोस्।',
          };
        }
        return {
          ok: false,
          error: 'सूचना अपलोड गर्न सकिएन। इन्टरनेट जडान जाँचेर पुनः प्रयास गर्नुहोस्।',
        };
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
        console.error('Failed to report saruwa_notice:', path, error);
        if (isQuotaExceededError(error)) {
          markQuotaCooldown();
          setQuotaExceeded(true);
          return {
            ok: false,
            error: 'आजको Firebase निःशुल्क सीमा पूरा भएको छ।',
          };
        }
        return { ok: false, error: 'रिपोर्ट पठाउन सकिएन। कृपया पुनः प्रयास गर्नुहोस्।' };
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
    loading,
    loadError,
    quotaExceeded,
    unreadNoticeIds,
    reportedIds,
    refreshNotices,
    shareNotice,
    reportNotice,
    removeNoticeLocally,
    markNoticeRead,
    markAllNoticesRead,
  };
}

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, isQuotaExceededError, makeChatId } from '../lib/firebase';
import type { PublicMatchRecord } from '../types';
import {
  dedupeInFlight,
  isInQuotaCooldown,
  markQuotaCooldown,
  readVaultCache,
  writeUltraCache,
} from './cache';
import { getAdaptiveCacheTtlMs, withTimeoutRetry } from './network';

export const PUBLIC_MATCHES_CACHE_KEY = 'public_matches';
const PUBLIC_MATCHES_CACHE_TTL_MS = 4 * 60 * 60 * 1000;
const SYNCED_PAIRS_STORAGE_PREFIX = 'shikshak_synced_pub_matches_';

const inMemorySyncedPairs = new Set<string>();

function readSyncedSet(uid: string): Set<string> {
  const result = new Set<string>();
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return result;
  try {
    const raw = window.localStorage.getItem(`${SYNCED_PAIRS_STORAGE_PREFIX}${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => {
          if (typeof id === 'string') result.add(id);
        });
      }
    }
  } catch {
    // Ignore storage errors
  }
  return result;
}

function markPairSynced(uid: string, pairId: string): void {
  inMemorySyncedPairs.add(`${uid}::${pairId}`);
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    const set = readSyncedSet(uid);
    set.add(pairId);
    const trimmed = Array.from(set).slice(-100);
    window.localStorage.setItem(`${SYNCED_PAIRS_STORAGE_PREFIX}${uid}`, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchPublicMatches(forceRefresh = false): Promise<{
  items: PublicMatchRecord[];
  fromCache: boolean;
}> {
  const cached = await readVaultCache<PublicMatchRecord[]>(PUBLIC_MATCHES_CACHE_KEY);
  if (!forceRefresh && cached && Array.isArray(cached.value) && cached.fresh) {
    return { items: cached.value, fromCache: true };
  }

  if (isInQuotaCooldown()) {
    return {
      items: cached && Array.isArray(cached.value) ? cached.value : [],
      fromCache: true,
    };
  }

  try {
    const items = await withTimeoutRetry(
      () =>
        dedupeInFlight('fetch_public_matches', async () => {
          const q = query(
            collection(db, 'public_matches'),
            where('isPublic', '==', true),
            limit(10)
          );
          const snapshot = await getDocs(q);
          const mapped: PublicMatchRecord[] = snapshot.docs
            .map((d) => {
              const data = d.data();
              const nameA = String(data.nameA ?? '').trim();
              const nameB = String(data.nameB ?? '').trim();
              const matchedAt = String(data.matchedAt ?? '').trim();
              const rawScore = Number(data.matchScore);
              const matchScore: 100 | 80 | 50 =
                rawScore === 50 ? 50 : rawScore === 80 ? 80 : 100;
              return {
                pairId: d.id,
                nameA,
                nameB,
                matchedAt,
                matchScore,
              };
            })
            .filter((item) => item.nameA.length > 0 && item.nameB.length > 0);

          mapped.sort(
            (a, b) =>
              (b.matchScore ?? 100) - (a.matchScore ?? 100) ||
              b.matchedAt.localeCompare(a.matchedAt) ||
              a.nameA.localeCompare(b.nameA)
          );
          return mapped;
        }),
      { timeoutMs: 8000, retries: 1, retryDelayMs: 500 }
    );

    writeUltraCache(
      PUBLIC_MATCHES_CACHE_KEY,
      items,
      getAdaptiveCacheTtlMs(PUBLIC_MATCHES_CACHE_TTL_MS)
    );
    return { items, fromCache: false };
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markQuotaCooldown();
    }
    return {
      items: cached && Array.isArray(cached.value) ? cached.value : [],
      fromCache: true,
    };
  }
}

export async function syncPublicMatchPair(params: {
  myUid: string;
  myName: string;
  partnerUid: string;
  partnerName: string;
  matchScore: 100 | 80 | 50;
  forceCheck?: boolean;
}): Promise<boolean> {
  if (
    params.matchScore !== 100 &&
    params.matchScore !== 80 &&
    params.matchScore !== 50
  ) {
    return false;
  }
  const myUid = params.myUid.trim();
  const partnerUid = params.partnerUid.trim();
  if (!myUid || !partnerUid || myUid === partnerUid) return false;
  if (isInQuotaCooldown()) return false;

  const pairId = makeChatId(myUid, partnerUid);
  const memKey = `${myUid}::${pairId}::${params.matchScore}`;
  if (!params.forceCheck) {
    if (inMemorySyncedPairs.has(memKey)) return false;
    const synced = readSyncedSet(myUid);
    if (synced.has(`${pairId}_${params.matchScore}`)) {
      inMemorySyncedPairs.add(memKey);
      return false;
    }
  }

  const ordered =
    myUid < partnerUid
      ? {
          uidA: myUid,
          uidB: partnerUid,
          nameA: (params.myName.trim() || 'शिक्षक').slice(0, 120),
          nameB: (params.partnerName.trim() || 'शिक्षक').slice(0, 120),
        }
      : {
          uidA: partnerUid,
          uidB: myUid,
          nameA: (params.partnerName.trim() || 'शिक्षक').slice(0, 120),
          nameB: (params.myName.trim() || 'शिक्षक').slice(0, 120),
        };

  const matchedAt = new Date().toISOString().split('T')[0];

  try {
    const ref = doc(db, 'public_matches', pairId);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      await setDoc(ref, {
        uidA: ordered.uidA,
        uidB: ordered.uidB,
        nameA: ordered.nameA,
        nameB: ordered.nameB,
        matchScore: params.matchScore,
        isPublic: true,
        matchedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      const rawExisting = Number(existing.matchScore);
      const existingScore: 100 | 80 | 50 =
        rawExisting === 50 ? 50 : rawExisting === 80 ? 80 : 100;
      const nextScore: 100 | 80 | 50 = Math.max(
        existingScore,
        params.matchScore
      ) as 100 | 80 | 50;
      if (
        existing.nameA !== ordered.nameA ||
        existing.nameB !== ordered.nameB ||
        Number(existing.matchScore) !== nextScore
      ) {
        await updateDoc(ref, {
          nameA: ordered.nameA,
          nameB: ordered.nameB,
          matchScore: nextScore,
          updatedAt: serverTimestamp(),
        });
      }
    }

    markPairSynced(myUid, `${pairId}_${params.matchScore}`);

    // Update 6-layer cache immediately so the current user sees the pair with 0 extra reads
    const existingCache = await readVaultCache<PublicMatchRecord[]>(PUBLIC_MATCHES_CACHE_KEY);
    const currentList =
      existingCache && Array.isArray(existingCache.value) ? existingCache.value : [];
    const prevItem = currentList.find((item) => item.pairId === pairId);
    const mergedScore: 100 | 80 | 50 = Math.max(
      prevItem?.matchScore ?? 0,
      params.matchScore
    ) as 100 | 80 | 50;
    const withoutThis = currentList.filter((item) => item.pairId !== pairId);
    const updatedList: PublicMatchRecord[] = [
      {
        pairId,
        nameA: ordered.nameA,
        nameB: ordered.nameB,
        matchedAt,
        matchScore: mergedScore,
      },
      ...withoutThis,
    ].slice(0, 30);
    updatedList.sort(
      (a, b) =>
        (b.matchScore ?? 100) - (a.matchScore ?? 100) ||
        b.matchedAt.localeCompare(a.matchedAt) ||
        a.nameA.localeCompare(b.nameA)
    );
    writeUltraCache(PUBLIC_MATCHES_CACHE_KEY, updatedList, PUBLIC_MATCHES_CACHE_TTL_MS);
    return true;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markQuotaCooldown();
    }
    return false;
  }
}

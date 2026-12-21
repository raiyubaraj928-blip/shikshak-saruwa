const CACHE_PREFIX = 'shikshak_ultra_v2_';
const QUOTA_COOLDOWN_KEY = `${CACHE_PREFIX}quota_cooldown_until`;
const DEFAULT_QUOTA_COOLDOWN_MS = 15 * 60 * 1000;
const IDB_NAME = 'shikshak_saruwa_vault_v1';
const IDB_STORE = 'cache_entries';
const BROADCAST_CHANNEL_NAME = 'shikshak_saruwa_cache_sync_v1';

interface CacheEnvelope<T> {
  savedAt: number;
  expiresAt: number;
  value: T;
}

type SyncMessage =
  | { type: 'CACHE_UPDATED'; key: string; savedAt: number; expiresAt: number }
  | { type: 'CACHE_REMOVED'; key: string }
  | { type: 'QUOTA_COOLDOWN'; until: number };

// Layer 1: In-Memory Hot Map (0.01ms reads within active tab)
const memoryCache = new Map<string, CacheEnvelope<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const syncListeners = new Set<(msg: SyncMessage) => void>();

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function hasIndexedDB(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

// Layer 5: Cross-Tab BroadcastChannel (zero extra Firestore reads across tabs)
const syncChannel: BroadcastChannel | null =
  typeof window !== 'undefined' && typeof window.BroadcastChannel !== 'undefined'
    ? (() => {
        try {
          const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
          ch.onmessage = (event: MessageEvent<SyncMessage>) => {
            const msg = event.data;
            if (!msg || typeof msg !== 'object') return;
            if (msg.type === 'CACHE_REMOVED') {
              memoryCache.delete(`${CACHE_PREFIX}${msg.key}`);
            } else if (msg.type === 'QUOTA_COOLDOWN' && typeof msg.until === 'number') {
              try {
                if (hasStorage()) {
                  window.localStorage.setItem(QUOTA_COOLDOWN_KEY, String(msg.until));
                }
              } catch {
                // Ignore
              }
            } else if (msg.type === 'CACHE_UPDATED') {
              // Drop stale memory copy so next read pulls fresh data from localStorage/IDB
              memoryCache.delete(`${CACHE_PREFIX}${msg.key}`);
            }
            syncListeners.forEach((fn) => fn(msg));
          };
          return ch;
        } catch {
          return null;
        }
      })()
    : null;

function broadcastSync(msg: SyncMessage): void {
  try {
    syncChannel?.postMessage(msg);
  } catch {
    // Ignore closed channel errors
  }
}

export function subscribeCacheSync(listener: (msg: SyncMessage) => void): () => void {
  syncListeners.add(listener);
  return () => {
    syncListeners.delete(listener);
  };
}

// Layer 3: IndexedDB High-Capacity Vault (large payloads & offline survival)
let idbPromise: Promise<IDBDatabase | null> | null = null;

function openVaultDB(): Promise<IDBDatabase | null> {
  if (!hasIndexedDB()) return Promise.resolve(null);
  if (idbPromise) return idbPromise;

  idbPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      resolve(db);
    };
    const timer = window.setTimeout(() => finish(null), 400);
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        window.clearTimeout(timer);
        finish(req.result);
      };
      req.onerror = () => {
        window.clearTimeout(timer);
        finish(null);
      };
      req.onblocked = () => {
        window.clearTimeout(timer);
        finish(null);
      };
    } catch {
      window.clearTimeout(timer);
      finish(null);
    }
  });
  return idbPromise;
}

export async function readVaultCache<T>(key: string): Promise<{ value: T; fresh: boolean } | null> {
  const syncHit = readUltraCache<T>(key);
  if (syncHit && syncHit.fresh) return syncHit;

  const db = await openVaultDB();
  if (!db) return syncHit;

  const fullKey = `${CACHE_PREFIX}${key}`;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: { value: T; fresh: boolean } | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(syncHit), 400);
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(fullKey);
      req.onsuccess = () => {
        window.clearTimeout(timer);
        const env = req.result as Partial<CacheEnvelope<T>> | undefined;
        if (env && typeof env.savedAt === 'number' && typeof env.expiresAt === 'number' && 'value' in env) {
          const validEnv: CacheEnvelope<T> = {
            savedAt: env.savedAt,
            expiresAt: env.expiresAt,
            value: env.value as T,
          };
          memoryCache.set(fullKey, validEnv);
          finish({ value: validEnv.value, fresh: Date.now() < validEnv.expiresAt });
        } else {
          finish(syncHit);
        }
      };
      req.onerror = () => {
        window.clearTimeout(timer);
        finish(syncHit);
      };
    } catch {
      window.clearTimeout(timer);
      finish(syncHit);
    }
  });
}

async function writeVaultOnly<T>(fullKey: string, env: CacheEnvelope<T>): Promise<void> {
  const db = await openVaultDB();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(env, fullKey);
  } catch {
    // Ignore IDB quota/private-mode errors
  }
}

async function deleteVaultOnly(fullKey: string): Promise<void> {
  const db = await openVaultDB();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(fullKey);
  } catch {
    // Ignore
  }
}

async function purgeExpiredVault(): Promise<void> {
  const db = await openVaultDB();
  if (!db) return;
  const maxAge = 48 * 60 * 60 * 1000;
  const now = Date.now();
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return;
      const env = cursor.value as Partial<CacheEnvelope<unknown>> | undefined;
      if (!env || typeof env.savedAt !== 'number' || now - env.savedAt > maxAge) {
        cursor.delete();
      }
      cursor.continue();
    };
  } catch {
    // Ignore
  }
}

// Synchronous Layer 1 (Memory) + Layer 2 (localStorage) read
export function readUltraCache<T>(key: string): { value: T; fresh: boolean } | null {
  const fullKey = `${CACHE_PREFIX}${key}`;
  const now = Date.now();

  const mem = memoryCache.get(fullKey) as CacheEnvelope<T> | undefined;
  if (mem) {
    return { value: mem.value, fresh: now < mem.expiresAt };
  }

  if (!hasStorage()) return null;
  try {
    const raw = window.localStorage.getItem(fullKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CacheEnvelope<T>>;
    if (typeof parsed.expiresAt === 'number' && typeof parsed.savedAt === 'number' && 'value' in parsed) {
      const env: CacheEnvelope<T> = {
        savedAt: parsed.savedAt,
        expiresAt: parsed.expiresAt,
        value: parsed.value as T,
      };
      memoryCache.set(fullKey, env);
      return { value: env.value, fresh: now < env.expiresAt };
    }
    window.localStorage.removeItem(fullKey);
  } catch {
    // Ignore corrupted or blocked storage
  }
  return null;
}

// Writes atomically to Layer 1 (Memory) + Layer 2 (localStorage) + Layer 3 (IndexedDB) + Layer 5 (BroadcastChannel)
export function writeUltraCache<T>(key: string, value: T, ttlMs: number, fallbackValue?: T): void {
  const fullKey = `${CACHE_PREFIX}${key}`;
  const now = Date.now();
  const env: CacheEnvelope<T> = {
    savedAt: now,
    expiresAt: now + ttlMs,
    value,
  };

  // Layer 1: Memory
  memoryCache.set(fullKey, env);

  // Layer 3: IndexedDB (full payload, non-blocking)
  void writeVaultOnly(fullKey, env);

  // Layer 2: localStorage (compact fallback if full payload exceeds 5MB limit)
  if (hasStorage()) {
    try {
      window.localStorage.setItem(fullKey, JSON.stringify(env));
    } catch {
      purgeExpiredUltraCache();
      try {
        const retryVal = fallbackValue !== undefined ? fallbackValue : value;
        window.localStorage.setItem(
          fullKey,
          JSON.stringify({ savedAt: now, expiresAt: now + ttlMs, value: retryVal })
        );
      } catch {
        // IndexedDB still keeps the full entry safely
      }
    }
  }

  // Layer 5: Sync other open tabs immediately
  broadcastSync({ type: 'CACHE_UPDATED', key, savedAt: now, expiresAt: now + ttlMs });
}

export function removeUltraCache(key: string): void {
  const fullKey = `${CACHE_PREFIX}${key}`;
  memoryCache.delete(fullKey);
  void deleteVaultOnly(fullKey);
  if (hasStorage()) {
    try {
      window.localStorage.removeItem(fullKey);
    } catch {
      // Ignore
    }
  }
  broadcastSync({ type: 'CACHE_REMOVED', key });
}

export function purgeExpiredUltraCache(): void {
  const now = Date.now();
  for (const [k, v] of memoryCache.entries()) {
    if (now - v.savedAt > 24 * 60 * 60 * 1000) {
      memoryCache.delete(k);
    }
  }
  if (hasStorage()) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (!k || !k.startsWith(CACHE_PREFIX) || k === QUOTA_COOLDOWN_KEY) continue;
        const raw = window.localStorage.getItem(k);
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw) as Partial<CacheEnvelope<unknown>>;
          if (typeof parsed.savedAt !== 'number' || now - parsed.savedAt > 24 * 60 * 60 * 1000) {
            keysToRemove.push(k);
          }
        } catch {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore
    }
  }
  void purgeExpiredVault();
}

// Layer 6: Quota Circuit Breaker + In-Flight Deduplication
export function isInQuotaCooldown(): boolean {
  if (!hasStorage()) return false;
  try {
    const raw = window.localStorage.getItem(QUOTA_COOLDOWN_KEY);
    if (!raw) return false;
    const until = Number(raw);
    if (!Number.isFinite(until) || Date.now() >= until) {
      window.localStorage.removeItem(QUOTA_COOLDOWN_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function markQuotaCooldown(durationMs = DEFAULT_QUOTA_COOLDOWN_MS): void {
  const until = Date.now() + durationMs;
  if (hasStorage()) {
    try {
      window.localStorage.setItem(QUOTA_COOLDOWN_KEY, String(until));
    } catch {
      // Ignore
    }
  }
  broadcastSync({ type: 'QUOTA_COOLDOWN', until });
}

export function dedupeInFlight<T>(key: string, task: () => Promise<T>): Promise<T> {
  const existing = inFlightRequests.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const created = task().finally(() => {
    inFlightRequests.delete(key);
  });
  inFlightRequests.set(key, created);
  return created;
}

export async function clearAllAppCaches(): Promise<void> {
  memoryCache.clear();
  if (hasStorage()) {
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith(CACHE_PREFIX) || k.startsWith('shikshak_synced_pub_matches_'))) {
          keysToDelete.push(k);
        }
      }
      keysToDelete.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore
    }
  }
  if (hasIndexedDB()) {
    try {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => resolve(), 500);
        const req = window.indexedDB.deleteDatabase(IDB_NAME);
        req.onsuccess = () => {
          window.clearTimeout(timer);
          resolve();
        };
        req.onerror = () => {
          window.clearTimeout(timer);
          resolve();
        };
        req.onblocked = () => {
          window.clearTimeout(timer);
          resolve();
        };
      });
    } catch {
      // Ignore
    }
  }
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    } catch {
      // Ignore
    }
  }
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => undefined)));
    } catch {
      // Ignore
    }
  }
}

// Auto-clean stale entries during browser idle time so startup paint stays instant
if (hasStorage()) {
  const scheduleIdle = (window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
  }).requestIdleCallback;
  if (typeof scheduleIdle === 'function') {
    scheduleIdle(() => purgeExpiredUltraCache(), { timeout: 4000 });
  } else {
    window.setTimeout(() => purgeExpiredUltraCache(), 1500);
  }
}

const CACHE_PREFIX = 'shikshak_ultra_v1_';
const QUOTA_COOLDOWN_KEY = `${CACHE_PREFIX}quota_cooldown_until`;
const DEFAULT_QUOTA_COOLDOWN_MS = 15 * 60 * 1000;

interface CacheEnvelope<T> {
  savedAt: number;
  expiresAt: number;
  value: T;
}

const memoryCache = new Map<string, CacheEnvelope<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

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

export function writeUltraCache<T>(key: string, value: T, ttlMs: number, fallbackValue?: T): void {
  const fullKey = `${CACHE_PREFIX}${key}`;
  const now = Date.now();
  const env: CacheEnvelope<T> = {
    savedAt: now,
    expiresAt: now + ttlMs,
    value,
  };
  memoryCache.set(fullKey, env);

  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(fullKey, JSON.stringify(env));
  } catch {
    // Auto-purge expired cache entries first to free space cleanly
    purgeExpiredUltraCache();
    try {
      const retryVal = fallbackValue !== undefined ? fallbackValue : value;
      window.localStorage.setItem(
        fullKey,
        JSON.stringify({ savedAt: now, expiresAt: now + ttlMs, value: retryVal })
      );
    } catch {
      // Skip persistence if device storage is completely full
    }
  }
}

export function removeUltraCache(key: string): void {
  const fullKey = `${CACHE_PREFIX}${key}`;
  memoryCache.delete(fullKey);
  if (!hasStorage()) return;
  try {
    window.localStorage.removeItem(fullKey);
  } catch {
    // Ignore
  }
}

export function purgeExpiredUltraCache(): void {
  const now = Date.now();
  for (const [k, v] of memoryCache.entries()) {
    // Keep stale cache for up to 24h as offline/quota fallback; purge older junk
    if (now - v.savedAt > 24 * 60 * 60 * 1000) {
      memoryCache.delete(k);
    }
  }
  if (!hasStorage()) return;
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
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(QUOTA_COOLDOWN_KEY, String(Date.now() + durationMs));
  } catch {
    // Ignore
  }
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

// Auto-clean stale entries gently on module boot
if (hasStorage()) {
  window.setTimeout(() => {
    purgeExpiredUltraCache();
  }, 1500);
}

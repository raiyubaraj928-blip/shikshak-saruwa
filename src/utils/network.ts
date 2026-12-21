interface NetworkInformationLike {
  effectiveType?: 'slow-2g' | '2g' | '3g' | '4g';
  saveData?: boolean;
  downlink?: number;
  rtt?: number;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
}

function getConnection(): NetworkInformationLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as unknown as {
    connection?: NetworkInformationLike;
    mozConnection?: NetworkInformationLike;
    webkitConnection?: NetworkInformationLike;
  };
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;
}

export function isLowBandwidthConnection(): boolean {
  const conn = getConnection();
  if (!conn) return false;
  if (conn.saveData) return true;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g') {
    return true;
  }
  if (typeof conn.rtt === 'number' && conn.rtt > 450) return true;
  if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 1.2) return true;
  return false;
}

export function getAdaptiveCacheTtlMs(baseTtlMs: number): number {
  // Double cache lifetime when signal is weak or fluctuating so data stays instant without refetching
  return isLowBandwidthConnection() ? baseTtlMs * 2 : baseTtlMs;
}

export function getAdaptiveTimeoutMs(baseMs = 4500): number {
  return isLowBandwidthConnection() ? Math.max(baseMs, 6500) : baseMs;
}

export async function withTimeoutRetry<T>(
  task: () => Promise<T>,
  options?: { timeoutMs?: number; retries?: number; retryDelayMs?: number }
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? getAdaptiveTimeoutMs();
  const retries = options?.retries ?? (isLowBandwidthConnection() ? 1 : 0);
  const retryDelayMs = options?.retryDelayMs ?? 600;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error('adaptive-network-timeout')), timeoutMs);
      });
      return await Promise.race([task(), timeoutPromise]);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('Quota exceeded') ||
        msg.includes('resource-exhausted') ||
        msg.includes('permission-denied')
      ) {
        break;
      }
      if (attempt < retries && typeof navigator !== 'undefined' && navigator.onLine !== false) {
        await new Promise((resolve) => window.setTimeout(resolve, retryDelayMs * (attempt + 1)));
        continue;
      }
      break;
    }
  }
  throw lastError;
}

function syncLowBandwidthAttribute(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (isLowBandwidthConnection()) {
    root.setAttribute('data-low-bandwidth', '1');
  } else {
    root.removeAttribute('data-low-bandwidth');
  }
}

export function initAdaptiveNetworkMode(): () => void {
  syncLowBandwidthAttribute();
  const conn = getConnection();
  const onChange = () => syncLowBandwidthAttribute();
  conn?.addEventListener?.('change', onChange);
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);
  }
  return () => {
    conn?.removeEventListener?.('change', onChange);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onChange);
      window.removeEventListener('offline', onChange);
    }
  };
}

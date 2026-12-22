import { useEffect, useState } from 'react';
import { ArrowLeftRight, Lock, RefreshCw, Users } from 'lucide-react';
import { toNepaliDigits } from '../data/nepalAdminData';
import type { PublicMatchRecord } from '../types';
import { readUltraCache, readVaultCache, subscribeCacheSync } from '../utils/cache';
import { fetchPublicMatches, PUBLIC_MATCHES_CACHE_KEY } from '../utils/publicMatches';

interface PublicMatchesListProps {
  refreshSignal?: number;
}

export function PublicMatchesList({ refreshSignal = 0 }: PublicMatchesListProps) {
  const [matches, setMatches] = useState<PublicMatchRecord[]>(() => {
    const hit = readUltraCache<PublicMatchRecord[]>(PUBLIC_MATCHES_CACHE_KEY);
    return hit && Array.isArray(hit.value) ? hit.value : [];
  });
  const [loading, setLoading] = useState<boolean>(() => {
    const hit = readUltraCache<PublicMatchRecord[]>(PUBLIC_MATCHES_CACHE_KEY);
    return !(hit && Array.isArray(hit.value));
  });
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const unsub = subscribeCacheSync((msg) => {
      if (msg.type === 'CACHE_UPDATED' && msg.key === PUBLIC_MATCHES_CACHE_KEY) {
        void readVaultCache<PublicMatchRecord[]>(PUBLIC_MATCHES_CACHE_KEY).then((hit) => {
          if (!cancelled && hit && Array.isArray(hit.value)) {
            setMatches(hit.value);
            setLoading(false);
          }
        });
      }
    });

    const load = async () => {
      const result = await fetchPublicMatches(false);
      if (!cancelled) {
        setMatches(result.items);
        setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
      unsub();
    };
  }, [refreshSignal]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const result = await fetchPublicMatches(true);
      setMatches(result.items);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  return (
    <section
      id="public-matches-section"
      aria-label="म्याच भएका शिक्षकहरूको नाम सूची"
      className="cv-auto bg-white/80 backdrop-blur-md border border-white/70 shadow-sm rounded-xl p-5 sm:p-6 scroll-mt-20 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div className="space-y-1">
          <h2 className="text-base sm:text-lg font-bold text-[#172554] flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-700 shrink-0" />
            म्याच भएका शिक्षकहरूको नाम सूची
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed flex items-start gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              सुरक्षा र गोपनीयताका लागि यहाँ <strong>५०%, ८०% र १००% म्याच भएका जोडीको नाम मात्र</strong> सार्वजनिक रूपमा देखाइन्छ —
              फोन, इमेल, विद्यालय, च्याट, अडियो वा भिडियो कल सम्बन्धित म्याच भएका शिक्षकहरूबीच मात्र निजी रूपमा खुल्छ।
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 self-start shrink-0">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            title="म्याच सूची ताजा गर्नुहोस्"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-slate-50 border border-slate-300 text-[#172554] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            ताजा
          </button>
          <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold tabular-nums whitespace-nowrap">
            जम्मा म्याच जोडी: {toNepaliDigits(matches.length)}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-12 rounded-lg bg-slate-100/90 border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="bg-slate-50/80 border border-dashed border-slate-300 rounded-lg px-4 py-6 text-center text-xs sm:text-sm text-slate-600">
          हालसम्म सार्वजनिक सूचीमा कुनै म्याच जोडी दर्ता भएको छैन। म्याच हुनासाथ यहाँ नाम मात्र स्वतः देखिनेछ।
        </div>
      ) : (
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {matches.map((pair, idx) => (
            <li
              key={pair.pairId}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50/90 border border-slate-200/90 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0">
                  {toNepaliDigits(idx + 1)}.
                </span>
                <span className="text-xs sm:text-sm font-semibold text-[#172554] truncate">
                  {pair.nameA}
                </span>
                <ArrowLeftRight
                  className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                  aria-label="सँग म्याच"
                />
                <span className="text-xs sm:text-sm font-semibold text-[#172554] truncate">
                  {pair.nameB}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                    pair.matchScore === 50
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : pair.matchScore === 80
                      ? 'bg-sky-100 text-sky-800 border border-sky-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}
                >
                  {toNepaliDigits(pair.matchScore ?? 100)}%
                </span>
                {pair.matchedAt && (
                  <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                    {pair.matchedAt}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

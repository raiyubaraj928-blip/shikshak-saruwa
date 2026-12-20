import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, BarChart3, X } from 'lucide-react';
import { PROVINCES, toNepaliDigits } from '../data/nepalAdminData';
import type { TransferListing } from '../types';

interface DemandSummaryModalProps {
  isOpen: boolean;
  listings: TransferListing[];
  onClose: () => void;
}

interface RankRow {
  label: string;
  sublabel: string;
  count: number;
}

export function DemandSummaryModal({
  isOpen,
  listings,
  onClose,
}: DemandSummaryModalProps) {
  const [selectedProvince, setSelectedProvince] = useState<string>('ALL');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const { outgoingRows, incomingRows, totalActive } = useMemo(() => {
    const active = listings.filter((l) => !l.isHidden);
    const outMap = new Map<string, RankRow>();
    const inMap = new Map<string, RankRow>();

    active.forEach((l) => {
      if (selectedProvince === 'ALL' || l.currentProvince === selectedProvince) {
        const key = `${l.currentDistrict}|${l.currentPalika}`;
        const prev = outMap.get(key);
        if (prev) prev.count += 1;
        else {
          outMap.set(key, {
            label: l.currentPalika,
            sublabel: `${l.currentDistrict}, ${l.currentProvince.replace(' प्रदेश', '')}`,
            count: 1,
          });
        }
      }

      l.desiredLocations.forEach((loc) => {
        if (selectedProvince === 'ALL' || loc.province === selectedProvince) {
          const key = `${loc.district}|${loc.palika}`;
          const prev = inMap.get(key);
          if (prev) prev.count += 1;
          else {
            inMap.set(key, {
              label: loc.palika,
              sublabel: `${loc.district}, ${loc.province.replace(' प्रदेश', '')}`,
              count: 1,
            });
          }
        }
      });
    });

    const sortRows = (map: Map<string, RankRow>) =>
      Array.from(map.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 12);

    return {
      outgoingRows: sortRows(outMap),
      incomingRows: sortRows(inMap),
      totalActive: active.length,
    };
  }, [listings, selectedProvince]);

  if (!isOpen) return null;

  const maxOut = outgoingRows[0]?.count ?? 1;
  const maxIn = incomingRows[0]?.count ?? 1;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demand-summary-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-[#172554] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 className="w-5 h-5 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <h2 id="demand-summary-title" className="text-base font-bold truncate">
                जिल्ला / पालिका माग सारांश (गोप्य तथ्यांक)
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                कुल सक्रिय आवेदन: {toNepaliDigits(totalActive)} · कुनै व्यक्तिगत विवरण देखाइँदैन
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बन्द गर्नुहोस्"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="demand-province-filter" className="text-xs font-bold text-slate-700">
            प्रदेश छान्नुहोस्:
          </label>
          <select
            id="demand-province-filter"
            value={selectedProvince}
            onChange={(e) => setSelectedProvince(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-[#1e3a8a] focus:outline-none"
          >
            <option value="ALL">सबै प्रदेश (नेपालभर)</option>
            {PROVINCES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Outgoing */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#172554] flex items-center gap-1.5">
              <ArrowUpRight className="w-4 h-4 text-[#c8102e]" />
              <span>त्यहाँबाट साटिन चाहने (हाल कार्यरत)</span>
            </h3>
            {outgoingRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 rounded-xl border border-slate-200">
                यो प्रदेशमा हाल सक्रिय तथ्यांक छैन।
              </p>
            ) : (
              <div className="space-y-2">
                {outgoingRows.map((row) => (
                  <div
                    key={`${row.sublabel}-${row.label}`}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {row.label}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{row.sublabel}</div>
                      </div>
                      <span className="text-xs font-bold text-[#c8102e] tabular-nums shrink-0">
                        {toNepaliDigits(row.count)} जना
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#c8102e] rounded-full"
                        style={{ width: `${Math.max(8, Math.round((row.count / maxOut) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Incoming */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#172554] flex items-center gap-1.5">
              <ArrowDownLeft className="w-4 h-4 text-emerald-700" />
              <span>त्यहाँ आउन चाहने (रोजाइ माग)</span>
            </h3>
            {incomingRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 rounded-xl border border-slate-200">
                यो प्रदेशमा हाल माग तथ्यांक छैन।
              </p>
            ) : (
              <div className="space-y-2">
                {incomingRows.map((row) => (
                  <div
                    key={`${row.sublabel}-${row.label}`}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {row.label}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{row.sublabel}</div>
                      </div>
                      <span className="text-xs font-bold text-emerald-700 tabular-nums shrink-0">
                        {toNepaliDigits(row.count)} माग
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${Math.max(8, Math.round((row.count / maxIn) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

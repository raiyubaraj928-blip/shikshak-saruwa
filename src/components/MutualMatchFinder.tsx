import { ArrowLeftRight, MapPin, Repeat, RotateCcw, Search } from 'lucide-react';
import { isPrimaryLevel, SUBJECTS, TEACHING_LEVELS } from '../data/nepalAdminData';
import type { MatcherCriteria } from '../types';
import { CascadingLocationSelect } from './CascadingLocationSelect';

interface MutualMatchFinderProps {
  criteria: MatcherCriteria;
  threeWayCount: number;
  onChange: (next: MatcherCriteria) => void;
  onFindMatch: () => void;
  onFindThreeWay: () => void;
  onReset: () => void;
  errorText: string;
}

export function MutualMatchFinder({
  criteria,
  threeWayCount,
  onChange,
  onFindMatch,
  onFindThreeWay,
  onReset,
  errorText,
}: MutualMatchFinderProps) {
  const selectClass =
    'portal-select w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15';

  return (
    <section
      id="matcher-section"
      aria-label="पारस्परिक म्याच खोज्नुहोस्"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#172554] flex items-center gap-2">
            <Search className="w-5 h-5 text-[#1e3a8a]" strokeWidth={2.2} />
            पारस्परिक म्याच खोज्नुहोस् (Find Mutual Match)
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            हाल कार्यरत पालिका र सरुवा हुन चाहेको पालिका छानेर दोहोरो मिल्ने शिक्षक तुरुन्तै खोज्नुहोस्।
          </p>
        </div>
      </div>

      {/* Group A & Group B side-by-side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-5">
        <div className="bg-slate-50/70 border border-slate-200 rounded-lg p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#172554] mb-3">
            <MapPin className="w-4 h-4 text-[#1e3a8a]" />
            <span>हाल कार्यरत स्थान (Current Location)</span>
          </div>
          <CascadingLocationSelect
            idPrefix="matcher-cur"
            province={criteria.curProv}
            district={criteria.curDist}
            palika={criteria.curPalika}
            ward={criteria.curWard}
            showWard
            layout="grid-2-2"
            labels={{
              province: 'हालको प्रदेश (Current Province)',
              district: 'हालको जिल्ला (Current District)',
              palika: 'हालको पालिका (Current Palika)',
              ward: 'हालको वडा नं. (ऐच्छिक)',
            }}
            placeholders={{
              ward: 'कुनै पनि वडा (Any Ward)',
            }}
            onChange={(loc) =>
              onChange({
                ...criteria,
                curProv: loc.province,
                curDist: loc.district,
                curPalika: loc.palika,
                curWard: loc.ward ?? '',
              })
            }
          />
        </div>

        <div className="bg-slate-50/70 border border-slate-200 rounded-lg p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#172554] mb-3">
            <ArrowLeftRight className="w-4 h-4 text-[#c8102e]" />
            <span>सरुवा हुन चाहेको स्थान (Desired Location)</span>
          </div>
          <CascadingLocationSelect
            idPrefix="matcher-des"
            province={criteria.desProv}
            district={criteria.desDist}
            palika={criteria.desPalika}
            ward={criteria.desWard}
            showWard
            layout="grid-2-2"
            labels={{
              province: 'चाहेको प्रदेश (Desired Province)',
              district: 'चाहेको जिल्ला (Desired District)',
              palika: 'चाहेको पालिका (Desired Palika)',
              ward: 'चाहेको वडा नं. (ऐच्छिक)',
            }}
            placeholders={{
              ward: 'कुनै पनि वडा (Any Ward)',
            }}
            onChange={(loc) =>
              onChange({
                ...criteria,
                desProv: loc.province,
                desDist: loc.district,
                desPalika: loc.palika,
                desWard: loc.ward ?? '',
              })
            }
          />
        </div>
      </div>

      {/* Academic Filters + Action Buttons */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        <div
          className={`grid grid-cols-1 gap-3 ${
            isPrimaryLevel(criteria.level) ? 'sm:grid-cols-1 md:max-w-md' : 'sm:grid-cols-2'
          }`}
        >
          <div>
            <label
              htmlFor="matcher-level"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              तह (Level: प्रा.वि., नि.मा.वि., मा.वि.)
            </label>
            <select
              id="matcher-level"
              value={criteria.level}
              onChange={(e) => {
                const nextLevel = e.target.value;
                onChange({
                  ...criteria,
                  level: nextLevel,
                  subject: isPrimaryLevel(nextLevel) ? '' : criteria.subject,
                });
              }}
              className={selectClass}
            >
              <option value="">सबै तह (Any Level)</option>
              {TEACHING_LEVELS.map((lvl) => (
                <option key={lvl.value} value={lvl.value}>
                  {lvl.label}
                </option>
              ))}
            </select>
          </div>

          {!isPrimaryLevel(criteria.level) && (
            <div>
              <label
                htmlFor="matcher-subject"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                विषय (Subject)
              </label>
              <select
                id="matcher-subject"
                value={criteria.subject}
                onChange={(e) => onChange({ ...criteria, subject: e.target.value })}
                className={selectClass}
              >
                <option value="">सबै विषय (Any Subject)</option>
                {SUBJECTS.map((sub) => (
                  <option key={sub.value} value={sub.value}>
                    {sub.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onFindMatch}
            className="h-10 inline-flex items-center justify-center gap-2 bg-[#1e3a8a] hover:bg-[#172554] text-white text-sm font-semibold px-5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e3a8a] focus-visible:ring-offset-2"
          >
            <Search className="w-4 h-4" />
            म्याच खोज्नुहोस् (2-Way Match)
          </button>

          <button
            type="button"
            onClick={onFindThreeWay}
            className="h-10 inline-flex items-center justify-center gap-2 bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-semibold px-5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2"
          >
            <Repeat className="w-4 h-4" />
            <span>त्रिपक्षीय म्याच (3-Way Chain)</span>
            {threeWayCount > 0 && (
              <span className="ml-0.5 text-xs font-bold bg-white/20 px-1.5 py-0.5 rounded tabular-nums">
                {threeWayCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            className="h-10 inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-sm font-semibold px-4 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {errorText && (
        <p
          role="alert"
          className="mt-3 text-sm font-medium text-[#b91c1c] bg-red-50 border border-red-200 rounded-lg px-3.5 py-2"
        >
          {errorText}
        </p>
      )}
    </section>
  );
}

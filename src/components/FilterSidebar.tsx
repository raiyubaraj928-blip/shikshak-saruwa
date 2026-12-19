import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { APPOINTMENT_TYPES, isPrimaryLevel, SUBJECTS, TEACHER_GRADES, TEACHING_LEVELS } from '../data/nepalAdminData';
import type { DirectoryFilters } from '../types';
import { CascadingLocationSelect } from './CascadingLocationSelect';

interface FilterSidebarProps {
  filters: DirectoryFilters;
  onChange: (next: DirectoryFilters) => void;
  onReset: () => void;
}

export function FilterSidebar({ filters, onChange, onReset }: FilterSidebarProps) {
  const inputClass =
    'w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15';
  const selectClass = `portal-select ${inputClass}`;

  return (
    <aside
      aria-label="थप खोज तथा फिल्टर"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 lg:sticky lg:top-20"
    >
      <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#1e3a8a]" />
          <span>थप फिल्टर</span>
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-2 py-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          रिसेट
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="filter-search"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            खोजशब्द (नाम, विद्यालय, पालिका)
          </label>
          <input
            id="filter-search"
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="उदा: पोखरा, जनप्रिय, राम..."
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="filter-transfer-type"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            सरुवाको प्रकार
          </label>
          <select
            id="filter-transfer-type"
            value={filters.transferType}
            onChange={(e) => onChange({ ...filters, transferType: e.target.value })}
            className={selectClass}
          >
            <option value="">सबै प्रकार</option>
            <option value="अन्तर-पालिका">अन्तर-पालिका (Same District)</option>
            <option value="अन्तर-जिल्ला">अन्तर-जिल्ला (Different District)</option>
          </select>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <div className="text-xs font-bold text-[#172554] mb-2.5">
            हाल कार्यरत स्थान (Current)
          </div>
          <CascadingLocationSelect
            idPrefix="filter-from"
            province={filters.fromProv}
            district={filters.fromDist}
            palika={filters.fromPalika}
            ward={filters.fromWard}
            showWard
            layout="stacked"
            placeholders={{
              province: 'सबै प्रदेश',
              district: 'सबै जिल्ला',
              palika: 'सबै पालिका',
              ward: 'सबै वडा',
            }}
            onChange={(loc) =>
              onChange({
                ...filters,
                fromProv: loc.province,
                fromDist: loc.district,
                fromPalika: loc.palika,
                fromWard: loc.ward ?? '',
              })
            }
          />
        </div>

        <div className="pt-3 border-t border-slate-100">
          <div className="text-xs font-bold text-[#172554] mb-2.5">
            सरुवा हुन चाहेको स्थान (Desired)
          </div>
          <CascadingLocationSelect
            idPrefix="filter-to"
            province={filters.toProv}
            district={filters.toDist}
            palika={filters.toPalika}
            ward={filters.toWard}
            showWard
            layout="stacked"
            placeholders={{
              province: 'सबै प्रदेश',
              district: 'सबै जिल्ला',
              palika: 'सबै पालिका',
              ward: 'सबै वडा',
            }}
            onChange={(loc) =>
              onChange({
                ...filters,
                toProv: loc.province,
                toDist: loc.district,
                toPalika: loc.palika,
                toWard: loc.ward ?? '',
              })
            }
          />
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div>
            <label
              htmlFor="filter-level"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              तह (Level)
            </label>
            <select
              id="filter-level"
              value={filters.level}
              onChange={(e) => {
                const nextLevel = e.target.value;
                onChange({
                  ...filters,
                  level: nextLevel,
                  subject: isPrimaryLevel(nextLevel) ? '' : filters.subject,
                });
              }}
              className={selectClass}
            >
              <option value="">सबै तह</option>
              {TEACHING_LEVELS.map((lvl) => (
                <option key={lvl.value} value={lvl.value}>
                  {lvl.label}
                </option>
              ))}
            </select>
          </div>

          {!isPrimaryLevel(filters.level) && (
            <div>
              <label
                htmlFor="filter-subject"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                विषय (Subject)
              </label>
              <select
                id="filter-subject"
                value={filters.subject}
                onChange={(e) => onChange({ ...filters, subject: e.target.value })}
                className={selectClass}
              >
                <option value="">सबै विषय</option>
                {SUBJECTS.map((sub) => (
                  <option key={sub.value} value={sub.value}>
                    {sub.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="filter-appointment"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              नियुक्ति प्रकार
            </label>
            <select
              id="filter-appointment"
              value={filters.appointmentType}
              onChange={(e) => onChange({ ...filters, appointmentType: e.target.value })}
              className={selectClass}
            >
              <option value="">सबै नियुक्ति</option>
              {APPOINTMENT_TYPES.map((apt) => (
                <option key={apt.value} value={apt.value}>
                  {apt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-grade"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              श्रेणी (Grade)
            </label>
            <select
              id="filter-grade"
              value={filters.grade}
              onChange={(e) => onChange({ ...filters, grade: e.target.value })}
              className={selectClass}
            >
              <option value="">सबै श्रेणी</option>
              {TEACHER_GRADES.map((gr) => (
                <option key={gr.value} value={gr.value}>
                  {gr.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </aside>
  );
}

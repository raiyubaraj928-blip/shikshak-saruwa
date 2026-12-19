import { Check, CheckSquare, FileText, RotateCcw } from 'lucide-react';
import { TRANSFER_CHECKLIST_ITEMS } from '../data/documentChecklist';
import { toNepaliDigits } from '../data/nepalAdminData';

interface DocumentChecklistProps {
  checkedIds: string[];
  onToggle: (id: string) => void;
  onReset: () => void;
  onOpenDocuments: () => void;
  compact?: boolean;
}

export function DocumentChecklist({
  checkedIds,
  onToggle,
  onReset,
  onOpenDocuments,
  compact = false,
}: DocumentChecklistProps) {
  const total = TRANSFER_CHECKLIST_ITEMS.length;
  const completed = TRANSFER_CHECKLIST_ITEMS.filter((item) =>
    checkedIds.includes(item.id)
  ).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Progress header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#172554]">
            <CheckSquare className="w-4 h-4 text-[#1e3a8a] shrink-0" />
            <span>सरुवाका लागि आवश्यक कागजात चेकलिस्ट (ऐच्छिक)</span>
          </div>
          <p className="text-xs text-slate-600 tabular-nums">
            तयारी सूची (टिक नलगाई पनि आवेदन र म्याच खोज गर्न सकिन्छ) · तयार:{' '}
            <strong className="text-slate-900">
              {toNepaliDigits(completed)} / {toNepaliDigits(total)}
            </strong>{' '}
            ({toNepaliDigits(percent)}%)
            {completed === total && (
              <span className="ml-2 font-semibold text-emerald-700">
                · सबै कागजात तयार छन्!
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenDocuments}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1e3a8a] bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            अनुसूची–१७ / सहमति PDF
          </button>
          {completed > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              रिसेट
            </button>
          )}
        </div>
      </div>

      {/* Slim Progress Bar */}
      <div
        className="w-full h-2 bg-slate-200 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="तयार कागजात प्रगति"
      >
        <div
          className={`h-full transition-all duration-300 ${
            completed === total ? 'bg-emerald-600' : 'bg-[#1e3a8a]'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Tickable Checklist Items */}
      <ul
        className={
          compact
            ? 'space-y-2'
            : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5'
        }
      >
        {TRANSFER_CHECKLIST_ITEMS.map((item) => {
          const isChecked = checkedIds.includes(item.id);
          return (
            <li key={item.id}>
              <label
                className={`flex items-start gap-3 p-3 rounded-lg border transition-colors cursor-pointer h-full ${
                  isChecked
                    ? 'bg-emerald-50/70 border-emerald-300'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="relative flex items-center justify-center mt-0.5 shrink-0">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggle(item.id)}
                    className="sr-only peer"
                  />
                  <span
                    className={`w-5 h-5 rounded border-2 grid place-items-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#1e3a8a]/40 ${
                      isChecked
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white border-slate-400'
                    }`}
                  >
                    {isChecked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                  </span>
                </span>

                <span className="min-w-0 flex-1 space-y-0.5">
                  <span
                    className={`block text-xs sm:text-sm font-semibold leading-snug ${
                      isChecked ? 'text-emerald-950 line-through decoration-emerald-600/70' : 'text-slate-900'
                    }`}
                  >
                    {item.title}
                  </span>
                  <span className="block text-[11px] text-slate-600 leading-relaxed">
                    {item.description}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 text-[11px]">
                    <span className="font-medium text-slate-500">
                      {item.tag}
                    </span>
                    {item.pdfTab && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onOpenDocuments();
                          }}
                          className="font-semibold text-[#1e3a8a] hover:underline cursor-pointer"
                        >
                          ढाँचा / PDF हेर्नुहोस्
                        </button>
                      </>
                    )}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <p className="text-[11px] text-slate-500">
        तपाईंले टिक लगाएका कागजातहरूको सूची यही ब्राउजरमा सुरक्षित रहन्छ।
      </p>
    </div>
  );
}

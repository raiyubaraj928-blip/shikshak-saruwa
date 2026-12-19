interface MatchedToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  id?: string;
  label?: string;
  compact?: boolean;
}

export function MatchedToggleSwitch({
  checked,
  onChange,
  id,
  label = 'मेरो सरुवा मिल्यो (Mark as Matched / Hide Profile)',
  compact = false,
}: MatchedToggleSwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`inline-flex items-center gap-2.5 text-left rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e3a8a]/40 ${
        compact ? 'py-1' : 'px-3 py-2 border ' + (checked ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200 hover:bg-slate-100')
      }`}
    >
      <span
        aria-hidden="true"
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
          checked ? 'bg-emerald-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-bold text-slate-900 leading-snug">
          {label}
        </span>
        <span
          className={`block text-[11px] leading-snug ${
            checked ? 'text-emerald-800 font-medium' : 'text-slate-500'
          }`}
        >
          {checked
            ? 'लिस्ट र म्याच खोजबाट लुकाइएको छ'
            : 'सक्रिय छ · अरू शिक्षकले देख्न सक्छन्'}
        </span>
      </span>
    </button>
  );
}

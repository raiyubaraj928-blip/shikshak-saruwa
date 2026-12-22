import { useEffect, useState } from 'react';
import { LogIn, ShieldCheck, X } from 'lucide-react';
import { MATCH_CONSENT_LABEL } from '../constants/portalNotice';

interface ConsentSignInModalProps {
  isOpen: boolean;
  signingIn?: boolean;
  onClose: () => void;
  onConfirmSignIn: () => void;
}

export function ConsentSignInModal({
  isOpen,
  signingIn = false,
  onClose,
  onConfirmSignIn,
}: ConsentSignInModalProps) {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setChecked(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !signingIn) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, signingIn, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-signin-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !signingIn) onClose();
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <h2
            id="consent-signin-title"
            className="text-base font-bold text-[#172554] flex items-center gap-2"
          >
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>सहमति र Google लगइन</span>
          </h2>
          <button
            type="button"
            disabled={signingIn}
            onClick={onClose}
            aria-label="बन्द गर्नुहोस्"
            className="w-8 h-8 rounded-lg bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 grid place-items-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            खाता खोल्न वा लगइन गरी पारस्परिक सरुवा म्याच सेवा प्रयोग गर्न तलको सहमतिमा टिक लगाउनुहोस्:
          </p>

          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 cursor-pointer transition-colors">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-emerald-700 shrink-0 cursor-pointer"
            />
            <span className="text-xs sm:text-sm font-semibold text-[#172554] leading-relaxed">
              {MATCH_CONSENT_LABEL}
            </span>
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={signingIn}
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              रद्द गर्नुहोस्
            </button>
            <button
              type="button"
              disabled={!checked || signingIn}
              onClick={onConfirmSignIn}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1e3a8a] hover:bg-[#172554] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {signingIn ? 'लगइन हुँदैछ...' : 'Google बाट जारी राख्नुहोस्'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

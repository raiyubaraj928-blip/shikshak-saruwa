import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="मोबाइल वा कम्प्युटरमा एप इन्स्टल गर्नुहोस्"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">एप इन्स्टल</span>
        <span className="sm:hidden">एप</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">एप इन्स्टल</span>
          <span className="sm:hidden">एप</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-xl bg-white text-slate-900 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#172554]">
                  iPhone / iPad मा एप इन्स्टल गर्नुहोस्
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="बन्द गर्नुहोस्"
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 grid place-items-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-slate-700 space-y-2 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#c8102e]">१.</span>
                  <span>
                    तल Safari मा रहेको <strong>Share</strong>{' '}
                    <Share className="inline w-3.5 h-3.5 mx-0.5 text-[#1e3a8a]" /> बटन थिच्नुहोस्।
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#c8102e]">२.</span>
                  <span>
                    तल स्क्रोल गरेर <strong>&ldquo;Add to Home Screen&rdquo;</strong> छान्नुहोस्।
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-lg bg-[#1e3a8a] hover:bg-[#172554] text-white py-2 text-sm font-semibold cursor-pointer"
              >
                बुझें
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

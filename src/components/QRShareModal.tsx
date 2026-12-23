import { useEffect } from 'react';
import { X } from 'lucide-react';

const DEVELOPER_QR_IMAGE =
  '/assets/aistudio/eSewa_My_QR_9864997806_1797692071878_2026-12-19_20_39_33_0ca4a7e2.jpg';

interface QRShareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function QRShareModal({ isOpen, onClose }: QRShareModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-developer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-[#172554] text-white flex items-center justify-between gap-3">
          <h2 id="support-developer-title" className="text-base font-bold">
            Support Developer
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 grid place-items-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 bg-white">
          <img
            src={DEVELOPER_QR_IMAGE}
            alt="Support Developer"
            className="w-full h-auto rounded-lg object-contain bg-white"
          />
        </div>
      </div>
    </div>
  );
}

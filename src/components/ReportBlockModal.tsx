import { useEffect, useState, type FormEvent } from 'react';
import { Ban, Flag, X } from 'lucide-react';
import type { ReportReason } from '../types';

export interface ReportBlockTarget {
  userId: string;
  listingId?: string;
  name: string;
}

interface ReportBlockModalProps {
  target: ReportBlockTarget | null;
  onClose: () => void;
  onSubmitReport: (input: {
    reportedUserId: string;
    reportedListingId?: string;
    reportedName: string;
    reason: ReportReason;
    details?: string;
  }) => Promise<void>;
  onBlockUser: (userId: string, name: string) => Promise<void>;
}

const REASONS: { key: ReportReason; label: string }[] = [
  { key: 'fake_profile', label: 'नक्कली / फर्जी प्रोफाइल' },
  { key: 'wrong_info', label: 'गलत तह, विषय वा स्थान विवरण' },
  { key: 'spam', label: 'अनावश्यक विज्ञापन / स्प्याम' },
  { key: 'harassment', label: 'दुर्व्यवहार / अनुचित व्यवहार' },
];

export function ReportBlockModal({
  target,
  onClose,
  onSubmitReport,
  onBlockUser,
}: ReportBlockModalProps) {
  const [reason, setReason] = useState<ReportReason>('fake_profile');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (target) {
      setReason('fake_profile');
      setDetails('');
      setBusy(false);
    }
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [target, busy, onClose]);

  if (!target) return null;

  const handleReport = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await onSubmitReport({
        reportedUserId: target.userId,
        reportedListingId: target.listingId,
        reportedName: target.name,
        reason,
        details: details.trim() || undefined,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleBlock = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onBlockUser(target.userId, target.name);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-block-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Flag className="w-4 h-4 text-[#c8102e] shrink-0" />
            <h2 id="report-block-title" className="text-sm sm:text-base font-bold text-[#172554] truncate">
              रिपोर्ट / ब्लक — {target.name}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="बन्द गर्नुहोस्"
            className="w-8 h-8 rounded-lg bg-slate-200/80 hover:bg-slate-300 text-slate-700 grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleReport} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="report-reason" className="block text-xs font-bold text-slate-800">
              रिपोर्टको कारण छान्नुहोस्
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as ReportReason)}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#1e3a8a] focus:outline-none"
            >
              {REASONS.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-details" className="block text-xs font-bold text-slate-800">
              थप विवरण (ऐच्छिक)
            </label>
            <textarea
              id="report-details"
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="संक्षेपमा समस्या उल्लेख गर्नुहोस्..."
              className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-[#1e3a8a] focus:outline-none resize-y"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBlock()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" />
              ब्लक गर्नुहोस्
            </button>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c8102e] hover:bg-[#a50d26] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              रिपोर्ट पठाउनुहोस्
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            ब्लक गरेपछि यो शिक्षक तपाईंको म्याच सूची, च्याट र कलबाट तुरुन्तै हट्नेछन्।
          </p>
        </form>
      </div>
    </div>
  );
}

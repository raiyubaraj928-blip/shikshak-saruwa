import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Download,
  ExternalLink,
  FileText,
  Flag,
  MapPin,
  Share2,
  User,
  X,
} from 'lucide-react';
import type { SaruwaNotice } from '../types';
import { sanitizeExternalUrl, sanitizeNoticeImageUrl } from '../utils/url';

interface NoticeDetailModalProps {
  notice: SaruwaNotice | null;
  isReported?: boolean;
  onReport?: (noticeId: string) => void;
  onClose: () => void;
  onShared: (message: string) => void;
}

export function NoticeDetailModal({
  notice,
  isReported = false,
  onReport,
  onClose,
  onShared,
}: NoticeDetailModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!notice) return;
    setCopied(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [notice, onClose]);

  if (!notice) return null;

  const safeImage = sanitizeNoticeImageUrl(notice.imageUrl);
  const safeLink = sanitizeExternalUrl(notice.externalUrl);
  const isPdfLink = Boolean(safeLink && /\.pdf(\?|$)/i.test(safeLink));
  const isSocialLink = Boolean(
    safeLink && /(facebook\.com|fb\.watch|tiktok\.com)/i.test(safeLink)
  );

  const handleShare = async () => {
    const shareText = `${notice.title}\n\n${notice.description}${safeLink ? `\n\nस्रोत: ${safeLink}` : ''}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: notice.title,
          text: notice.description,
          url: safeLink ?? window.location.href,
        });
        onShared('सूचना सेयर गरियो!');
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      onShared('सूचनाको लिङ्क र विवरण क्लिपबोर्डमा कपी भयो!');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onShared('सेयर रद्द गरियो वा कपी गर्न सकिएन।');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notice-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 text-xs text-slate-600 font-medium tabular-nums">
              <Calendar className="w-3.5 h-3.5" />
              {notice.publishedAt}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बन्द गर्नुहोस्"
            className="w-8 h-8 rounded-lg bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 grid place-items-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="space-y-1.5">
            {notice.location && (
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#c8102e]">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{notice.location}</span>
              </p>
            )}
            <h2
              id="notice-detail-title"
              className="text-lg sm:text-xl font-bold text-[#172554] leading-snug"
            >
              {notice.title}
            </h2>
            {notice.postedByName && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>सेयर गर्ने: {notice.postedByName}</span>
              </p>
            )}
            {notice.sourceName && !notice.postedByName && (
              <p className="text-xs font-medium text-slate-500">
                स्रोत: {notice.sourceName}
              </p>
            )}
          </div>

          {safeImage && (
            <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
              <img
                src={safeImage}
                alt={notice.title}
                className="w-full max-h-[52vh] object-contain mx-auto"
              />
            </div>
          )}

          <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
            {notice.description}
          </p>

          {isSocialLink && safeLink && (
            <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#172554]">
                मूल पोस्ट लिङ्क उपलब्ध छ
              </span>
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1e3a8a] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                मूल पोस्ट खोल्नुहोस्
              </a>
            </div>
          )}

          {isPdfLink && safeLink && (
            <div className="bg-red-50/70 border border-red-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#b91c1c]">
                <FileText className="w-4 h-4" />
                आधिकारिक PDF कागजात संलग्न छ
              </span>
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-[#c8102e] hover:bg-[#a50d26] text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                PDF हेर्नुहोस् / डाउनलोड
              </a>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {safeLink && (
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                स्रोत हेर्नुहोस्
              </a>
            )}
            {safeImage && (
              <a
                href={safeImage}
                download={`saruwa-notice-${notice.id}.png`}
                className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                फोटो डाउनलोड
              </a>
            )}
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-[#172554] border border-slate-300 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5" />}
              {copied ? 'कपी भयो!' : 'सेयर गर्नुहोस्'}
            </button>
            {notice.postedByName && onReport && (
              <button
                type="button"
                disabled={isReported}
                onClick={() => onReport(notice.id)}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors ${
                  isReported
                    ? 'bg-amber-50 border-amber-200 text-amber-800 cursor-default'
                    : 'bg-white border-slate-300 text-slate-600 hover:text-[#b91c1c] hover:border-red-200 hover:bg-red-50 cursor-pointer'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                {isReported ? 'रिपोर्ट गरियो' : 'रिपोर्ट'}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            बन्द गर्नुहोस्
          </button>
        </div>
      </div>
    </div>
  );
}

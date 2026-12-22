import { useState } from 'react';
import {
  Check,
  Copy,
  Calendar,
  ExternalLink,
  Flag,
  MapPin,
  Megaphone,
  Plus,
  RefreshCw,
  ZoomIn,
} from 'lucide-react';
import {
  isNetlifyHost,
  OFFICIAL_PORTAL_NOTICE,
  OFFICIAL_PORTAL_URL,
  shouldHideMigrationNotice,
} from '../constants/portalNotice';
import type { SaruwaNotice } from '../types';
import { sanitizeExternalUrl, sanitizeNoticeImageUrl } from '../utils/url';

interface NoticeBoardProps {
  notices: SaruwaNotice[];
  loading?: boolean;
  loadError?: string | null;
  reportedIds?: string[];
  onRefresh?: () => void;
  onOpenShareModal: () => void;
  onReportNotice: (noticeId: string) => void;
  onSelectNotice: (notice: SaruwaNotice) => void;
}

export function NoticeBoard({
  notices,
  loading = false,
  loadError = null,
  reportedIds = [],
  onRefresh,
  onOpenShareModal,
  onReportNotice,
  onSelectNotice,
}: NoticeBoardProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const reportedSet = new Set(reportedIds);
  const visibleNotices = notices.filter((n) => !shouldHideMigrationNotice(n));

  const handleCopyOfficialUrl = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_PORTAL_URL);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Clean Header + Refresh + Share Notice Button */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-bold text-[#172554] flex flex-wrap items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#c8102e] shrink-0" />
            <span>ताजा सरुवा सूचना तथा समाचार</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            सरुवा सम्बन्धी ताजा सूचना तथा शिक्षकहरूले सेयर गरेका जानकारीहरू।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {onRefresh && (
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-[#172554] text-xs sm:text-sm font-semibold px-3.5 py-2.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              ताजा गर्नुहोस्
            </button>
          )}
          <button
            type="button"
            onClick={onOpenShareModal}
            className="inline-flex items-center justify-center gap-1.5 bg-[#c8102e] hover:bg-[#a50d26] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            नयाँ सरुवा सूचना हाल्नुहोस्
          </button>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950"
        >
          <span>{loadError}</span>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="font-bold text-[#1e3a8a] hover:underline cursor-pointer whitespace-nowrap"
            >
              पुनः प्रयास गर्नुहोस्
            </button>
          )}
        </div>
      )}

      {/* Pinned Official Portal Address Notice (shown strictly on old Netlify domains) */}
      {isNetlifyHost() && (
        <article className="bg-blue-50/80 border border-blue-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#1e3a8a] text-white text-[11px] font-bold">
              महत्त्वपूर्ण सूचना
            </span>
            <span className="text-[11px] font-semibold text-blue-900 break-all">
              {OFFICIAL_PORTAL_URL}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-bold text-[#172554] leading-snug">
            {OFFICIAL_PORTAL_NOTICE.title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            {OFFICIAL_PORTAL_NOTICE.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={OFFICIAL_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            पोर्टल खोल्नुहोस्
          </a>
          <button
            type="button"
            onClick={() => void handleCopyOfficialUrl()}
            className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-blue-50 text-[#172554] border border-blue-300 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                लिङ्क कपी भयो!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                लिङ्क कपी
              </>
            )}
            </button>
          </div>
        </article>
      )}

      {/* Notices Feed */}
      {loading && visibleNotices.length === 0 ? (
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-6 py-10 text-center space-y-2">
          <RefreshCw className="w-5 h-5 text-[#1e3a8a] animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            सरुवा सूचनाहरू लोड हुँदैछन्...
          </p>
        </div>
      ) : visibleNotices.length === 0 ? (
        <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl px-6 py-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-900">
            हाल कुनै सरुवा सूचना उपलब्ध छैन
          </p>
          <p className="text-xs text-slate-600">
            तपाईंले देख्नुभएको सरुवा सूचना माथिको बटनबाट सेयर गर्न सक्नुहुन्छ।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleNotices.map((notice) => {
            const safeImage = sanitizeNoticeImageUrl(notice.imageUrl);
            const safeLink = sanitizeExternalUrl(notice.externalUrl);
            const isReported = reportedSet.has(notice.id);
            const isCommunityPost = Boolean(notice.postedByName);

            return (
              <article
                key={notice.id}
                className="bg-slate-50/60 border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-shadow hover:shadow-sm"
              >
                {safeImage && (
                  <button
                    type="button"
                    onClick={() => onSelectNotice(notice)}
                    className="group relative block w-full h-44 bg-slate-200 overflow-hidden cursor-zoom-in"
                    aria-label={`${notice.title} - फोटो र विवरण हेर्नुहोस्`}
                  >
                    <img
                      src={safeImage}
                      alt={notice.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 bg-slate-950/75 text-white text-[11px] font-semibold px-2 py-1 rounded-md">
                      <ZoomIn className="w-3.5 h-3.5" />
                      जुम / डाउनलोड
                    </span>
                  </button>
                )}

                <div className="p-4 flex flex-col flex-1 gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {notice.location ? (
                      <p className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#c8102e] min-w-0">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{notice.location}</span>
                      </p>
                    ) : (
                      <span />
                    )}
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 tabular-nums shrink-0">
                      <Calendar className="w-3 h-3 shrink-0" />
                      {notice.publishedAt}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectNotice(notice)}
                    className="text-left text-sm sm:text-[15px] font-bold text-[#172554] hover:text-[#1e3a8a] hover:underline leading-snug cursor-pointer"
                  >
                    {notice.title}
                  </button>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3 flex-1">
                    {notice.description}
                  </p>

                  <div className="pt-2.5 mt-auto border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectNotice(notice)}
                        className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-[#172554] border border-slate-300 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        पूरा पढ्नुहोस्
                      </button>
                      {safeLink && (
                        <a
                          href={safeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          स्रोत हेर्नुहोस्
                        </a>
                      )}
                    </div>

                    {isCommunityPost && (
                      <button
                        type="button"
                        disabled={isReported}
                        onClick={() => onReportNotice(notice.id)}
                        title="गलत वा भ्रामक सूचना रिपोर्ट गर्नुहोस्"
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
                          isReported
                            ? 'text-amber-700 bg-amber-50 cursor-default'
                            : 'text-slate-500 hover:text-[#b91c1c] hover:bg-red-50 cursor-pointer'
                        }`}
                      >
                        <Flag className="w-3 h-3" />
                        {isReported ? 'रिपोर्ट गरियो' : 'रिपोर्ट'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { Megaphone } from 'lucide-react';
import {
  isNetlifyHost,
  OFFICIAL_PORTAL_NOTICE,
  shouldHideMigrationNotice,
} from '../constants/portalNotice';
import type { SaruwaNotice } from '../types';

interface NoticeTickerProps {
  notices: SaruwaNotice[];
  onSelectNotice: (notice: SaruwaNotice) => void;
}

export function NoticeTicker({ notices, onSelectNotice }: NoticeTickerProps) {
  const visibleNotices = notices.filter((n) => !shouldHideMigrationNotice(n));
  const tickerItems = isNetlifyHost()
    ? [OFFICIAL_PORTAL_NOTICE, ...visibleNotices.slice(0, 7)]
    : visibleNotices.slice(0, 8);
  if (tickerItems.length === 0) return null;

  // Duplicate list once for seamless continuous marquee loop
  const looped = [...tickerItems, ...tickerItems];

  return (
    <div
      aria-label="ताजा सूचना टिकर"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex items-stretch shadow-xs"
    >
      <div className="bg-[#c8102e] text-white px-3.5 py-2 flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0">
        <Megaphone className="w-3.5 h-3.5 shrink-0" />
        <span>ताजा सूचना</span>
      </div>

      <div className="overflow-hidden flex-1 flex items-center py-2">
        <div className="saruwa-ticker-track items-center gap-8 px-4">
          {looped.map((notice, idx) => (
            <button
              key={`${notice.id}-${idx}`}
              type="button"
              onClick={() => onSelectNotice(notice)}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#172554] hover:text-[#c8102e] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{notice.title}</span>
              <span aria-hidden="true" className="text-slate-300 ml-2">
                •
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

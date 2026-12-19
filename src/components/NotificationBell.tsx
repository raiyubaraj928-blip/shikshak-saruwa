import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Mail, Megaphone, Trash2 } from 'lucide-react';
import { toNepaliDigits } from '../data/nepalAdminData';
import type { MatchNotification, SaruwaNotice, TransferListing } from '../types';

interface NotificationBellProps {
  notifications: MatchNotification[];
  listings: TransferListing[];
  noticeAlerts?: SaruwaNotice[];
  unreadNoticeIds?: string[];
  onOpenNotice?: (notice: SaruwaNotice) => void;
  onOpenPartner: (notification: MatchNotification) => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
}

export function NotificationBell({
  notifications,
  listings,
  noticeAlerts = [],
  unreadNoticeIds = [],
  onOpenNotice,
  onOpenPartner,
  onMarkAllRead,
  onClearAll,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadNoticeSet = new Set(unreadNoticeIds);
  const unreadMatchCount = notifications.filter((n) => !n.read).length;
  const unreadNoticeCount = noticeAlerts.filter((n) => unreadNoticeSet.has(n.id)).length;
  const unreadCount = unreadMatchCount + unreadNoticeCount;
  const hasAnyItems = notifications.length > 0 || noticeAlerts.length > 0;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const buildMailtoHref = (n: MatchNotification, email: string) => {
    const subject = encodeURIComponent(
      `नयाँ पारस्परिक म्याच भेटियो - ${n.partnerPalika}`
    );
    const body = encodeURIComponent(
      `नमस्कार,\n\nशिक्षक पारस्परिक सरुवा सहजीकरणमा तपाईंको पालिकामा नयाँ पारस्परिक म्याच भेटिएको छ!\n\nमिल्ने शिक्षक: ${n.partnerName}\nहाल कार्यरत: ${n.partnerPalika}, ${n.partnerDistrict}\nतह र विषय: ${n.level} · ${n.subject}\n\nएप खोलेर विवरण हेरी सम्पर्क अनुरोध वा WhatsApp/Viber मार्फत कुराकानी गर्न सक्नुहुन्छ।`
    );
    return `mailto:${email}?subject=${subject}&body=${body}`;
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`सूचना घण्टी (${toNepaliDigits(unreadCount)} नपढिएको)`}
        aria-expanded={open}
        aria-haspopup="true"
        className={`relative w-9 h-9 rounded-lg grid place-items-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
          unreadCount > 0
            ? 'bg-red-500/20 text-white hover:bg-red-500/30 ring-1 ring-red-400/60'
            : 'bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white'
        }`}
      >
        <Bell className="w-[18px] h-[18px]" strokeWidth={2.2} />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-bold leading-none grid place-items-center ring-2 ring-[#172554] tabular-nums animate-pulse"
          >
            {toNepaliDigits(unreadCount > 9 ? '9+' : unreadCount)}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="म्याच सूचनाहरू"
          className="absolute right-0 mt-2 w-[min(92vw,370px)] bg-white text-slate-900 rounded-xl border border-slate-200 shadow-2xl overflow-hidden z-50"
        >
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div className="text-sm font-bold text-[#172554] tabular-nums">
              सूचनाहरू{' '}
              {unreadCount > 0 && (
                <span className="text-xs font-semibold text-[#c8102e]">
                  ({toNepaliDigits(unreadCount)} नयाँ)
                </span>
              )}
            </div>
            {hasAnyItems && (
              <div className="flex items-center gap-2 text-[11px]">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 font-semibold text-[#1e3a8a] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    सबै पढियो
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    aria-label="सबै सूचना हटाउनुहोस्"
                    className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    खाली
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {!hasAnyItems ? (
              <div className="p-6 text-center space-y-1.5">
                <Bell className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  हाल कुनै नयाँ सूचना छैन
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  नयाँ सरुवा सूचना वा मिल्ने पारस्परिक म्याच भेटिनासाथ यही रातो घण्टीमा तत्काल
                  सूचना आउनेछ।
                </p>
              </div>
            ) : (
              <>
                {noticeAlerts.slice(0, 6).map((notice) => {
                  const isUnread = unreadNoticeSet.has(notice.id);
                  return (
                    <div
                      key={`notice-${notice.id}`}
                      className={`p-3.5 transition-colors ${
                        isUnread
                          ? 'bg-amber-50/70 hover:bg-amber-50'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenNotice?.(notice);
                        }}
                        className="w-full text-left space-y-1 cursor-pointer"
                      >
                        <div className="flex items-start gap-2">
                          <Megaphone
                            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                              isUnread ? 'text-[#c8102e]' : 'text-slate-400'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-[#1e3a8a] leading-snug">
                              {notice.location
                                ? `${notice.location} को नयाँ सरुवा सूचना सेयर गरिएको छ!`
                                : 'नयाँ सरुवा सूचना'}
                              {isUnread && (
                                <span className="ml-1.5 text-[#c8102e]">● नयाँ</span>
                              )}
                            </p>
                            <p className="text-xs font-semibold text-slate-900 mt-0.5 leading-snug line-clamp-2">
                              {notice.title}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              {notice.publishedAt}
                            </p>
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
                {notifications.map((n) => {
                const myListing = listings.find((l) => l.id === n.myListingId);
                return (
                  <div
                    key={n.id}
                    className={`p-3.5 transition-colors ${
                      n.read ? 'bg-white hover:bg-slate-50' : 'bg-red-50/45 hover:bg-red-50/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenPartner(n);
                      }}
                      className="w-full text-left space-y-1 cursor-pointer"
                    >
                      <div className="flex items-start gap-2">
                        {!n.read && (
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full bg-[#c8102e] shrink-0 mt-1.5"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#c8102e] leading-snug">
                            {n.message}
                          </p>
                          <p className="text-xs text-slate-800 mt-0.5 leading-snug">
                            <strong>{n.partnerName}</strong> — {n.partnerPalika},{' '}
                            {n.partnerDistrict}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {n.level} · {n.subject} · {n.createdAt}
                          </p>
                        </div>
                      </div>
                    </button>

                    {myListing?.email && (
                      <div className="mt-2 pt-2 border-t border-slate-200/70 flex justify-end">
                        <a
                          href={buildMailtoHref(n, myListing.email)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1e3a8a] hover:underline"
                        >
                          <Mail className="w-3 h-3" />
                          इमेल अलर्ट पठाउनुहोस् ({myListing.email})
                        </a>
                      </div>
                    )}
                    </div>
                  );
                })}
              </>
            )}
          </div>

          <div className="px-4 py-2 border-t border-slate-100 bg-slate-50 text-[10.5px] text-slate-500 leading-snug">
            एप खोल्दा नयाँ म्याच स्वतः जाँचिन्छ। स्वचालित ब्याकग्राउन्ड इमेलका लागि सर्भर/इमेल सेवा जडान आवश्यक हुन्छ।
          </div>
        </div>
      )}
    </div>
  );
}

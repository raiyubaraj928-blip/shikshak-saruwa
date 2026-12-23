import { LogIn, LogOut, MessageCircle, Plus, QrCode, ShieldCheck } from 'lucide-react';
import type { MatchNotification, SaruwaNotice, TransferListing } from '../types';
import { useAuth } from './AuthProvider';
import { NotificationBell } from './NotificationBell';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  notifications: MatchNotification[];
  listings: TransferListing[];
  noticeAlerts?: SaruwaNotice[];
  unreadNoticeIds?: string[];
  onOpenNotice?: (notice: SaruwaNotice) => void;
  onOpenPartnerFromNotification: (notification: MatchNotification) => void;
  onMarkAllNotificationsRead: () => void;
  onClearNotifications: () => void;
  onOpenPost: () => void;
  onOpenGuide: () => void;
  onOpenDocuments: () => void;
  onOpenAdmin?: () => void;
  onOpenInbox?: () => void;
  unreadChatCount?: number;
  onOpenQR?: () => void;
  onJumpToMatcher: () => void;
  onJumpToDirectory: () => void;
  onJumpToNotices?: () => void;
  onSignIn: () => void;
}

export function Header({
  notifications,
  listings,
  noticeAlerts = [],
  unreadNoticeIds = [],
  onOpenNotice,
  onOpenPartnerFromNotification,
  onMarkAllNotificationsRead,
  onClearNotifications,
  onOpenPost,
  onOpenGuide,
  onOpenDocuments,
  onOpenAdmin,
  onOpenInbox,
  unreadChatCount = 0,
  onOpenQR,
  onJumpToMatcher,
  onJumpToDirectory,
  onJumpToNotices,
  onSignIn,
}: HeaderProps) {
  const { user, isAdmin, signingIn, signOutUser } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-[#172554]/95 backdrop-blur-md text-white shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
        <a
          href="#top"
          className="flex items-center gap-2 text-white font-bold text-sm sm:text-base xl:text-lg tracking-tight min-w-0 shrink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-md"
        >
          <img
            src="/icon.svg"
            alt=""
            width="36"
            height="36"
            decoding="async"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover shadow-sm ring-1 ring-white/30 shrink-0"
          />
          <span className="hidden md:inline truncate">पारस्परिक शिक्षक सरुवा सहजीकरण पोर्टल</span>
          <span className="hidden min-[400px]:inline md:hidden truncate">शिक्षक सरुवा पोर्टल</span>
          <span className="min-[400px]:hidden truncate text-xs">सरुवा पोर्टल</span>
        </a>

        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-200">
          <button
            type="button"
            onClick={onJumpToMatcher}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            म्याच खोज
          </button>
          <button
            type="button"
            onClick={onJumpToDirectory}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            मेरा म्याच
          </button>
          {onJumpToNotices && (
            <button
              type="button"
              onClick={onJumpToNotices}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ताजा सूचना
            </button>
          )}
          <button
            type="button"
            onClick={onOpenDocuments}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            अनुसूची–१७ PDF
          </button>
          <button
            type="button"
            onClick={onOpenGuide}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            निर्देशिका
          </button>
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              सञ्चालक कक्ष
            </button>
          )}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {user && onOpenInbox && (
            <button
              type="button"
              onClick={onOpenInbox}
              title="च्याट / कल"
              aria-label="च्याट / कल"
              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white grid place-items-center transition-colors shrink-0 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              {unreadChatCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] sm:min-w-[18px] sm:h-[18px] px-1 rounded-full bg-[#c8102e] border border-[#172554] text-white text-[10px] font-bold leading-none grid place-items-center tabular-nums">
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </span>
              )}
            </button>
          )}
          {onOpenQR && (
            <button
              type="button"
              onClick={onOpenQR}
              title="Support Developer"
              aria-label="Support Developer"
              className="hidden sm:grid w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white place-items-center transition-colors shrink-0 cursor-pointer"
            >
              <QrCode className="w-[18px] h-[18px]" />
            </button>
          )}
          <PWAInstallButton />
          <NotificationBell
            notifications={notifications}
            listings={listings}
            noticeAlerts={noticeAlerts}
            unreadNoticeIds={unreadNoticeIds}
            onOpenNotice={onOpenNotice}
            onOpenPartner={onOpenPartnerFromNotification}
            onMarkAllRead={onMarkAllNotificationsRead}
            onClearAll={onClearNotifications}
          />

          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              title="सञ्चालक कक्ष"
              aria-label="सञ्चालक कक्ष"
              className="lg:hidden inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden min-[460px]:inline">कक्ष</span>
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              title={`${user.email ?? user.displayName ?? ''} — लगआउट गर्नुहोस्`}
              aria-label="लगआउट"
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">लगआउट</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="inline-flex items-center gap-1 bg-white/10 hover:bg-white/20 disabled:opacity-60 text-white text-xs font-semibold px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>लगइन</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPost}
            className="inline-flex items-center gap-1 sm:gap-1.5 bg-[#c8102e] hover:bg-[#a50d26] text-white text-xs sm:text-sm font-semibold px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#172554] focus-visible:ring-white"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span className="hidden sm:inline">दर्ता गर्नुहोस्</span>
            <span className="sm:hidden">दर्ता</span>
          </button>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-r from-emerald-400 via-sky-400 to-fuchsia-500"
      />
    </header>
  );
}

import { useEffect, useState } from 'react';
import { Bell, MessageCircle, Phone, Video, X } from 'lucide-react';
import type { CallType, ChatPartner, MatchChatSummary } from '../types';
import { useAuth } from './AuthProvider';

interface MatchInboxModalProps {
  isOpen: boolean;
  chats: MatchChatSummary[];
  seenChatMap: Record<string, number>;
  blockedUserIds: Set<string>;
  onClose: () => void;
  onOpenChat: (partner: ChatPartner) => void;
  onStartCall: (partner: ChatPartner, callType: CallType) => void;
  onToast?: (text: string, variant?: 'default' | 'success' | 'warning') => void;
}

function formatShortTime(ms: number): string {
  if (!ms) return '';
  return new Date(ms).toLocaleDateString('ne-NP', {
    month: 'short',
    day: 'numeric',
  });
}

export function MatchInboxModal({
  isOpen,
  chats,
  seenChatMap,
  blockedUserIds,
  onClose,
  onOpenChat,
  onStartCall,
  onToast,
}: MatchInboxModalProps) {
  const { user } = useAuth();
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  useEffect(() => {
    if (!isOpen) return;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPerm(Notification.permission);
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const visibleChats = chats.filter((chat) => {
    const partnerId = chat.uidA === user.uid ? chat.uidB : chat.uidA;
    return !blockedUserIds.has(partnerId);
  });

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifPerm(result);
      if (result === 'granted') {
        onToast?.('नयाँ म्यासेज र म्याचको ब्राउजर अलर्ट सक्रिय भयो!', 'success');
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-inbox-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md max-h-[82vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-[#172554] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-emerald-300" />
            <h2 id="match-inbox-title" className="text-base font-bold">
              म्याच च्याट र कल
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बन्द गर्नुहोस्"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {notifPerm === 'default' && (
          <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] font-semibold text-amber-900">
              नयाँ म्यासेज आउँदा तत्काल ब्राउजर अलर्ट पाउनुहोस्
            </span>
            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className="inline-flex items-center gap-1 bg-[#1e3a8a] hover:bg-[#172554] text-white text-[11px] font-semibold px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer"
            >
              <Bell className="w-3 h-3" />
              अलर्ट अन
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {visibleChats.length === 0 ? (
            <div className="text-center py-12 px-6 space-y-2">
              <p className="text-sm font-semibold text-slate-700">
                कुनै च्याट सुरु भएको छैन
              </p>
              <p className="text-xs text-slate-500">
                १००% पारस्परिक म्याच भएका शिक्षकको कार्डमा रहेको <strong>च्याट</strong>,{' '}
                <strong>अडियो कल</strong> वा <strong>भिडियो कल</strong> बटनबाट कुराकानी सुरु गर्नुहोस्।
              </p>
            </div>
          ) : (
            visibleChats.map((chat) => {
              const isA = chat.uidA === user.uid;
              const partner: ChatPartner = {
                partnerId: isA ? chat.uidB : chat.uidA,
                partnerName: isA ? chat.nameB : chat.nameA,
                myName: isA ? chat.nameA : chat.nameB,
              };
              const lastSeen = seenChatMap[chat.chatId] ?? 0;
              const isUnread =
                Boolean(chat.lastMessage) &&
                chat.lastSenderId !== user.uid &&
                chat.updatedAtMs > lastSeen;

              return (
                <div
                  key={chat.chatId}
                  className={`px-4 py-3.5 hover:bg-slate-50 flex items-center justify-between gap-3 ${
                    isUnread ? 'bg-blue-50/60' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenChat(partner);
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-[#c8102e] shrink-0" />
                        )}
                        <span
                          className={`text-sm truncate ${
                            isUnread ? 'font-extrabold text-[#172554]' : 'font-bold text-slate-900'
                          }`}
                        >
                          {partner.partnerName}
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {formatShortTime(chat.updatedAtMs)}
                      </span>
                    </div>
                    <p
                      className={`text-xs truncate mt-0.5 ${
                        isUnread ? 'font-semibold text-slate-800' : 'text-slate-500'
                      }`}
                    >
                      {chat.lastMessage || 'नयाँ कुराकानी सुरु गर्नुहोस्'}
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartCall(partner, 'audio');
                      }}
                      title="अडियो कल"
                      aria-label="अडियो कल"
                      className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 grid place-items-center cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartCall(partner, 'video');
                      }}
                      title="भिडियो कल"
                      aria-label="भिडियो कल"
                      className="w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1e3a8a] grid place-items-center cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

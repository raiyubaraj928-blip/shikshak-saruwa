import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { MessageCircle, Phone, Video, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { CallType, ChatPartner, MatchChatSummary } from '../types';
import { useAuth } from './AuthProvider';

interface MatchInboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenChat: (partner: ChatPartner) => void;
  onStartCall: (partner: ChatPartner, callType: CallType) => void;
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
  onClose,
  onOpenChat,
  onStartCall,
}: MatchInboxModalProps) {
  const { user } = useAuth();
  const [chats, setChats] = useState<MatchChatSummary[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !user) return;
    setLoading(true);

    const q = query(
      collection(db, 'match_chats'),
      where('participants', 'array-contains', user.uid),
      limit(30)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: MatchChatSummary[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              chatId: d.id,
              uidA: String(data.uidA ?? ''),
              uidB: String(data.uidB ?? ''),
              nameA: String(data.nameA ?? 'शिक्षक'),
              nameB: String(data.nameB ?? 'शिक्षक'),
              lastMessage: String(data.lastMessage ?? ''),
              lastSenderId: String(data.lastSenderId ?? ''),
              updatedAtMs: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : 0,
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setChats(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'match_chats');
      }
    );

    return () => unsubscribe();
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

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

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {loading ? (
            <p className="text-center text-xs text-slate-500 py-10">लोड हुँदैछ...</p>
          ) : chats.length === 0 ? (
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
            chats.map((chat) => {
              const isA = chat.uidA === user.uid;
              const partner: ChatPartner = {
                partnerId: isA ? chat.uidB : chat.uidA,
                partnerName: isA ? chat.nameB : chat.nameA,
                myName: isA ? chat.nameA : chat.nameB,
              };
              return (
                <div
                  key={chat.chatId}
                  className="px-4 py-3.5 hover:bg-slate-50 flex items-center justify-between gap-3"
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
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {partner.partnerName}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {formatShortTime(chat.updatedAtMs)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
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

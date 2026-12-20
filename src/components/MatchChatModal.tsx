import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { ClipboardCheck, Flag, MessageCircle, Phone, Send, Video, X } from 'lucide-react';
import {
  db,
  handleFirestoreError,
  makeChatId,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import type { CallType, ChatMessageRecord, ChatPartner } from '../types';
import { sanitizeExternalUrl } from '../utils/url';
import { useAuth } from './AuthProvider';

interface MatchChatModalProps {
  partner: ChatPartner | null;
  onClose: () => void;
  onStartCall: (partner: ChatPartner, callType: CallType) => void;
  onOpenTracker?: (partner: ChatPartner) => void;
  onReportBlock?: (partner: ChatPartner) => void;
}

function formatMessageTime(ms: number): string {
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString('ne-NP', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

const URL_REGEX = /(https?:\/\/[^\s]+)/gi;

function renderMessageWithLinks(text: string, isMine: boolean) {
  const parts = text.split(URL_REGEX);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      const safeUrl = sanitizeExternalUrl(part);
      if (safeUrl) {
        return (
          <a
            key={`${idx}-${safeUrl}`}
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`underline break-all font-medium ${
              isMine
                ? 'text-sky-200 hover:text-white'
                : 'text-blue-600 hover:text-blue-800'
            }`}
          >
            {part}
          </a>
        );
      }
    }
    return part;
  });
}

export function MatchChatModal({
  partner,
  onClose,
  onStartCall,
  onOpenTracker,
  onReportBlock,
}: MatchChatModalProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [chatReady, setChatReady] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const chatId = user && partner ? makeChatId(user.uid, partner.partnerId) : null;

  useEffect(() => {
    if (!user || !partner || !chatId) {
      setMessages([]);
      setChatReady(false);
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    setLoading(true);
    setChatReady(false);
    setErrorMsg(null);

    const initChat = async () => {
      try {
        const chatRef = doc(db, 'match_chats', chatId);
        const snap = await getDoc(chatRef);
        if (!snap.exists()) {
          const [uidA, uidB] = [user.uid, partner.partnerId].sort();
          const nameA = (uidA === user.uid ? partner.myName : partner.partnerName).slice(0, 120) || 'शिक्षक';
          const nameB = (uidB === user.uid ? partner.myName : partner.partnerName).slice(0, 120) || 'शिक्षक';
          await setDoc(chatRef, {
            participants: [uidA, uidB],
            uidA,
            uidB,
            nameA,
            nameB,
            lastMessage: '',
            lastSenderId: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (cancelled) return;
        setChatReady(true);

        const msgsQuery = query(
          collection(db, 'match_chats', chatId, 'messages'),
          orderBy('createdAt', 'asc'),
          limit(100)
        );
        unsubscribe = onSnapshot(
          msgsQuery,
          (snapshot) => {
            const loaded: ChatMessageRecord[] = snapshot.docs.map((d) => {
              const data = d.data();
              const createdAtMs = data.createdAt?.toMillis
                ? data.createdAt.toMillis()
                : Date.now();
              return {
                id: d.id,
                chatId,
                senderId: String(data.senderId ?? ''),
                senderName: String(data.senderName ?? 'शिक्षक'),
                text: String(data.text ?? ''),
                createdAtMs,
              };
            });
            setMessages(loaded);
            setLoading(false);
          },
          (err) => {
            setLoading(false);
            handleFirestoreError(err, OperationType.LIST, `match_chats/${chatId}/messages`);
          }
        );
      } catch (err) {
        if (!cancelled) {
          setLoading(false);
          setErrorMsg('च्याट खोल्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।');
          console.error(err);
        }
      }
    };

    void initChat();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [user, partner, chatId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!partner) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [partner, onClose]);

  if (!partner || !user || !chatId) return null;

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const cleanText = draft.trim().slice(0, 1000);
    if (!cleanText || sending || !chatReady) return;

    setSending(true);
    setErrorMsg(null);
    const msgId = makeSafeDocId('msg');
    const cleanSender = (partner.myName || user.displayName || 'शिक्षक').trim().slice(0, 120);

    try {
      await setDoc(doc(db, 'match_chats', chatId, 'messages', msgId), {
        chatId,
        senderId: user.uid,
        senderName: cleanSender,
        text: cleanText,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'match_chats', chatId), {
        lastMessage: cleanText.slice(0, 300),
        lastSenderId: user.uid,
        updatedAt: serverTimestamp(),
      });
      setDraft('');
    } catch (err) {
      setErrorMsg('सन्देश पठाउन सकिएन। कृपया पुनः प्रयास गर्नुहोस्।');
      handleFirestoreError(err, OperationType.CREATE, `match_chats/${chatId}/messages/${msgId}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-chat-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg h-[82vh] max-h-[680px] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#172554] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-white/15 grid place-items-center shrink-0">
              <MessageCircle className="w-4 h-4 text-emerald-300" />
            </span>
            <div className="min-w-0">
              <h2 id="match-chat-title" className="text-sm sm:text-base font-bold truncate">
                {partner.partnerName}
              </h2>
              {partner.partnerSubtitle && (
                <p className="text-[11px] text-slate-300 truncate">
                  {partner.partnerSubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenTracker && (
              <button
                type="button"
                onClick={() => onOpenTracker(partner)}
                title="सरुवा प्रक्रिया ट्र्याकर"
                aria-label="सरुवा प्रक्रिया ट्र्याकर"
                className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-emerald-300 grid place-items-center transition-colors cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartCall(partner, 'audio')}
              title="अडियो कल गर्नुहोस्"
              aria-label="अडियो कल गर्नुहोस्"
              className="w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white grid place-items-center transition-colors cursor-pointer"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onStartCall(partner, 'video')}
              title="भिडियो कल गर्नुहोस्"
              aria-label="भिडियो कल गर्नुहोस्"
              className="w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-500 text-white grid place-items-center transition-colors cursor-pointer"
            >
              <Video className="w-4 h-4" />
            </button>
            {onReportBlock && (
              <button
                type="button"
                onClick={() => onReportBlock(partner)}
                title="रिपोर्ट / ब्लक"
                aria-label="रिपोर्ट / ब्लक"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-red-600/80 text-white grid place-items-center transition-colors cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="बन्द गर्नुहोस्"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white grid place-items-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 bg-slate-50 space-y-2.5">
          {loading ? (
            <p className="text-center text-xs text-slate-500 py-10">
              च्याट लोड हुँदैछ...
            </p>
          ) : messages.length === 0 ? (
            <div className="text-center py-10 px-4 space-y-2">
              <p className="text-sm font-semibold text-slate-700">
                कुराकानी सुरु गर्नुहोस्
              </p>
              <p className="text-xs text-slate-500">
                यो च्याट र अडियो/भिडियो कल तपाईंहरू दुई म्याच भएका शिक्षकबीच मात्र निजी रहन्छ।
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderId === user.uid;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words shadow-xs ${
                      isMine
                        ? 'bg-[#1e3a8a] text-white rounded-br-sm'
                        : 'bg-white text-slate-900 border border-slate-200 rounded-bl-sm'
                    }`}
                  >
                    {renderMessageWithLinks(msg.text, isMine)}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                    {formatMessageTime(msg.createdAtMs)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {errorMsg && (
          <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="px-3 py-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={draft}
            maxLength={1000}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="सन्देश लेख्नुहोस्..."
            className="flex-1 h-10 rounded-full border border-slate-300 bg-slate-50 px-4 text-sm text-slate-900 focus:border-[#1e3a8a] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending || !chatReady}
            aria-label="सन्देश पठाउनुहोस्"
            className="w-10 h-10 rounded-full bg-[#1e3a8a] hover:bg-[#172554] disabled:opacity-50 text-white grid place-items-center transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

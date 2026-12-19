import { useState, type FormEvent } from 'react';
import { LifeBuoy, Send, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import { useAuth } from './AuthProvider';

interface SupportRequestModalProps {
  isOpen: boolean;
  defaultName?: string;
  onClose: () => void;
  onSubmitted: (msg: string) => void;
  onRequireLogin: () => void;
}

export function SupportRequestModal({
  isOpen,
  defaultName = '',
  onClose,
  onSubmitted,
  onRequireLogin,
}: SupportRequestModalProps) {
  const { user } = useAuth();
  const [senderName, setSenderName] = useState(defaultName);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      onRequireLogin();
      return;
    }

    const cleanName = (senderName || user.displayName || 'शिक्षक').trim().slice(0, 120);
    const cleanSubject = subject.trim().slice(0, 160);
    const cleanMessage = message.trim().slice(0, 1200);

    if (!cleanSubject || !cleanMessage) {
      setError('कृपया विषय र समस्या/सन्देश दुवै भर्नुहोस्।');
      return;
    }

    setSubmitting(true);
    const reqId = makeSafeDocId('support');
    const path = `support_requests/${reqId}`;
    try {
      await setDoc(doc(db, 'support_requests', reqId), {
        ownerId: user.uid,
        senderName: cleanName,
        senderEmail: (user.email ?? '').slice(0, 160),
        subject: cleanSubject,
        message: cleanMessage,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubject('');
      setMessage('');
      onSubmitted('तपाईंको सहायता अनुरोध सञ्चालक कक्षमा पठाइयो!');
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <LifeBuoy className="w-5 h-5 text-[#c8102e]" />
            <h2 id="support-modal-title" className="text-base font-bold text-[#172554]">
              सहायता अनुरोध पठाउनुहोस्
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बन्द गर्नुहोस्"
            className="w-8 h-8 rounded-lg bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-[#b91c1c] text-xs font-semibold rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="support-name" className="text-xs font-bold text-slate-800 block">
              तपाईंको नाम
            </label>
            <input
              id="support-name"
              type="text"
              maxLength={120}
              value={senderName || user?.displayName || ''}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="शिक्षकको पूरा नाम"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="support-subject" className="text-xs font-bold text-slate-800 block">
              विषय <span className="text-[#c8102e]">*</span>
            </label>
            <input
              id="support-subject"
              type="text"
              required
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="जस्तै: पालिका नाम सच्याउने वा म्याच सम्बन्धी सहयोग"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="support-message" className="text-xs font-bold text-slate-800 block">
              विवरण <span className="text-[#c8102e]">*</span>
            </label>
            <textarea
              id="support-message"
              required
              rows={4}
              maxLength={1200}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="तपाईंको प्रश्न वा समस्या स्पष्ट लेख्नुहोस्..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30 resize-y"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              रद्द गर्नुहोस्
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'पठाउँदै...' : 'अनुरोध पठाउनुहोस्'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

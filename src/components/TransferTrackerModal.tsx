import { useEffect, useState } from 'react';
import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { CheckCircle2, ClipboardCheck, ShieldCheck, X } from 'lucide-react';
import { db, handleFirestoreError, makeChatId, OperationType } from '../lib/firebase';
import type { AgreementStage, ChatPartner } from '../types';
import { useAuth } from './AuthProvider';

interface TransferTrackerModalProps {
  partner: ChatPartner | null;
  myListingId?: string | null;
  onClose: () => void;
  onCompletedHideOwn?: (myListingId: string) => void;
  onToast: (text: string, variant?: 'default' | 'success' | 'warning') => void;
}

const STAGES: { key: AgreementStage; label: string; desc: string }[] = [
  {
    key: 'talking',
    label: '१. कुराकानी भयो',
    desc: 'दुवै शिक्षकबीच प्रारम्भिक सहमति र विवरण जाँच भयो।',
  },
  {
    key: 'school_consent',
    label: '२. विद्यालय सहमति',
    desc: 'दुवै विद्यालयका प्र.अ. / वि.व्य.स. बाट सहमति पत्र तयार भयो।',
  },
  {
    key: 'palika_edcu',
    label: '३. पालिका / EDCU स्वीकृति',
    desc: 'स्थानीय तह शिक्षा शाखा वा EDCU मा संयुक्त निवेदन बुझाइयो / स्वीकृति भयो।',
  },
  {
    key: 'completed',
    label: '४. सरुवा सम्पन्न',
    desc: 'सरुवा पूरा भयो — तपाईंको सक्रिय पोस्ट स्वतः सार्वजनिक सूचीबाट लुक्नेछ।',
  },
];

export function TransferTrackerModal({
  partner,
  myListingId,
  onClose,
  onCompletedHideOwn,
  onToast,
}: TransferTrackerModalProps) {
  const { user } = useAuth();
  const [stage, setStage] = useState<AgreementStage | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [existsInDb, setExistsInDb] = useState(false);

  const agreementId = user && partner ? makeChatId(user.uid, partner.partnerId) : null;

  useEffect(() => {
    if (!user || !partner || !agreementId) {
      setStage(null);
      setExistsInDb(false);
      setConfirmComplete(false);
      return;
    }

    setLoading(true);
    setConfirmComplete(false);
    const ref = doc(db, 'transfer_agreements', agreementId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setExistsInDb(true);
          const s = data.stage as AgreementStage;
          setStage(
            s === 'talking' || s === 'school_consent' || s === 'palika_edcu' || s === 'completed'
              ? s
              : 'talking'
          );
        } else {
          setExistsInDb(false);
          setStage(null);
        }
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.GET, `transfer_agreements/${agreementId}`);
      }
    );

    return unsub;
  }, [user, partner, agreementId]);

  useEffect(() => {
    if (!partner) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [partner, onClose]);

  if (!partner || !user || !agreementId) return null;

  const currentIdx = stage ? STAGES.findIndex((s) => s.key === stage) : -1;
  const isLocked = stage === 'completed';

  const handleSetStage = async (target: AgreementStage) => {
    if (isLocked || saving) return;
    if (target === 'completed' && !confirmComplete) {
      setConfirmComplete(true);
      return;
    }
    setSaving(true);
    setConfirmComplete(false);
    const path = `transfer_agreements/${agreementId}`;
    try {
      const ref = doc(db, 'transfer_agreements', agreementId);
      if (existsInDb) {
        await updateDoc(ref, {
          stage: target,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        const [uidA, uidB] = [user.uid, partner.partnerId].sort();
        const nameA = (uidA === user.uid ? partner.myName : partner.partnerName).slice(0, 120) || 'शिक्षक';
        const nameB = (uidB === user.uid ? partner.myName : partner.partnerName).slice(0, 120) || 'शिक्षक';
        await setDoc(ref, {
          participants: [uidA, uidB],
          uidA,
          uidB,
          nameA,
          nameB,
          stage: target,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (target === 'completed') {
        if (myListingId && onCompletedHideOwn) {
          onCompletedHideOwn(myListingId);
        }
        onToast('बधाई छ! सरुवा सम्पन्न चिन्ह लगाइयो र तपाईंको पोस्ट लुकाइयो।', 'success');
      } else {
        onToast('सरुवा प्रक्रिया अवस्था अपडेट गरियो।', 'success');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tracker-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 bg-[#172554] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardCheck className="w-5 h-5 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <h2 id="tracker-modal-title" className="text-base font-bold truncate">
                सरुवा प्रक्रिया ट्र्याकर
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {partner.partnerName} सँगको पारस्परिक सरुवा स्थिति
              </p>
            </div>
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

        <div className="p-5 space-y-4">
          {loading ? (
            <p className="text-center text-xs text-slate-500 py-6">अवस्था लोड हुँदैछ...</p>
          ) : (
            <>
              {isLocked && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center gap-2 text-xs font-bold text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>सरुवा सम्पन्न भइसकेको छ — दुवै शिक्षकलाई बधाई छ!</span>
                </div>
              )}

              <div className="space-y-2.5">
                {STAGES.map((item, idx) => {
                  const done = currentIdx >= idx;
                  const isCurrent = currentIdx === idx;
                  return (
                    <div
                      key={item.key}
                      className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 transition-colors ${
                        done
                          ? 'border-emerald-300 bg-emerald-50/70'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <CheckCircle2
                          className={`w-5 h-5 shrink-0 mt-0.5 ${
                            done ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        <div>
                          <div className="text-sm font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                            <span>{item.label}</span>
                            {isCurrent && (
                              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                                हालको अवस्था
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">{item.desc}</p>
                        </div>
                      </div>

                      {!isLocked && (
                        <button
                          type="button"
                          disabled={saving || isCurrent}
                          onClick={() => void handleSetStage(item.key)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                            item.key === 'completed'
                              ? 'bg-[#c8102e] hover:bg-[#a50d26] text-white'
                              : isCurrent
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#1e3a8a] hover:bg-[#172554] text-white'
                          }`}
                        >
                          {isCurrent ? 'चयन भएको' : 'अपडेट'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {confirmComplete && !isLocked && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-amber-950 leading-relaxed">
                    के तपाईं निश्चित रूपमा <strong>सरुवा सम्पन्न</strong> चिन्ह लगाउन चाहनुहुन्छ?
                    पुष्टि भएपछि यो अवस्था लक हुनेछ र तपाईंको पोस्ट स्वतः सार्वजनिक सूचीबाट लुक्नेछ।
                  </p>
                  <div className="flex items-center gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setConfirmComplete(false)}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                    >
                      रद्द गर्नुहोस्
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSetStage('completed')}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#c8102e] hover:bg-[#a50d26] rounded-lg cursor-pointer"
                    >
                      हो, सम्पन्न भयो
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

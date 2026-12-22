import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  Flag,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import { formatWardLabel, toNepaliDigits } from '../data/nepalAdminData';
import type { ContactRequestRecord, MatchScore, TransferListing } from '../types';
import { buildViberUrl, buildWhatsAppUrl, maskPhoneNumber } from '../utils/privacy';
import { MatchedToggleSwitch } from './MatchedToggleSwitch';

interface DetailModalProps {
  listing: TransferListing | null;
  mutualPartners: TransferListing[];
  isContactUnlocked: boolean;
  matchScore?: MatchScore;
  matchReason?: string;
  contactRequest: ContactRequestRecord | null;
  incomingRequestStatus?: 'pending' | 'accepted' | 'declined' | null;
  onOpenIncomingRequests?: () => void;
  onSendContactRequest: (listingId: string, note: string) => void;
  onCancelContactRequest: (listingId: string) => void;
  onToggleHidden?: (id: string) => void;
  onJumpToMatcher: () => void;
  onOpenDocuments: (listing: TransferListing, partner: TransferListing | null) => void;
  onStartChat?: (listing: TransferListing) => void;
  onStartCall?: (listing: TransferListing, callType: 'audio' | 'video') => void;
  onOpenTracker?: (listing: TransferListing) => void;
  onReportBlock?: (listing: TransferListing) => void;
  onClose: () => void;
  onCopied: () => void;
}

export function DetailModal({
  listing,
  mutualPartners,
  isContactUnlocked,
  matchScore = 0,
  matchReason = '',
  contactRequest,
  incomingRequestStatus = null,
  onOpenIncomingRequests,
  onSendContactRequest,
  onCancelContactRequest,
  onToggleHidden,
  onJumpToMatcher,
  onOpenDocuments,
  onStartChat,
  onStartCall,
  onOpenTracker,
  onReportBlock,
  onClose,
  onCopied,
}: DetailModalProps) {
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (listing) {
      setMessageText(
        `नमस्कार ${listing.name} ज्यू, शिक्षक पारस्परिक सरुवा सहजीकरणमा तपाईंको ${listing.currentPalika} (${listing.currentDistrict}) बाट सरुवा आवेदन देखें। म तपाईंले चाहेको पालिकामा (${listing.level}, ${listing.subject}) कार्यरत छु। पारस्परिक सरुवाका लागि कुराकानी गर्न चाहन्छु।`
      );
      setCopied(false);
    }
  }, [listing]);

  useEffect(() => {
    if (!listing) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [listing, onClose]);

  if (!listing) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      onCopied();
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.getElementById('proposal-message-box') as HTMLTextAreaElement | null;
      if (textarea) {
        textarea.select();
        document.execCommand('copy');
        setCopied(true);
        onCopied();
        window.setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  const maskedPhone = maskPhoneNumber(listing.phone);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <h2 id="detail-modal-title" className="text-lg font-bold text-[#172554]">
            शिक्षक र सरुवा विवरण
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="बन्द गर्नुहोस्"
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 grid place-items-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <h3 className="text-xl font-bold text-slate-900">{listing.name}</h3>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>प्रकाशित: {listing.createdAt}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1e3a8a]">{listing.level}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#c8102e]">{listing.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{listing.appointmentType}</span>
              {listing.grade && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-800">
                    {listing.grade === 'लागू नहुने / अन्य' ? listing.grade : `${listing.grade} श्रेणी`}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{listing.transferType}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm">
            <div>
              <div className="text-xs font-semibold text-slate-500">नियुक्ति मिति</div>
              <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                {listing.appointmentDate || 'उल्लेख छैन'}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">श्रेणी (Grade)</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {listing.grade || 'उल्लेख छैन'}
              </div>
            </div>
          </div>

          <div className="border-t border-b border-slate-200 py-4 space-y-3.5">
            <div>
              <div className="text-xs font-semibold text-slate-500">
                हाल कार्यरत स्थान र विद्यालय
              </div>
              <div className="text-base font-bold text-[#172554] mt-0.5">
                {listing.currentPalika}
                {listing.currentWard ? `, ${formatWardLabel(listing.currentWard)}` : ''},{' '}
                {listing.currentDistrict} ({listing.currentProvince})
              </div>
              <div className="text-sm text-slate-700 mt-0.5">{listing.school}</div>
            </div>

            <div className="pt-3 border-t border-dashed border-slate-200">
              <div className="text-xs font-semibold text-slate-500 mb-1.5">
                सरुवा हुन चाहेको पालिका प्राथमिकता (क्रम १, २, ३)
              </div>
              <ul className="space-y-1.5">
                {listing.desiredLocations.map((loc, i) => (
                  <li
                    key={`${loc.district}-${loc.palika}-${loc.ward ?? ''}-${i}`}
                    className="text-sm text-slate-800"
                  >
                    <span className="font-bold text-[#c8102e] mr-1.5 tabular-nums">
                      प्राथमिकता {toNepaliDigits(i + 1)}:
                    </span>
                    <strong className="font-semibold text-slate-900">
                      {loc.palika}
                      {loc.ward ? `, ${formatWardLabel(loc.ward)}` : ''}
                    </strong>
                    , {loc.district} ({loc.province})
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {listing.remarks && (
            <div>
              <div className="text-xs font-semibold text-slate-500 mb-1">
                शिक्षकको कैफियत
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{listing.remarks}</p>
            </div>
          )}

          {mutualPartners.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 mb-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  १००% पारस्परिक म्याच फेला परेका शिक्षक ({toNepaliDigits(mutualPartners.length)})
                </span>
              </div>
              <ul className="space-y-1.5 text-sm text-emerald-900">
                {mutualPartners.map((p) => (
                  <li key={p.id}>
                    <strong>{p.name}</strong> — {p.currentPalika}, {p.currentDistrict}{' '}
                    <span className="text-emerald-800 text-xs font-semibold tabular-nums">
                      ({listing.isMine ? p.phone : maskPhoneNumber(p.phone)})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Privacy-Controlled Contact Section */}
          {listing.isMine ? (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#172554]">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>तपाईंको सम्पर्क विवरण (सुरक्षित)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-slate-500">मोबाइल / WhatsApp नं.</div>
                  <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 mt-0.5 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
                    {listing.phone}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">इमेल ठेगाना</div>
                  <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 mt-0.5 break-all">
                    <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    {listing.email || 'उपलब्ध छैन'}
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
                गोपनीयता सुरक्षा: अन्य शिक्षकहरूलाई तपाईंको फोन नम्बर सिधै देखिँदैन ({maskedPhone})।
                पारस्परिक म्याच भएपछि मात्र उनीहरूले सम्पर्क अनुरोध वा WhatsApp/Viber बाट कुराकानी गर्न सक्छन्।
              </p>
              {onToggleHidden && (
                <div className="pt-2 border-t border-slate-200">
                  <MatchedToggleSwitch
                    id={`modal-hide-toggle-${listing.id}`}
                    checked={Boolean(listing.isHidden)}
                    onChange={() => onToggleHidden(listing.id)}
                  />
                </div>
              )}
            </div>
          ) : isContactUnlocked ? (
            <div
              className={`${
                matchScore === 50
                  ? 'bg-amber-50/60 border-amber-200'
                  : matchScore === 80
                  ? 'bg-sky-50/60 border-sky-200'
                  : 'bg-emerald-50/50 border-emerald-200'
              } border rounded-lg p-4 space-y-4`}
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div
                  className={`flex items-center gap-2 text-sm font-bold ${
                    matchScore === 50
                      ? 'text-amber-900'
                      : matchScore === 80
                      ? 'text-sky-900'
                      : 'text-emerald-900'
                  }`}
                >
                  <ShieldCheck
                    className={`w-4 h-4 shrink-0 ${
                      matchScore === 50
                        ? 'text-amber-700'
                        : matchScore === 80
                        ? 'text-sky-700'
                        : 'text-emerald-700'
                    }`}
                  />
                  <span>
                    {matchScore === 100
                      ? '१००% पारस्परिक म्याच — पूर्ण सम्पर्क विवरण अनलक'
                      : matchScore === 80
                      ? '८०% नजिकको जिल्लान्तर म्याच — पूर्ण सम्पर्क विवरण अनलक'
                      : matchScore === 50
                      ? '५०% जिल्ला स्तरको म्याच — पूर्ण सम्पर्क विवरण अनलक'
                      : 'म्याच अनलक — पूर्ण सम्पर्क विवरण'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white border border-emerald-200/80 rounded-lg px-4 py-3 text-sm">
                <div>
                  <div className="text-xs text-slate-500">मोबाइल / WhatsApp नं.</div>
                  <a
                    href={`tel:${listing.phone.replace(/[^\d+]/g, '')}`}
                    className="inline-flex items-center gap-1.5 font-bold text-[#172554] hover:text-[#1e3a8a] mt-0.5 tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-700" />
                    {listing.phone}
                  </a>
                </div>
                <div>
                  <div className="text-xs text-slate-500">इमेल ठेगाना</div>
                  <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 mt-0.5 break-all">
                    <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    {listing.email || 'उल्लेख छैन'}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {matchScore === 50 ? (
                  <>
                    यो <strong>५०% जिल्ला स्तरको म्याच</strong>
                    {matchReason ? ` (${matchReason})` : ''} भएको हुँदा यो शिक्षकसँग सिधै एपभित्र{' '}
                    <strong>च्याट, अडियो कल, भिडियो कल</strong> र अनुसूची–१७ / सहमति पत्र सुविधा खुला गरिएको छ।
                  </>
                ) : (
                  <>
                    तपाईंको प्रोफाइलसँग <strong>{toNepaliDigits(matchScore || 100)}% म्याच</strong>
                    {matchReason ? ` (${matchReason})` : ''} भएको हुँदा यो शिक्षकसँग सिधै एपभित्र{' '}
                    <strong>च्याट, अडियो कल, भिडियो कल</strong> वा अनुसूची–१७ / सहमति पत्र सुविधा खुला गरिएको छ।
                  </>
                )}
              </p>

              {listing.ownerId && (onStartChat || onStartCall) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {onStartChat && (
                    <button
                      type="button"
                      onClick={() => onStartChat(listing)}
                      className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      च्याट गर्नुहोस्
                    </button>
                  )}
                  {onStartCall && (
                    <>
                      <button
                        type="button"
                        onClick={() => onStartCall(listing, 'audio')}
                        className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        अडियो कल
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartCall(listing, 'video')}
                        className="inline-flex items-center gap-1.5 bg-sky-700 hover:bg-sky-600 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" />
                        भिडियो कल
                      </button>
                    </>
                  )}
                  {onOpenTracker && (
                    <button
                      type="button"
                      onClick={() => onOpenTracker(listing)}
                      className="inline-flex items-center gap-1.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      प्रक्रिया ट्र्याकर
                    </button>
                  )}
                  {onReportBlock && (
                    <button
                      type="button"
                      onClick={() => onReportBlock(listing)}
                      className="inline-flex items-center gap-1.5 bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      रिपोर्ट / ब्लक
                    </button>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-emerald-200/70">
                <label
                  htmlFor="proposal-message-box"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  अनुरोध सन्देश (SMS / WhatsApp मा पठाइने नमुना)
                </label>
                <textarea
                  id="proposal-message-box"
                  rows={3}
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
                />

                {contactRequest ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 bg-emerald-100/80 border border-emerald-300 rounded-lg px-3.5 py-2.5 text-xs text-emerald-950">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      सम्पर्क अनुरोध पठाइसकियो ({contactRequest.requestedAt}) — स्वीकृति प्रतीक्षारत
                    </span>
                    <button
                      type="button"
                      onClick={() => onCancelContactRequest(listing.id)}
                      className="text-red-700 hover:underline font-semibold cursor-pointer"
                    >
                      रद्द गर्नुहोस्
                    </button>
                  </div>
                ) : (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => onSendContactRequest(listing.id, messageText)}
                      className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      सम्पर्क अनुरोध पठाउनुहोस् (Request Contact)
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 mt-2.5">
                  <a
                    href={buildWhatsAppUrl(listing.phone, messageText)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp मा कुरा गर्नुहोस्
                  </a>
                  <a
                    href={buildViberUrl(listing.phone)}
                    className="inline-flex items-center gap-1.5 bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Viber मा कुरा गर्नुहोस्
                  </a>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'कपी भयो!' : 'सन्देश कपी'}
                  </button>
                </div>
              </div>
            </div>
          ) : matchScore === 50 ? (
            <div className="bg-amber-50/70 border border-amber-300 rounded-lg p-4 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
                <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                <span>५०% जिल्ला स्तरको म्याच — कुराकानी अनुरोध पठाउनुहोस्</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-white/80 border border-amber-200 rounded-lg px-4 py-3">
                <div>
                  <div className="text-xs text-slate-500">मोबाइल / WhatsApp नं.</div>
                  <div className="font-semibold text-slate-700 mt-0.5 tabular-nums">
                    {maskedPhone}{' '}
                    <span className="text-xs font-normal text-slate-500">(स्वीकार भएपछि खुल्छ)</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">इमेल ठेगाना</div>
                  <div className="text-slate-600 mt-0.5">स्वीकार भएपछि मात्र उपलब्ध</div>
                </div>
              </div>
              <p className="text-xs text-amber-950 leading-relaxed">
                दुवैको चाहेको <strong>जिल्ला</strong> मिल्छ तर पालिका फरक छ। सुरक्षाको लागि सीधा अडियो/भिडियो कल बन्द राखिएको छ —
                पहिले <strong>कुराकानी अनुरोध (Request)</strong> पठाउनुहोस्। अर्को शिक्षकले स्वीकार गरेपछि च्याट र कल स्वतः खुल्नेछ।
              </p>

              {incomingRequestStatus === 'pending' && onOpenIncomingRequests ? (
                <button
                  type="button"
                  onClick={onOpenIncomingRequests}
                  className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  आएको अनुरोध हेर्नुहोस् र स्वीकार गर्नुहोस्
                </button>
              ) : (
                <div>
                  <label
                    htmlFor="proposal-message-box-50"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    अनुरोध सन्देश
                  </label>
                  <textarea
                    id="proposal-message-box-50"
                    rows={3}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    className="w-full rounded-lg border border-amber-300 bg-white p-3 text-sm text-slate-900 focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
                  />
                  {contactRequest ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 bg-amber-100/90 border border-amber-300 rounded-lg px-3.5 py-2.5 text-xs text-amber-950">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0" />
                        कुराकानी अनुरोध पठाइसकियो ({contactRequest.requestedAt}) —{' '}
                        {contactRequest.status === 'declined' ? 'अस्वीकृत' : 'स्वीकृति प्रतीक्षारत'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onCancelContactRequest(listing.id)}
                        className="text-red-700 hover:underline font-semibold cursor-pointer"
                      >
                        रद्द गर्नुहोस्
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => onSendContactRequest(listing.id, messageText)}
                        className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        कुराकानी अनुरोध पठाउनुहोस् (Request Chat/Call)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#172554]">
                <Lock className="w-4 h-4 text-[#c8102e] shrink-0" />
                <span>सम्पर्क विवरण गोप्य राखिएको छ</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-slate-500">मोबाइल / WhatsApp नं.</div>
                  <div className="font-semibold text-slate-700 mt-0.5 tabular-nums">
                    {maskedPhone}{' '}
                    <span className="text-xs font-normal text-slate-500">(गोपनीय)</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">इमेल ठेगाना</div>
                  <div className="text-slate-600 mt-0.5">म्याच भएपछि मात्र उपलब्ध</div>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-200">
                शिक्षकहरूको गोपनीयता सुरक्षाका लागि फोन नम्बर सिधै पब्लिक देखाइँदैन।
                पहिले <strong>पारस्परिक म्याच खोज</strong> बाट म्याच जाँच गर्नुहोस् वा आफ्नो सरुवा आवेदन दर्ता गर्नुहोस् —
                म्याच भएपछि मात्र <strong>सम्पर्क अनुरोध</strong> वा <strong>WhatsApp / Viber</strong> बटन खुल्नेछ।
              </p>
              <button
                type="button"
                onClick={onJumpToMatcher}
                className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
              >
                पारस्परिक म्याच जाँच गर्नुहोस्
              </button>
            </div>
          )}
        </div>

        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onOpenDocuments(listing, mutualPartners[0] ?? null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#c8102e] hover:bg-[#a50d26] rounded-lg transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            अनुसूची–१७ / सहमति पत्र PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            बन्द गर्नुहोस्
          </button>
        </div>
      </div>
    </div>
  );
}

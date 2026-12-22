import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  EyeOff,
  FileText,
  Flag,
  Info,
  Lock,
  MessageCircle,
  Pencil,
  Phone,
  Send,
  Trash2,
  Video,
} from 'lucide-react';
import { formatWardLabel, toNepaliDigits } from '../data/nepalAdminData';
import type { MatchScore, TransferListing } from '../types';
import { buildWhatsAppUrl } from '../utils/privacy';
import { MatchedToggleSwitch } from './MatchedToggleSwitch';

interface ListingCardProps {
  listing: TransferListing;
  isSaved: boolean;
  mutualPartnerCount: number;
  matchKind: 'exact' | 'partial' | 'none';
  matchScore?: MatchScore;
  matchReason?: string;
  partialReason?: string;
  hasRequestedContact?: boolean;
  contactRequestStatus?: 'pending' | 'accepted' | 'declined' | null;
  incomingRequestStatus?: 'pending' | 'accepted' | 'declined' | null;
  showFullContact?: boolean;
  onViewDetails: (listing: TransferListing) => void;
  onToggleSave: (id: string) => void;
  onToggleHidden?: (id: string) => void;
  onEdit?: (listing: TransferListing) => void;
  onOpenDocuments?: (listing: TransferListing) => void;
  onStartChat?: (listing: TransferListing) => void;
  onStartCall?: (listing: TransferListing, callType: 'audio' | 'video') => void;
  onSendRequest?: (listing: TransferListing) => void;
  onOpenIncomingRequests?: () => void;
  onOpenTracker?: (listing: TransferListing) => void;
  onReportBlock?: (listing: TransferListing) => void;
  onRequestDelete: (listing: TransferListing) => void;
}

export function ListingCard({
  listing,
  isSaved,
  mutualPartnerCount,
  matchKind,
  matchScore,
  matchReason,
  partialReason,
  hasRequestedContact = false,
  contactRequestStatus = null,
  incomingRequestStatus = null,
  showFullContact = false,
  onViewDetails,
  onToggleSave,
  onToggleHidden,
  onEdit,
  onOpenDocuments,
  onStartChat,
  onStartCall,
  onSendRequest,
  onOpenIncomingRequests,
  onOpenTracker,
  onReportBlock,
  onRequestDelete,
}: ListingCardProps) {
  const effectiveScore: MatchScore =
    matchScore ?? (matchKind === 'exact' ? 100 : 0);

  const borderClass = listing.isHidden
    ? 'border-slate-300 bg-slate-50/90 opacity-90'
    : effectiveScore === 100
    ? 'border-emerald-500 bg-emerald-50/25'
    : effectiveScore === 80
    ? 'border-sky-500 bg-sky-50/25'
    : effectiveScore === 50 || matchKind === 'partial'
    ? 'border-amber-400 bg-amber-50/25'
    : 'border-slate-200 bg-white';

  return (
    <article
      className={`rounded-xl border ${borderClass} p-5 flex flex-col gap-3.5 transition-shadow hover:shadow-sm`}
    >
      {/* Explicit text + icon state ribbon */}
      {listing.isHidden ? (
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-200/90 border border-slate-300 rounded-md px-2.5 py-1.5 self-start">
          <EyeOff className="w-3.5 h-3.5 shrink-0" />
          <span>सरुवा मिल्यो · सार्वजनिक लिस्टबाट लुकाइएको</span>
        </div>
      ) : effectiveScore === 100 ? (
        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-200 rounded-md px-2.5 py-1.5 self-start">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>१००% पारस्परिक म्याच (पूर्ण पालिका मिलान)</span>
        </div>
      ) : effectiveScore === 80 ? (
        <div className="flex items-start gap-1.5 text-xs font-bold text-sky-900 bg-sky-100/90 border border-sky-200 rounded-md px-2.5 py-1.5 self-start">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-700" />
          <span>
            ८०% म्याच (नजिकको जिल्लान्तर){matchReason ? ` · ${matchReason}` : ''}
          </span>
        </div>
      ) : effectiveScore === 50 ? (
        <div className="flex items-start gap-1.5 text-xs font-bold text-amber-900 bg-amber-100/90 border border-amber-300 rounded-md px-2.5 py-1.5 self-start">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
          <span>
            ५०% म्याच (जिल्ला स्तरको){matchReason ? ` · ${matchReason}` : ''}
          </span>
        </div>
      ) : null}

      {matchKind === 'partial' && effectiveScore === 0 && partialReason && (
        <div className="flex items-start gap-1.5 text-xs font-semibold text-amber-900 bg-amber-100/80 border border-amber-200 rounded-md px-2.5 py-1.5 self-start">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>आंशिक म्याच · {partialReason}</span>
        </div>
      )}

      {/* Teacher Name + Save Action */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-900 leading-snug">
            {listing.name}
            {listing.isMine && (
              <span className="ml-2 text-xs font-semibold text-[#c8102e]">
                (तपाईंको पोस्ट)
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {listing.school} · {listing.createdAt}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(listing.id)}
          aria-pressed={isSaved}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isSaved
              ? 'bg-amber-50 border-amber-300 text-amber-800'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
          <span>{isSaved ? 'सुरक्षित' : 'सेभ'}</span>
        </button>
      </div>

      {/* Unboxed typographic metadata (zero-pill rule) */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-700">
        <span className="text-[#1e3a8a] font-semibold">{listing.level}</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span className="text-[#c8102e] font-semibold">{listing.subject}</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>{listing.appointmentType}</span>
        {listing.grade && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-slate-800">
              {listing.grade === 'लागू नहुने / अन्य' ? listing.grade : `${listing.grade} श्रेणी`}
            </span>
          </>
        )}
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span className="text-slate-500">{listing.transferType}</span>
        {listing.appointmentDate && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-slate-600 tabular-nums">
              नियुक्ति: {listing.appointmentDate}
            </span>
          </>
        )}
      </div>

      {/* Hairline-divided Current -> Desired route summary */}
      <div className="border-t border-b border-slate-100 py-3 space-y-2.5">
        <div>
          <div className="text-[11px] font-semibold text-slate-500">
            हाल कार्यरत स्थान
          </div>
          <div className="text-sm font-bold text-[#172554]">
            {listing.currentPalika}
            {listing.currentWard ? `, ${formatWardLabel(listing.currentWard)}` : ''}
          </div>
          <div className="text-xs text-slate-500">
            {listing.currentDistrict}, {listing.currentProvince}
          </div>
        </div>

        <div className="pt-2 border-t border-dashed border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 mb-1 flex items-center gap-1">
            <ArrowRight className="w-3 h-3 text-[#c8102e]" />
            <span>सरुवा हुन चाहेको पालिका प्राथमिकता</span>
          </div>
          <ul className="space-y-1">
            {listing.desiredLocations.map((loc, idx) => (
              <li
                key={`${loc.district}-${loc.palika}-${loc.ward ?? ''}-${idx}`}
                className="text-xs text-slate-800 flex items-baseline gap-1.5"
              >
                <span className="font-bold text-[#c8102e] tabular-nums shrink-0">
                  {toNepaliDigits(idx + 1)}.
                </span>
                <span>
                  <strong className="font-semibold text-slate-900">
                    {loc.palika}
                    {loc.ward ? `, ${formatWardLabel(loc.ward)}` : ''}
                  </strong>
                  <span className="text-slate-500">
                    , {loc.district} ({loc.province.replace(' प्रदेश', '')})
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {listing.remarks && (
        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
          {listing.remarks}
        </p>
      )}

      {listing.isMine && onToggleHidden && (
        <div className="pt-1">
          <MatchedToggleSwitch
            id={`card-hide-toggle-${listing.id}`}
            checked={Boolean(listing.isHidden)}
            onChange={() => onToggleHidden(listing.id)}
          />
        </div>
      )}

      {/* Full contact & document strip unlocked on 100%, 80%, and 50% match */}
      {showFullContact && !listing.isMine && (
        <div
          className={`${
            effectiveScore === 50
              ? 'bg-amber-50/80 border-amber-200'
              : effectiveScore === 80
              ? 'bg-sky-50/80 border-sky-200'
              : 'bg-emerald-50/80 border-emerald-200'
          } border rounded-lg p-3 space-y-2.5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-[11px] font-bold ${
                effectiveScore === 50
                  ? 'text-amber-900'
                  : effectiveScore === 80
                  ? 'text-sky-900'
                  : 'text-emerald-900'
              }`}
            >
              {effectiveScore === 100
                ? 'सम्पर्क नम्बर (१००% म्याच अनलक)'
                : effectiveScore === 80
                ? 'सम्पर्क नम्बर (८०% म्याच अनलक)'
                : effectiveScore === 50
                ? 'सम्पर्क नम्बर (५०% म्याच अनलक)'
                : 'सम्पर्क नम्बर (म्याच अनलक)'}
            </span>
            <a
              href={`tel:${listing.phone.replace(/[^\d+]/g, '')}`}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#172554] hover:text-[#1e3a8a] tabular-nums"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              {listing.phone}
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {listing.ownerId && onStartChat && (
              <button
                type="button"
                onClick={() => onStartChat(listing)}
                className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                च्याट
              </button>
            )}
            {listing.ownerId && onStartCall && (
              <>
                <button
                  type="button"
                  onClick={() => onStartCall(listing, 'audio')}
                  className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  अडियो कल
                </button>
                <button
                  type="button"
                  onClick={() => onStartCall(listing, 'video')}
                  className="inline-flex items-center gap-1.5 bg-sky-700 hover:bg-sky-600 text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5" />
                  भिडियो कल
                </button>
              </>
            )}
            <a
              href={buildWhatsAppUrl(
                listing.phone,
                `नमस्कार ${listing.name} ज्यू, शिक्षक पारस्परिक सरुवा सहजीकरणमा हामीबीच ${toNepaliDigits(
                  effectiveScore || 100
                )}% पारस्परिक म्याच भेटिएको छ। सरुवा प्रक्रियाका लागि कुराकानी गर्न चाहन्छु।`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            {onOpenDocuments && (
              <button
                type="button"
                onClick={() => onOpenDocuments(listing)}
                className="inline-flex items-center gap-1.5 bg-[#c8102e] hover:bg-[#a50d26] text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                अनुसूची–१७ / सहमति पत्र
              </button>
            )}
            {listing.ownerId && onOpenTracker && (
              <button
                type="button"
                onClick={() => onOpenTracker(listing)}
                className="inline-flex items-center gap-1.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                प्रक्रिया ट्र्याकर
              </button>
            )}
            {listing.ownerId && onReportBlock && (
              <button
                type="button"
                onClick={() => onReportBlock(listing)}
                title="रिपोर्ट / ब्लक"
                className="inline-flex items-center gap-1 bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-semibold px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                रिपोर्ट/ब्लक
              </button>
            )}
          </div>
        </div>
      )}

      {/* Fallback request gate only if a 50% match is not yet unlocked */}
      {!showFullContact && !listing.isMine && effectiveScore === 50 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-lg p-3 space-y-2">
          <div className="flex items-start gap-1.5 text-xs text-amber-950 leading-relaxed">
            <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
            <span>
              <strong>५०% जिल्ला स्तरको म्याच:</strong> च्याट र अडियो/भिडियो कल खोल्न{' '}
              <strong>कुराकानी अनुरोध (Request)</strong> पठाउनुहोस्।
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {incomingRequestStatus === 'pending' && onOpenIncomingRequests ? (
              <button
                type="button"
                onClick={onOpenIncomingRequests}
                className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                उहाँको अनुरोध स्वीकार गर्नुहोस्
              </button>
            ) : contactRequestStatus === 'pending' || hasRequestedContact ? (
              <span className="inline-flex items-center gap-1.5 bg-white border border-amber-300 text-amber-900 text-xs font-semibold px-3 py-1.5 rounded-md">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-700" />
                अनुरोध पठाइयो · स्वीकृति प्रतीक्षारत
              </span>
            ) : contactRequestStatus === 'declined' ? (
              <span className="inline-flex items-center gap-1.5 bg-white border border-red-200 text-red-700 text-xs font-semibold px-3 py-1.5 rounded-md">
                अनुरोध अस्वीकार गरिएको
              </span>
            ) : onSendRequest && listing.ownerId ? (
              <button
                type="button"
                onClick={() => onSendRequest(listing)}
                className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                कुराकानी अनुरोध पठाउनुहोस्
              </button>
            ) : null}
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="mt-auto pt-1 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onViewDetails(listing)}
          className="inline-flex items-center justify-center bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showFullContact ? 'पूर्ण विवरण हेर्नुहोस्' : 'विवरण हेर्नुहोस्'}
        </button>

        {listing.isMine ? (
          <div className="flex flex-wrap items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(listing)}
                className="inline-flex items-center gap-1 bg-white hover:bg-blue-50 text-[#1e3a8a] border border-blue-200 text-xs font-semibold px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                विवरण सच्याउनुहोस्
              </button>
            )}
            <button
              type="button"
              onClick={() => onRequestDelete(listing)}
              className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              आवेदन हटाउनुहोस्
            </button>
          </div>
        ) : hasRequestedContact || contactRequestStatus === 'pending' ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            अनुरोध पठाइयो
          </span>
        ) : mutualPartnerCount > 0 ? (
          <span className="text-xs text-emerald-800 font-semibold tabular-nums whitespace-nowrap">
            मिल्ने जोडी: {toNepaliDigits(mutualPartnerCount)}
          </span>
        ) : (
          <span className="text-xs text-slate-500 whitespace-nowrap">
            म्याच प्रतीक्षारत
          </span>
        )}
      </div>
    </article>
  );
}

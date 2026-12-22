import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Lock,
  MessageCircle,
  Phone,
  Repeat,
  RotateCw,
  Send,
  Video,
} from 'lucide-react';
import { formatWardLabel, isPrimaryLevel, toNepaliDigits } from '../data/nepalAdminData';
import type { TransferListing } from '../types';
import { buildWhatsAppUrl, maskPhoneNumber } from '../utils/privacy';

interface CyclicLoopCardProps {
  wayCount: 3 | 4;
  applicant: TransferListing;
  members: TransferListing[];
  level: string;
  subject: string;
  grade?: string;
  score: 100 | 80 | 50;
  reason: string;
  isIntraDistrict: boolean;
  unlockedMemberIds?: Set<string>;
  contactRequestStatusById?: (id: string) => 'pending' | 'accepted' | 'declined' | null;
  incomingRequestStatusByUid?: (uid?: string) => 'pending' | 'accepted' | 'declined' | null;
  onStartChat?: (listing: TransferListing) => void;
  onStartCall?: (listing: TransferListing, callType: 'audio' | 'video') => void;
  onSendRequest?: (listing: TransferListing) => void;
  onOpenIncomingRequests?: () => void;
  onViewDetails: (listing: TransferListing) => void;
  onCopied: () => void;
}

function shortPalika(palika: string): string {
  return palika.replace(/ (महानगरपालिका|उपमहानगरपालिका|नगरपालिका|गाउँपालिका)$/, '');
}

export function CyclicLoopCard({
  wayCount,
  applicant,
  members,
  level,
  subject,
  grade,
  score,
  reason,
  isIntraDistrict,
  unlockedMemberIds,
  contactRequestStatusById,
  incomingRequestStatusByUid,
  onStartChat,
  onStartCall,
  onSendRequest,
  onOpenIncomingRequests,
  onViewDetails,
  onCopied,
}: CyclicLoopCardProps) {
  const [copied, setCopied] = useState(false);

  const isFourWay = wayCount === 4;
  const labels = ['B', 'C', 'D'] as const;

  const transferScopeLabel = isIntraDistrict ? 'अन्तर-पालिका' : 'अन्तर-जिल्ला';
  const badgeText = `${wayCount}-जना चक्रीय म्याच · ${toNepaliDigits(score)}% (${transferScopeLabel})`;

  const flowLabel = [
    `[तपाईं: ${shortPalika(applicant.currentPalika)}]`,
    ...members.map((m, idx) => `[शिक्षक ${labels[idx]}: ${shortPalika(m.currentPalika)}]`),
    `[${shortPalika(applicant.currentPalika)}]`,
  ].join(' ➔ ');

  const isMemberUnlocked = (member: TransferListing) =>
    score >= 80 || Boolean(unlockedMemberIds?.has(member.id));

  const groupMessage = [
    `नमस्कार साथीहरू! शिक्षक पारस्परिक सरुवा सहजीकरणमा हामी ${wayCount} जनाबीच ${toNepaliDigits(score)}% चक्रीय म्याच (${transferScopeLabel}) फेला परेको छ:`,
    `• तपाईं (A): ${applicant.name} (${applicant.school}, ${applicant.currentPalika}) → ${members[0].currentPalika} (${applicant.phone})`,
    ...members.map((m, idx) => {
      const nextPalika = idx + 1 < members.length ? members[idx + 1].currentPalika : applicant.currentPalika;
      const shownPhone = isMemberUnlocked(m) ? m.phone : maskPhoneNumber(m.phone);
      return `• शिक्षक ${labels[idx]}: ${m.name} (${m.school}, ${m.currentPalika}) → ${nextPalika} (${shownPhone})`;
    }),
    `तह/श्रेणी/विषय: ${level}${grade ? ` · ${grade}` : ''}${isPrimaryLevel(level) ? '' : ` · ${subject}`}`,
    `सबैजना मिलेर आपसी सहमतिमा सरुवा प्रक्रिया अगाडि बढाऔँ।`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(groupMessage);
      setCopied(true);
      onCopied();
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopied();
    }
  };

  const accent = isFourWay
    ? {
        cardBorder: 'border-indigo-400',
        badge: 'bg-indigo-50 border-indigo-200 text-indigo-900',
        badgeIcon: 'text-indigo-700',
        copyBtn: 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-900',
        arrow: 'text-indigo-600',
        nodeBadge: 'bg-indigo-700',
        youCard: 'bg-indigo-50/60 border-indigo-200',
        returnNote: 'bg-indigo-50/70 text-indigo-950 border-indigo-200/70',
      }
    : {
        cardBorder: 'border-teal-500/80',
        badge: 'bg-teal-50 border-teal-200 text-teal-900',
        badgeIcon: 'text-teal-700',
        copyBtn: 'bg-teal-50 hover:bg-teal-100 border-teal-200 text-teal-900',
        arrow: 'text-teal-600',
        nodeBadge: 'bg-teal-700',
        youCard: 'bg-teal-50/60 border-teal-200',
        returnNote: 'bg-teal-50/70 text-teal-950 border-teal-200/70',
      };

  return (
    <article
      className={`bg-white border ${accent.cardBorder} rounded-xl p-5 space-y-4 shadow-xs`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="space-y-1.5 min-w-0">
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-bold border rounded-md px-2.5 py-1 ${accent.badge}`}
          >
            <Repeat className={`w-3.5 h-3.5 shrink-0 ${accent.badgeIcon}`} />
            <span>{badgeText}</span>
          </div>
          <p className="text-sm font-bold text-[#172554] leading-snug break-words">
            {flowLabel}
          </p>
          <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className="font-semibold text-[#1e3a8a]">{level}</span>
            {grade && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-semibold text-slate-800">{grade}</span>
              </>
            )}
            {!isPrimaryLevel(level) && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-semibold text-[#c8102e]">{subject}</span>
              </>
            )}
            {reason && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className={score === 50 ? 'text-amber-800 font-semibold' : score === 80 ? 'text-sky-800 font-semibold' : 'text-emerald-800 font-semibold'}>
                  {reason}
                </span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold border px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${accent.copyBtn}`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'सन्देश कपी भयो!' : 'समूह सन्देश कपी'}
        </button>
      </div>

      {/* Visual Flow Diagram: [तपाईं] -> [B] -> [C] (-> [D]) -> [तपाईं] */}
      <div
        className={`grid grid-cols-1 gap-3 items-stretch ${
          isFourWay
            ? 'xl:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]'
            : 'lg:grid-cols-[1fr_auto_1fr_auto_1fr]'
        }`}
      >
        {/* Applicant (You / A) */}
        <div className={`border rounded-lg p-3.5 flex flex-col gap-2 min-w-0 ${accent.youCard}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center justify-center px-2 h-6 rounded-full bg-[#172554] text-white text-[11px] font-bold shrink-0">
              तपाईं (A)
            </span>
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 truncate">{applicant.name}</h3>
            <p className="text-[11px] text-slate-600 truncate">{applicant.school}</p>
          </div>
          <div className="pt-2 border-t border-dashed border-slate-300/70 text-xs space-y-0.5">
            <p className="font-semibold text-[#172554]">
              {applicant.currentPalika}
              {applicant.currentWard ? `, ${formatWardLabel(applicant.currentWard)}` : ''}
            </p>
            <p className="text-[11px] text-slate-500">{applicant.currentDistrict}</p>
            <p className="text-[11px] font-semibold text-emerald-800 pt-0.5 flex items-center gap-1">
              <ArrowRight className="w-3 h-3 shrink-0" />
              <span className="truncate">जाने: {members[0].currentPalika}</span>
            </p>
          </div>
          <div className="mt-auto pt-1 text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1 tabular-nums">
            <Phone className="w-3 h-3 shrink-0" />
            <span>{applicant.phone}</span>
          </div>
        </div>

        {/* Matched Loop Members (B, C, [D]) */}
        {members.map((member, idx) => {
          const nextPalika =
            idx + 1 < members.length
              ? members[idx + 1].currentPalika
              : applicant.currentPalika;
          const waMessage = `नमस्कार ${member.name} ज्यू, शिक्षक पारस्परिक सरुवा सहजीकरणमा हामी ${wayCount} जनाबीच चक्रीय म्याच (${shortPalika(applicant.currentPalika)} → ${members.map((m) => shortPalika(m.currentPalika)).join(' → ')} → ${shortPalika(applicant.currentPalika)}) भेटिएको छ। सल्लाह गर्न चाहन्छु।`;

          return (
            <div key={member.id} className="contents">
              <div
                aria-hidden="true"
                className={`flex items-center justify-center ${
                  isFourWay ? 'xl:flex-col' : 'lg:flex-col'
                } ${accent.arrow}`}
              >
                <ArrowRight
                  className={`w-5 h-5 rotate-90 ${isFourWay ? 'xl:rotate-0' : 'lg:rotate-0'}`}
                  strokeWidth={2.5}
                />
              </div>

              <div className="border border-slate-200 bg-slate-50/80 rounded-lg p-3.5 flex flex-col gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center justify-center px-2 h-6 rounded-full text-white text-[11px] font-bold shrink-0 ${accent.nodeBadge}`}
                  >
                    शिक्षक {labels[idx]}
                  </span>
                </div>

                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">{member.name}</h3>
                  <p className="text-[11px] text-slate-500 truncate">{member.school}</p>
                </div>

                <div className="pt-2 border-t border-dashed border-slate-200 text-xs space-y-0.5">
                  <p className="font-semibold text-[#172554]">
                    {member.currentPalika}
                    {member.currentWard ? `, ${formatWardLabel(member.currentWard)}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500">{member.currentDistrict}</p>
                  <p className="text-[11px] font-semibold text-emerald-800 pt-0.5 flex items-center gap-1">
                    <ArrowRight className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      जाने: {nextPalika}
                      {idx === members.length - 1 ? ' (तपाईंको ठाउँ)' : ''}
                    </span>
                  </p>
                </div>

                {/* Contact / Chat / Call: auto-unlocked on 80%/100%, Request-gated on 50% */}
                <div className="mt-auto pt-2 border-t border-slate-200/80 space-y-1.5">
                  {isMemberUnlocked(member) ? (
                    <>
                      <a
                        href={`tel:${member.phone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172554] hover:text-[#1e3a8a] tabular-nums"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        {member.phone}
                      </a>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {member.ownerId && onStartChat && (
                          <button
                            type="button"
                            onClick={() => onStartChat(member)}
                            className="inline-flex items-center gap-1 bg-[#1e3a8a] hover:bg-[#172554] text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <MessageCircle className="w-3 h-3" />
                            च्याट
                          </button>
                        )}
                        {member.ownerId && onStartCall && (
                          <>
                            <button
                              type="button"
                              onClick={() => onStartCall(member, 'audio')}
                              className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Phone className="w-3 h-3" />
                              अडियो
                            </button>
                            <button
                              type="button"
                              onClick={() => onStartCall(member, 'video')}
                              className="inline-flex items-center gap-1 bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Video className="w-3 h-3" />
                              भिडियो
                            </button>
                          </>
                        )}
                        <a
                          href={buildWhatsAppUrl(member.phone, waMessage)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 bg-[#15803d] hover:bg-[#166534] text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => onViewDetails(member)}
                          className="inline-flex items-center bg-white hover:bg-blue-50 text-[#1e3a8a] border border-slate-300 text-[11px] font-semibold px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                        >
                          विवरण
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 tabular-nums">
                        <Lock className="w-3 h-3 text-amber-700 shrink-0" />
                        <span>{maskPhoneNumber(member.phone)} (५०% · अनुरोध आवश्यक)</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {incomingRequestStatusByUid?.(member.ownerId) === 'pending' &&
                        onOpenIncomingRequests ? (
                          <button
                            type="button"
                            onClick={onOpenIncomingRequests}
                            className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                          >
                            स्वीकार गर्नुहोस्
                          </button>
                        ) : contactRequestStatusById?.(member.id) === 'pending' ? (
                          <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold px-2.5 py-1.5 rounded-md whitespace-nowrap">
                            प्रतीक्षारत
                          </span>
                        ) : contactRequestStatusById?.(member.id) === 'declined' ? (
                          <span className="inline-flex items-center gap-1 bg-white border border-red-200 text-red-700 text-[11px] font-semibold px-2.5 py-1.5 rounded-md whitespace-nowrap">
                            अस्वीकृत
                          </span>
                        ) : member.ownerId && onSendRequest ? (
                          <button
                            type="button"
                            onClick={() => onSendRequest(member)}
                            className="inline-flex items-center gap-1 bg-[#1e3a8a] hover:bg-[#172554] text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            अनुरोध पठाउनुहोस्
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => onViewDetails(member)}
                          className="inline-flex items-center bg-white hover:bg-blue-50 text-[#1e3a8a] border border-slate-300 text-[11px] font-semibold px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                        >
                          विवरण
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Closing loop confirmation line */}
      <div
        className={`rounded-md border px-3 py-2 text-xs font-medium flex flex-wrap items-center gap-1.5 ${accent.returnNote}`}
      >
        <RotateCw className="w-3.5 h-3.5 shrink-0" />
        <span>
          चक्र पूरा हुन्छ: <strong>शिक्षक {labels[members.length - 1]}</strong> (
          {shortPalika(members[members.length - 1].currentPalika)}) सिधै तपाईंको{' '}
          <strong>{applicant.currentPalika}</strong> आउन चाहन्छन्।
        </span>
      </div>
    </article>
  );
}

import { useState } from 'react';
import { ArrowRight, Check, Copy, Repeat } from 'lucide-react';
import { formatWardLabel, isPrimaryLevel } from '../data/nepalAdminData';
import type { PersonalThreeWayChain, ThreeWayChain, TransferListing } from '../types';
import { maskPhoneNumber } from '../utils/privacy';

interface ThreeWayChainCardProps {
  chain: ThreeWayChain;
  onViewDetails: (listing: TransferListing) => void;
  onCopied: () => void;
}

export function ThreeWayChainCard({
  chain,
  onViewDetails,
  onCopied,
}: ThreeWayChainCardProps) {
  const [copied, setCopied] = useState(false);
  const [a, b, c] = chain.teachers;
  const labels = ['A', 'B', 'C'] as const;

  const routeSummary = `${a.currentPalika.replace(/ (महानगरपालिका|उपमहानगरपालिका|नगरपालिका|गाउँपालिका)$/, '')} → ${b.currentPalika.replace(/ (महानगरपालिका|उपमहानगरपालिका|नगरपालिका|गाउँपालिका)$/, '')} → ${c.currentPalika.replace(/ (महानगरपालिका|उपमहानगरपालिका|नगरपालिका|गाउँपालिका)$/, '')} → ${a.currentPalika.replace(/ (महानगरपालिका|उपमहानगरपालिका|नगरपालिका|गाउँपालिका)$/, '')}`;

  const copyGroupMessage = async () => {
    const msg = `नमस्कार ${a.name} ज्यू, ${b.name} ज्यू र ${c.name} ज्यू!\nशिक्षक पारस्परिक सरुवा सहजीकरणमा तपाईंहरू ३ जनाबीच त्रिपक्षीय सरुवा म्याच (3-Way Chain) फेला परेको छ:\n• ${a.name} (${a.currentPalika}) → ${b.currentPalika}\n• ${b.name} (${b.currentPalika}) → ${c.currentPalika}\n• ${c.name} (${c.currentPalika}) → ${a.currentPalika}\nतह/विषय: ${chain.level}${isPrimaryLevel(chain.level) ? '' : ` · ${chain.subject}`}\nआपसी सल्लाहमा सरुवा प्रक्रिया अगाडि बढाउन सकिन्छ।`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopied(true);
      onCopied();
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopied();
    }
  };

  return (
    <article className="bg-white border border-teal-500/80 rounded-xl p-5 space-y-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-900 bg-teal-50 border border-teal-200 rounded-md px-2.5 py-1">
            <Repeat className="w-3.5 h-3.5 shrink-0 text-teal-700" />
            <span>त्रिपक्षीय म्याच (3-Way Chain: A → B → C → A)</span>
          </div>
          <p className="text-sm font-bold text-[#172554] leading-snug">{routeSummary}</p>
          <p className="text-xs text-slate-600">
            <span className="font-semibold text-[#1e3a8a]">{chain.level}</span>
            {!isPrimaryLevel(chain.level) && (
              <>
                <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                <span className="font-semibold text-[#c8102e]">{chain.subject}</span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={copyGroupMessage}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'सन्देश कपी भयो!' : '३-पक्षीय सन्देश कपी'}
        </button>
      </div>

      {/* Visual Chain Diagram */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr_auto_1fr] gap-3 items-stretch">
        {chain.teachers.map((teacher, idx) => {
          const next = chain.teachers[(idx + 1) % 3];
          return (
            <div key={teacher.id} className="contents">
              <div className="border border-slate-200 bg-slate-50/70 rounded-lg p-3.5 flex flex-col gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#172554] text-white text-xs font-bold shrink-0">
                    {labels[idx]}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 tabular-nums truncate">
                    {maskPhoneNumber(teacher.phone)}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {teacher.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">{teacher.school}</p>
                </div>
                <div className="pt-2 border-t border-dashed border-slate-200 text-xs space-y-0.5">
                  <p className="font-semibold text-[#172554]">
                    {teacher.currentPalika}
                    {teacher.currentWard ? `, ${formatWardLabel(teacher.currentWard)}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500">{teacher.currentDistrict}</p>
                  <p className="text-[11px] font-semibold text-teal-800 pt-0.5 flex items-center gap-1">
                    <ArrowRight className="w-3 h-3 shrink-0" />
                    <span className="truncate">जाने: {next.currentPalika}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onViewDetails(teacher)}
                  className="mt-auto text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50 bg-white border border-slate-300 rounded-md py-1.5 px-2.5 transition-colors cursor-pointer"
                >
                  विवरण / सम्पर्क अनुरोध
                </button>
              </div>

              {idx < 2 && (
                <div
                  aria-hidden="true"
                  className="flex lg:flex-col items-center justify-center text-teal-700"
                >
                  <ArrowRight className="w-5 h-5 rotate-90 lg:rotate-0" strokeWidth={2.5} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-teal-900 bg-teal-50/70 rounded-md px-3 py-1.5 flex items-center gap-1.5">
        <Repeat className="w-3.5 h-3.5 shrink-0 text-teal-700" />
        <span>
          शृङ्खला पूरा: <strong>{c.name}</strong> ({c.currentPalika}) पुनः{' '}
          <strong>{a.currentPalika}</strong> ({a.name} को स्थान) मा आउनुहुन्छ।
        </span>
      </p>
    </article>
  );
}

interface PersonalThreeWayCardProps {
  chain: PersonalThreeWayChain;
  onViewDetails: (listing: TransferListing) => void;
}

export function PersonalThreeWayCard({
  chain,
  onViewDetails,
}: PersonalThreeWayCardProps) {
  return (
    <article className="bg-teal-50/40 border border-teal-500 rounded-xl p-5 space-y-4 shadow-xs">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-900 bg-teal-100 border border-teal-300 rounded-md px-2.5 py-1">
          <Repeat className="w-3.5 h-3.5 shrink-0" />
          <span>तपाईंको लागि त्रिपक्षीय म्याच भेटियो! (तपाईं → B → C → तपाईं)</span>
        </div>
        <p className="text-sm font-bold text-[#172554]">
          {chain.userPalika} → {chain.targetPalika} → {chain.c.currentPalika} → {chain.userPalika}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr_auto_1fr] gap-3 items-stretch">
        {/* Node A: User */}
        <div className="border-2 border-teal-600 bg-white rounded-lg p-3.5 flex flex-col gap-1.5">
          <span className="inline-flex items-center justify-center px-2 h-6 rounded-full bg-teal-700 text-white text-xs font-bold self-start">
            तपाईं (A)
          </span>
          <p className="text-sm font-bold text-[#172554] mt-1">{chain.userPalika}</p>
          <p className="text-[11px] text-slate-500">{chain.userDistrict}</p>
          <p className="text-[11px] font-semibold text-teal-800 pt-1 mt-auto flex items-center gap-1">
            <ArrowRight className="w-3 h-3 shrink-0" />
            <span>जाने: {chain.targetPalika}</span>
          </p>
        </div>

        <div aria-hidden="true" className="flex items-center justify-center text-teal-700">
          <ArrowRight className="w-5 h-5 rotate-90 lg:rotate-0" strokeWidth={2.5} />
        </div>

        {/* Node B */}
        <div className="border border-slate-200 bg-white rounded-lg p-3.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#172554] text-white text-xs font-bold">
              B
            </span>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {maskPhoneNumber(chain.b.phone)}
            </span>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 truncate">{chain.b.name}</p>
            <p className="text-[11px] text-slate-500 truncate">{chain.b.currentPalika}</p>
          </div>
          <p className="text-[11px] font-semibold text-teal-800 flex items-center gap-1">
            <ArrowRight className="w-3 h-3 shrink-0" />
            <span className="truncate">जाने: {chain.c.currentPalika}</span>
          </p>
          <button
            type="button"
            onClick={() => onViewDetails(chain.b)}
            className="mt-auto text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50 bg-slate-50 border border-slate-300 rounded-md py-1.5 px-2.5 cursor-pointer"
          >
            विवरण / सम्पर्क अनुरोध
          </button>
        </div>

        <div aria-hidden="true" className="flex items-center justify-center text-teal-700">
          <ArrowRight className="w-5 h-5 rotate-90 lg:rotate-0" strokeWidth={2.5} />
        </div>

        {/* Node C */}
        <div className="border border-slate-200 bg-white rounded-lg p-3.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#172554] text-white text-xs font-bold">
              C
            </span>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {maskPhoneNumber(chain.c.phone)}
            </span>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 truncate">{chain.c.name}</p>
            <p className="text-[11px] text-slate-500 truncate">{chain.c.currentPalika}</p>
          </div>
          <p className="text-[11px] font-semibold text-teal-800 flex items-center gap-1">
            <ArrowRight className="w-3 h-3 shrink-0" />
            <span className="truncate">जाने: {chain.userPalika}</span>
          </p>
          <button
            type="button"
            onClick={() => onViewDetails(chain.c)}
            className="mt-auto text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50 bg-slate-50 border border-slate-300 rounded-md py-1.5 px-2.5 cursor-pointer"
          >
            विवरण / सम्पर्क अनुरोध
          </button>
        </div>
      </div>
    </article>
  );
}

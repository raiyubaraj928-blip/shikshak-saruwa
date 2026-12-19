import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { DocumentChecklist } from './DocumentChecklist';

interface GuideModalProps {
  isOpen: boolean;
  checkedDocs: string[];
  onToggleDoc: (id: string) => void;
  onResetDocs: () => void;
  onOpenDocuments: () => void;
  onClose: () => void;
}

export function GuideModal({
  isOpen,
  checkedDocs,
  onToggleDoc,
  onResetDocs,
  onOpenDocuments,
  onClose,
}: GuideModalProps) {
  const [tab, setTab] = useState<'process' | 'checklist'>('checklist');

  useEffect(() => {
    if (isOpen) {
      setTab('checklist');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <h2 id="guide-modal-title" className="text-lg font-bold text-[#172554]">
            पारस्परिक सरुवा निर्देशिका र कागजात चेकलिस्ट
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

        <div className="px-6 pt-2.5 border-b border-slate-200 bg-slate-50 flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setTab('checklist')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'checklist'
                ? 'border-[#c8102e] text-[#172554] bg-white rounded-t-md'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            कागजात चेकलिस्ट
          </button>
          <button
            type="button"
            onClick={() => setTab('process')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'process'
                ? 'border-[#c8102e] text-[#172554] bg-white rounded-t-md'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            सरुवा प्रक्रिया
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {tab === 'checklist' ? (
            <DocumentChecklist
              checkedIds={checkedDocs}
              onToggle={onToggleDoc}
              onReset={onResetDocs}
              onOpenDocuments={() => {
                onClose();
                onOpenDocuments();
              }}
              compact
            />
          ) : (
            <div className="space-y-5">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-[#1e3a8a] leading-relaxed">
                <strong>महत्वपूर्ण शर्त:</strong> पारस्परिक सरुवा (दोहोरो सहमतिमा सरुवा) का लागि दुवै
                शिक्षकको <strong>तह (Level)</strong>, <strong>विषय (Subject)</strong> र{' '}
                <strong>नियुक्ति प्रकार</strong> मिल्नुपर्छ, साथै एकको हालको पालिका अर्कोको चाहेको
                पालिकासँग ठ्याक्कै मिल्नुपर्छ।
              </div>

              <ol className="space-y-3.5 text-sm text-slate-700 leading-relaxed list-decimal pl-5">
                <li>
                  <strong className="text-slate-900">पारस्परिक जोडी खोज्नुहोस्:</strong> मुख्य
                  पृष्ठमा रहेको <em>पारस्परिक म्याच खोज्नुहोस्</em> बाट आफ्नो हालको
                  पालिका र सरुवा हुन चाहेको पालिका छानेर मिल्ने शिक्षक पत्ता लगाउनुहोस्।
                </li>
                <li>
                  <strong className="text-slate-900">आंशिक म्याचको उपयोग:</strong> यदि ठ्याक्कै
                  पालिका-देखि-पालिका म्याच नभेटिएमा <em>आंशिक म्याच</em>{' '}
                  मा देखिने सोही जिल्ला वा नजिकको पालिकाका शिक्षकहरूसँग पनि सम्पर्क गर्न सकिन्छ।
                </li>
                <li>
                  <strong className="text-slate-900">योग्यता र सेवा अवधि यकिन:</strong> दुवै
                  शिक्षक समान दरबन्दी / तह / विषयमा कार्यरत रहेको र प्रचलित नियमावलीबमोजिम न्यूनतम
                  सेवा अवधि पूरा भएको सुनिश्चित गर्नुहोस्।
                </li>
                <li>
                  <strong className="text-slate-900">विद्यालयको सहमति (वि.व्य.स. र प्र.अ.):</strong>{' '}
                  दुवै विद्यालयका प्रधानाध्यापक र विद्यालय व्यवस्थापन समिति (SMC) बाट पारस्परिक सरुवाको
                  लिखित सहमति / सिफारिस पत्र प्राप्त गर्नुहोस्।
                </li>
                <li>
                  <strong className="text-slate-900">स्थानीय तह र EDCU स्वीकृति:</strong> अन्तर-पालिका
                  भए दुवै पालिकाको शिक्षा शाखा र अन्तर-जिल्ला भए सम्बन्धित शिक्षा विकास तथा समन्वय इकाइ
                  (EDCU) मार्फत संयुक्त निवेदन र रमाना प्रक्रिया पूरा गर्नुहोस्।
                </li>
              </ol>
            </div>
          )}
        </div>

        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-semibold text-white bg-[#1e3a8a] hover:bg-[#172554] rounded-lg transition-colors cursor-pointer"
          >
            बुझियो
          </button>
        </div>
      </div>
    </div>
  );
}

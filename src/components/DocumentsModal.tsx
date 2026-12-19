import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Printer, X } from 'lucide-react';
import { formatWardLabel } from '../data/nepalAdminData';
import type { TransferListing } from '../types';

type DocTab = 'schedule17' | 'leaving' | 'joining' | 'all';

interface DocumentFormData {
  teacherName: string;
  permanentAddress: string;
  level: string;
  subject: string;
  grade: string;
  appointmentType: string;
  appointmentDate: string;
  qualification: string;
  currentDuration: string;
  reason: string;
  applicationDate: string;
  currentSchool: string;
  currentPalika: string;
  currentWard: string;
  currentDistrict: string;
  targetSchool: string;
  targetPalika: string;
  targetWard: string;
  targetDistrict: string;
  partnerName: string;
  decisionDate: string;
  decisionNo: string;
}

interface DocumentsModalProps {
  isOpen: boolean;
  sourceListing: TransferListing | null;
  partnerListing: TransferListing | null;
  allListings: TransferListing[];
  onClose: () => void;
  onPrinted: () => void;
}

function formatLocationLine(palika: string, ward: string, district: string): string {
  const parts: string[] = [];
  if (palika) parts.push(palika);
  if (ward) parts.push(ward.startsWith('वडा') ? ward : formatWardLabel(ward));
  if (district) parts.push(`जिल्ला ${district}`);
  return parts.join(', ');
}

function buildInitialData(
  source: TransferListing | null,
  partner: TransferListing | null
): DocumentFormData {
  const firstDesired = source?.desiredLocations[0];
  return {
    teacherName: source?.name ?? '',
    permanentAddress: source
      ? `${source.currentPalika}${source.currentWard ? `, ${formatWardLabel(source.currentWard)}` : ''}, ${source.currentDistrict}`
      : '',
    level: source?.level ?? '',
    subject: source?.subject ?? '',
    grade: source?.grade ?? '',
    appointmentType: source?.appointmentType ?? 'स्थायी (Permanent)',
    appointmentDate: source?.appointmentDate ?? '',
    qualification: '',
    currentDuration: '',
    reason: 'पारस्परिक सरुवा (आपसी सहमतिमा)',
    applicationDate: '२०८३/०९/०३',
    currentSchool: source?.school ?? '',
    currentPalika: source?.currentPalika ?? '',
    currentWard: source?.currentWard ?? '',
    currentDistrict: source?.currentDistrict ?? '',
    targetSchool: partner?.school ?? '',
    targetPalika: partner?.currentPalika ?? firstDesired?.palika ?? '',
    targetWard: partner?.currentWard ?? firstDesired?.ward ?? '',
    targetDistrict: partner?.currentDistrict ?? firstDesired?.district ?? '',
    partnerName: partner?.name ?? '',
    decisionDate: '',
    decisionNo: '',
  };
}

function BlankOrValue({
  value,
  placeholder = '................................',
}: {
  value: string;
  placeholder?: string;
}) {
  return value ? (
    <strong className="font-semibold text-black">{value}</strong>
  ) : (
    <span className="text-slate-500">{placeholder}</span>
  );
}

function Schedule17Sheet({ data }: { data: DocumentFormData }) {
  const currentAddr = formatLocationLine(
    data.currentPalika,
    data.currentWard,
    data.currentDistrict
  );
  const targetAddr = formatLocationLine(
    data.targetPalika,
    data.targetWard,
    data.targetDistrict
  );
  const levelGrade = [
    data.level,
    data.subject && data.subject !== 'सबै / सामान्य' ? `(${data.subject})` : '',
    data.grade && data.grade !== 'लागू नहुने / अन्य' ? `· ${data.grade} श्रेणी` : data.grade,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article className="print-sheet bg-white text-black border border-slate-300 rounded-lg p-7 sm:p-10 text-[13px] leading-[1.7] max-w-[210mm] mx-auto shadow-sm">
      <div className="text-center space-y-0.5 mb-5">
        <p className="text-base font-bold">अनुसूची–१७</p>
        <p className="text-xs">(नियम ९९ को उपनियम (१) सँग सम्बन्धित)</p>
        <p className="text-[15px] font-bold pt-1 underline underline-offset-4">
          सरुवा हुन दिइने निवेदन
        </p>
      </div>

      <div className="flex justify-between items-start gap-4 mb-4">
        <div className="space-y-0.5">
          <p className="font-semibold">श्री प्रमुखज्यू,</p>
          <p>शिक्षा विकास तथा समन्वय इकाइ,</p>
          <p>
            <BlankOrValue value={data.currentDistrict} placeholder="........................" /> ।
          </p>
        </div>
        <div className="text-right text-xs">
          <p>
            मिति: <BlankOrValue value={data.applicationDate} placeholder="२०८३/..../...." />
          </p>
        </div>
      </div>

      <p className="text-center font-bold my-3">
        विषय: <span className="underline underline-offset-4">सरुवा सम्बन्धमा ।</span>
      </p>

      <p className="mb-3 indent-8 text-justify">
        महोदय,
        <br />
        मलाई निम्न विवरणअनुसार एक विद्यालयबाट अर्को विद्यालयमा पारस्परिक सरुवा गरिदिनु हुन
        सम्बन्धित विद्यालयहरूको सहमतिसहित यो निवेदन पेश गरेको छु ।
      </p>

      <div className="font-bold mb-1.5">शिक्षकको विवरण:</div>
      <table className="w-full border-collapse border border-slate-700 text-[12.5px] mb-5">
        <tbody>
          <tr>
            <td className="border border-slate-700 px-2.5 py-1.5 w-[44%]">१. शिक्षकको नाम, थर</td>
            <td className="border border-slate-700 px-2.5 py-1.5">
              <BlankOrValue value={data.teacherName} />
            </td>
          </tr>
          <tr>
            <td className="border border-slate-700 px-2.5 py-1.5">२. स्थायी ठेगाना</td>
            <td className="border border-slate-700 px-2.5 py-1.5">
              <BlankOrValue value={data.permanentAddress} />
            </td>
          </tr>
          <tr>
            <td className="border border-slate-700 px-2.5 py-1.5">३. तह, विषय र श्रेणी</td>
            <td className="border border-slate-700 px-2.5 py-1.5">
              <BlankOrValue value={levelGrade} />
            </td>
          </tr>
          <tr>
            <td className="border border-slate-700 px-2.5 py-1.5">
              ४. हालको विद्यालयको नाम र ठेगाना
            </td>
            <td className="border border-slate-700 px-2.5 py-1.5">
              <BlankOrValue
                value={[data.currentSchool, currentAddr].filter(Boolean).join(', ')}
              />
            </td>
          </tr>
          <tr>
            <td className="border border-slate-700 px-2.5 py-1.5">
              ५. सरुवा भई जान चाहेको विद्यालयको नाम र ठेगाना
            </td>
            <td className="border border-slate-700 px-2.5 py-1.5">
              <BlankOrValue
                value={[data.targetSchool || '................................', targetAddr]
                  .filter(Boolean)
                  .join(', ')}
              />
            </td>
          </tr>
          <tr>
            <td className="border border-slate-700 px-2.5 py-1.5">६. योग्यता र तालिम</td>
            <td className="border border-slate-700 px-2.5 py-1.5">
              <BlankOrValue value={data.qualification} placeholder="........................" />
            </td>
          </tr>
          <tr>
            <td className="border border-slate-700 px-2.5 py-1.5">
              ७. नियुक्ति प्रकार र स्थायी नियुक्ति मिति
            </td>
            <td className="border border-slate-700 px-2.5 py-1.5">
              <BlankOrValue
                value={[data.appointmentType, data.appointmentDate].filter(Boolean).join(' · ')}
              />
            </td>
          </tr>
          <tr>
            <td className="border border-slate-700 px-2.5 py-1.5">
              ८. हालको जिल्लामा काम गरेको अवधि
            </td>
            <td className="border border-slate-700 px-2.5 py-1.5">
              <BlankOrValue value={data.currentDuration} placeholder="........ वर्ष ........ महिना" />
            </td>
          </tr>
          <tr>
            <td className="border border-slate-700 px-2.5 py-1.5">९. सरुवा माग गर्नुपर्ने कारण</td>
            <td className="border border-slate-700 px-2.5 py-1.5">
              <BlankOrValue value={data.reason} />
            </td>
          </tr>
          {data.partnerName && (
            <tr>
              <td className="border border-slate-700 px-2.5 py-1.5">
                १०. पारस्परिक सरुवा साथी शिक्षकको नाम
              </td>
              <td className="border border-slate-700 px-2.5 py-1.5">
                <strong className="font-semibold">{data.partnerName}</strong>
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <div className="flex justify-end mb-6">
        <div className="w-60 space-y-0.5 text-[12.5px]">
          <p className="font-bold">निवेदकको–</p>
          <p>सही: ................................</p>
          <p>
            नाम: <BlankOrValue value={data.teacherName} placeholder="........................" />
          </p>
          <p>
            पद: <BlankOrValue value={data.level || 'शिक्षक'} />
          </p>
          <p>
            मिति: <BlankOrValue value={data.applicationDate} placeholder="................" />
          </p>
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-500 pt-4 text-[12.5px]">
        <div>
          <p className="font-bold">१. सरुवा भई जाने (छोड्ने) विद्यालयको सहमति:</p>
          <p className="mt-1 text-justify">
            यस विद्यालयका शिक्षक श्री <BlankOrValue value={data.teacherName} /> लाई विद्यालय
            व्यवस्थापन समितिको मिति{' '}
            <BlankOrValue value={data.decisionDate} placeholder="...................." /> को निर्णय
            (नि.नं. <BlankOrValue value={data.decisionNo} placeholder="......" />) अनुसार यस{' '}
            <BlankOrValue value={data.currentSchool} /> बाट सरुवा भई जान सहमति प्रदान गरिएको छ ।
          </p>
          <div className="flex justify-between items-end mt-5 text-xs">
            <p className="text-slate-600">विद्यालयको छाप</p>
            <div className="w-60 space-y-0.5">
              <p className="font-semibold">व्यवस्थापन समितिको अध्यक्षको–</p>
              <p>सही: ......................... नाम: .........................</p>
              <p>मिति: .........................</p>
            </div>
          </div>
        </div>

        <div className="border-t border-dashed border-slate-400 pt-3">
          <p className="font-bold">२. सरुवा भई आउने (जाने) विद्यालयको सहमति:</p>
          <p className="mt-1 text-justify">
            शिक्षक श्री <BlankOrValue value={data.teacherName} /> लाई विद्यालय व्यवस्थापन समितिको मिति
            .................... को निर्णयअनुसार यस{' '}
            <BlankOrValue value={data.targetSchool} /> मा सरुवा भई आउन सहमति दिइएको छ ।
          </p>
          <div className="flex justify-between items-end mt-5 text-xs">
            <p className="text-slate-600">विद्यालयको छाप</p>
            <div className="w-60 space-y-0.5">
              <p className="font-semibold">व्यवस्थापन समितिको अध्यक्षको–</p>
              <p>सही: ......................... नाम: .........................</p>
              <p>मिति: .........................</p>
            </div>
          </div>
        </div>

        <div className="border-t border-dashed border-slate-400 pt-3">
          <p className="font-bold">३. शिक्षा विकास तथा समन्वय इकाइको निर्णय:</p>
          <p className="mt-1 text-justify">
            निवेदक श्री <BlankOrValue value={data.teacherName} /> लाई{' '}
            <BlankOrValue value={data.currentDistrict} placeholder="............" /> जिल्लाको{' '}
            <BlankOrValue value={data.currentSchool} /> बाट{' '}
            <BlankOrValue value={data.targetDistrict} placeholder="............" /> जिल्लाको{' '}
            <BlankOrValue value={data.targetSchool} /> मा सरुवा गरिएको छ ।
          </p>
          <div className="flex justify-between items-end mt-5 text-xs">
            <p className="text-slate-600">इकाइको छाप</p>
            <div className="w-60 space-y-0.5">
              <p className="font-semibold">इकाइ प्रमुखको–</p>
              <p>सही: ......................... नाम: .........................</p>
              <p>मिति: .........................</p>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function ConsentLetterSheet({
  data,
  kind,
}: {
  data: DocumentFormData;
  kind: 'leaving' | 'joining';
}) {
  const isLeaving = kind === 'leaving';
  const schoolName = isLeaving ? data.currentSchool : data.targetSchool;
  const palika = isLeaving ? data.currentPalika : data.targetPalika;
  const ward = isLeaving ? data.currentWard : data.targetWard;
  const district = isLeaving ? data.currentDistrict : data.targetDistrict;
  const otherSchool = isLeaving ? data.targetSchool : data.currentSchool;
  const otherLoc = isLeaving
    ? formatLocationLine(data.targetPalika, data.targetWard, data.targetDistrict)
    : formatLocationLine(data.currentPalika, data.currentWard, data.currentDistrict);

  const thisLoc = formatLocationLine(palika, ward, district);

  return (
    <article className="print-sheet bg-white text-black border border-slate-300 rounded-lg p-8 sm:p-12 text-[13.5px] leading-[1.85] max-w-[210mm] mx-auto shadow-sm">
      {/* Official School Letterhead */}
      <div className="text-center border-b-2 border-slate-900 pb-3 mb-5">
        <p className="text-lg font-bold">
          <BlankOrValue
            value={schoolName}
            placeholder="श्री ........................................ विद्यालय"
          />
        </p>
        <p className="text-sm">
          <BlankOrValue
            value={thisLoc}
            placeholder="........................ पालिका, वडा नं. ..., जिल्ला ................"
          />
        </p>
        <p className="text-xs text-slate-600 mt-0.5">
          {isLeaving ? '(सरुवा भई जाने / छोड्ने विद्यालयको सहमति पत्र)' : '(सरुवा भई आउने / जाने विद्यालयको सहमति पत्र)'}
        </p>
      </div>

      <div className="flex justify-between text-xs mb-6">
        <div className="space-y-0.5">
          <p>प.सं.: .........................</p>
          <p>च.नं.: .........................</p>
        </div>
        <div className="text-right">
          <p>
            मिति: <BlankOrValue value={data.applicationDate} placeholder="२०८३/..../...." />
          </p>
        </div>
      </div>

      <div className="mb-6 space-y-0.5">
        <p className="font-semibold">श्री शिक्षा विकास तथा समन्वय इकाइ / शिक्षा शाखा,</p>
        <p>
          <BlankOrValue value={palika || district} placeholder="........................" /> ।
        </p>
      </div>

      <p className="text-center font-bold my-6">
        विषय:{' '}
        <span className="underline underline-offset-4">
          {isLeaving
            ? 'पारस्परिक सरुवा भई जान सहमति प्रदान गरिएको सम्बन्धमा ।'
            : 'पारस्परिक सरुवा भई आउन सहमति प्रदान गरिएको सम्बन्धमा ।'}
        </span>
      </p>

      <p className="indent-10 text-justify mb-4">
        उपरोक्त विषयमा {isLeaving ? 'यस विद्यालयमा' : 'अन्यत्र विद्यालयमा'}{' '}
        <BlankOrValue value={data.level} placeholder="........" /> तह,{' '}
        <BlankOrValue value={data.subject} placeholder="........" /> विषय,{' '}
        <BlankOrValue value={data.appointmentType} placeholder="स्थायी" />
        {data.grade && data.grade !== 'लागू नहुने / अन्य' ? `, ${data.grade} श्रेणी` : ''} पदमा कार्यरत
        शिक्षक श्री <BlankOrValue value={data.teacherName} /> (नियुक्ति मिति:{' '}
        <BlankOrValue value={data.appointmentDate} placeholder="................" />) ले
        पारस्परिक सरुवाका लागि निवेदन पेश गर्नुभएकोमा विद्यालय व्यवस्थापन समितिको मिति{' '}
        <BlankOrValue value={data.decisionDate} placeholder="...................." /> को बैठक (निर्णय
        नं. <BlankOrValue value={data.decisionNo} placeholder="......" />) को निर्णयानुसार{' '}
        {isLeaving ? (
          <>
            निज शिक्षकलाई यस <BlankOrValue value={schoolName} /> बाट{' '}
            <BlankOrValue value={otherSchool} placeholder="................................ विद्यालय" />
            {otherLoc ? ` (${otherLoc})` : ''} मा सरुवा भई जान
          </>
        ) : (
          <>
            निज शिक्षकलाई <BlankOrValue value={otherSchool} placeholder="................................ विद्यालय" />
            {otherLoc ? ` (${otherLoc})` : ''} बाट यस <BlankOrValue value={schoolName} /> मा सरुवा भई आउन
          </>
        )}{' '}
        {data.partnerName ? (
          <>
            शिक्षक श्री <strong className="font-semibold">{data.partnerName}</strong> सँग पारस्परिक
            सहमतिमा{' '}
          </>
        ) : null}
        सहमति प्रदान गरिएको व्यहोरा सिफारिस साथ अनुरोध गरिन्छ ।
      </p>

      <div className="bg-slate-50 print:bg-white border border-slate-400 p-3.5 text-xs mb-10 space-y-1">
        <p className="font-bold">संक्षिप्त विवरण:</p>
        <p>
          • शिक्षकको नाम: <BlankOrValue value={data.teacherName} /> | तह/विषय:{' '}
          <BlankOrValue value={[data.level, data.subject].filter(Boolean).join(', ')} /> | श्रेणी:{' '}
          <BlankOrValue value={data.grade} placeholder="........" />
        </p>
        <p>
          • हालको विद्यालय: <BlankOrValue value={[data.currentSchool, formatLocationLine(data.currentPalika, data.currentWard, data.currentDistrict)].filter(Boolean).join(', ')} />
        </p>
        <p>
          • जाने विद्यालय: <BlankOrValue value={[data.targetSchool, formatLocationLine(data.targetPalika, data.targetWard, data.targetDistrict)].filter(Boolean).join(', ')} />
        </p>
      </div>

      <div className="grid grid-cols-2 gap-10 mt-14 text-[12.5px]">
        <div className="space-y-1">
          <p className="font-bold pt-8 border-t border-dotted border-slate-700 w-52">
            प्रधानाध्यापक
          </p>
          <p>नाम: ................................</p>
          <p>सम्पर्क: ................................</p>
          <p>मिति: ................................</p>
        </div>
        <div className="space-y-1">
          <p className="font-bold pt-8 border-t border-dotted border-slate-700 w-52">
            अध्यक्ष, विद्यालय व्यवस्थापन समिति
          </p>
          <p>नाम: ................................</p>
          <p>सम्पर्क: ................................</p>
          <p>मिति: ................................</p>
        </div>
      </div>

      <div className="mt-12 text-center text-xs text-slate-600">
        [ विद्यालयको आधिकारिक छाप ]
      </div>
    </article>
  );
}

export function DocumentsModal({
  isOpen,
  sourceListing,
  partnerListing,
  allListings,
  onClose,
  onPrinted,
}: DocumentsModalProps) {
  const [activeDoc, setActiveDoc] = useState<DocTab>('all');
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [formData, setFormData] = useState<DocumentFormData>(() =>
    buildInitialData(sourceListing, partnerListing)
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedSourceId(sourceListing?.id ?? '');
      setFormData(buildInitialData(sourceListing, partnerListing));
      setActiveDoc('all');
    }
  }, [isOpen, sourceListing, partnerListing]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLoadFromListing = (id: string) => {
    setSelectedSourceId(id);
    const picked = allListings.find((l) => l.id === id) ?? null;
    setFormData(buildInitialData(picked, null));
  };

  const handlePrint = () => {
    onPrinted();
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  const updateField = <K extends keyof DocumentFormData>(
    key: K,
    value: DocumentFormData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const inputClass =
    'w-full h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15';

  const docTabs: { key: DocTab; label: string }[] = [
    { key: 'all', label: 'सबै (३ पृष्ठ PDF)' },
    { key: 'schedule17', label: 'अनुसूची–१७' },
    { key: 'leaving', label: 'छोड्ने विद्यालय सहमति' },
    { key: 'joining', label: 'जाने विद्यालय सहमति' },
  ];

  const printSheets = (
    <>
      {(activeDoc === 'all' || activeDoc === 'schedule17') && (
        <Schedule17Sheet data={formData} />
      )}
      {(activeDoc === 'all' || activeDoc === 'leaving') && (
        <ConsentLetterSheet data={formData} kind="leaving" />
      )}
      {(activeDoc === 'all' || activeDoc === 'joining') && (
        <ConsentLetterSheet data={formData} kind="joining" />
      )}
    </>
  );

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="docs-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-6xl h-[94vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-md bg-[#172554] text-white grid place-items-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 id="docs-modal-title" className="text-base font-bold text-[#172554] truncate">
                  अनुसूची–१७ र सहमति पत्र (Auto-fill PDF / Print)
                </h2>
                <p className="text-[11px] text-slate-500">
                  प्रिन्ट विन्डोमा Destination = &ldquo;Save as PDF&rdquo; छानेर सिधै PDF डाउनलोड गर्नुहोस्।
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 bg-[#c8102e] hover:bg-[#a50d26] text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                प्रिन्ट / PDF डाउनलोड
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="बन्द गर्नुहोस्"
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 grid place-items-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Document Tabs */}
          <div className="px-5 pt-2.5 border-b border-slate-200 bg-slate-50 flex items-center gap-1 overflow-x-auto shrink-0">
            {docTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveDoc(tab.key)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  activeDoc === tab.key
                    ? 'border-[#c8102e] text-[#172554] bg-white rounded-t-md'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Body: Left Editor + Right Live A4 Preview */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[340px_1fr] overflow-hidden">
            {/* Compact Auto-fill Editor */}
            <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-4 overflow-y-auto space-y-3">
              <div>
                <label
                  htmlFor="doc-load-listing"
                  className="block text-[11px] font-bold text-[#172554] mb-1"
                >
                  आवेदनबाट स्वतः भर्नुहोस् (Auto-fill)
                </label>
                <select
                  id="doc-load-listing"
                  value={selectedSourceId}
                  onChange={(e) => handleLoadFromListing(e.target.value)}
                  className={`portal-select ${inputClass}`}
                >
                  <option value="">-- आवेदन छान्नुहोस् --</option>
                  {allListings.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.currentPalika})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                    शिक्षकको नाम, थर
                  </label>
                  <input
                    type="text"
                    value={formData.teacherName}
                    onChange={(e) => updateField('teacherName', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                    स्थायी ठेगाना
                  </label>
                  <input
                    type="text"
                    value={formData.permanentAddress}
                    onChange={(e) => updateField('permanentAddress', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      नियुक्ति मिति
                    </label>
                    <input
                      type="text"
                      value={formData.appointmentDate}
                      onChange={(e) => updateField('appointmentDate', e.target.value)}
                      placeholder="२०७६/०३/१५"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      निवेदन मिति (BS)
                    </label>
                    <input
                      type="text"
                      value={formData.applicationDate}
                      onChange={(e) => updateField('applicationDate', e.target.value)}
                      placeholder="२०८३/०९/०३"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      तह
                    </label>
                    <input
                      type="text"
                      value={formData.level}
                      onChange={(e) => updateField('level', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      श्रेणी
                    </label>
                    <input
                      type="text"
                      value={formData.grade}
                      onChange={(e) => updateField('grade', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="text-[11px] font-bold text-[#172554]">
                    हालको (छोड्ने) विद्यालय
                  </div>
                  <input
                    type="text"
                    value={formData.currentSchool}
                    onChange={(e) => updateField('currentSchool', e.target.value)}
                    placeholder="विद्यालयको नाम"
                    className={inputClass}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={formData.currentPalika}
                      onChange={(e) => updateField('currentPalika', e.target.value)}
                      placeholder="पालिका"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={formData.currentDistrict}
                      onChange={(e) => updateField('currentDistrict', e.target.value)}
                      placeholder="जिल्ला"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="text-[11px] font-bold text-[#172554]">
                    जान चाहेको विद्यालय
                  </div>
                  <input
                    type="text"
                    value={formData.targetSchool}
                    onChange={(e) => updateField('targetSchool', e.target.value)}
                    placeholder="जान चाहेको विद्यालयको नाम"
                    className={inputClass}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={formData.targetPalika}
                      onChange={(e) => updateField('targetPalika', e.target.value)}
                      placeholder="पालिका"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={formData.targetDistrict}
                      onChange={(e) => updateField('targetDistrict', e.target.value)}
                      placeholder="जिल्ला"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="text-[11px] font-bold text-[#172554]">
                    थप आधिकारिक विवरण (ऐच्छिक)
                  </div>
                  <input
                    type="text"
                    value={formData.partnerName}
                    onChange={(e) => updateField('partnerName', e.target.value)}
                    placeholder="पारस्परिक साथी शिक्षकको नाम"
                    className={inputClass}
                  />
                  <input
                    type="text"
                    value={formData.qualification}
                    onChange={(e) => updateField('qualification', e.target.value)}
                    placeholder="योग्यता र तालिम (उदा: स्नातक, १० महिने तालिम)"
                    className={inputClass}
                  />
                  <input
                    type="text"
                    value={formData.currentDuration}
                    onChange={(e) => updateField('currentDuration', e.target.value)}
                    placeholder="हालको जिल्लामा कार्य अवधि (उदा: ५ वर्ष)"
                    className={inputClass}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={formData.decisionDate}
                      onChange={(e) => updateField('decisionDate', e.target.value)}
                      placeholder="वि.व्य.स. निर्णय मिति"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={formData.decisionNo}
                      onChange={(e) => updateField('decisionNo', e.target.value)}
                      placeholder="निर्णय नं."
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            </aside>

            {/* Live A4 Preview Area */}
            <div className="bg-slate-200/70 p-4 sm:p-6 overflow-y-auto space-y-6">
              {printSheets}
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated unclipped portal node rendered only during printing / Save as PDF */}
      {createPortal(
        <div id="print-portal-root">{printSheets}</div>,
        document.body
      )}
    </>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import {
  APPOINTMENT_TYPES,
  GENERAL_SUBJECT,
  isPrimaryLevel,
  SUBJECTS,
  TEACHER_GRADES,
  TEACHING_LEVELS,
  toNepaliDigits,
} from '../data/nepalAdminData';
import { MATCH_CONSENT_LABEL } from '../constants/portalNotice';
import { isValidNepalWhatsAppNumber, normalizeNepalPhone } from '../utils/privacy';
import type { LocationEntry, TransferListing, TransferType } from '../types';
import { CascadingLocationSelect } from './CascadingLocationSelect';

interface PostRequestModalProps {
  isOpen: boolean;
  initialListing?: TransferListing | null;
  consentAccepted?: boolean;
  onConsentAccepted?: () => void;
  onClose: () => void;
  onSubmit: (listing: TransferListing) => void;
}

export function PostRequestModal({
  isOpen,
  initialListing = null,
  consentAccepted = false,
  onConsentAccepted,
  onClose,
  onSubmit,
}: PostRequestModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [level, setLevel] = useState('');
  const [subject, setSubject] = useState('');
  const [appointmentType, setAppointmentType] = useState(APPOINTMENT_TYPES[0].value);
  const [appointmentDate, setAppointmentDate] = useState('');
  const [grade, setGrade] = useState('');
  const [currentProvince, setCurrentProvince] = useState('');
  const [currentDistrict, setCurrentDistrict] = useState('');
  const [currentPalika, setCurrentPalika] = useState('');
  const [currentWard, setCurrentWard] = useState('');
  const [school, setSchool] = useState('');
  const [transferType, setTransferType] = useState<TransferType>('अन्तर-जिल्ला');
  const [desiredLocations, setDesiredLocations] = useState<LocationEntry[]>([
    { province: '', district: '', palika: '', ward: '' },
  ]);
  const [remarks, setRemarks] = useState('');
  const [consentChecked, setConsentChecked] = useState(consentAccepted);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialListing) {
      setName(initialListing.name);
      setPhone(initialListing.phone);
      setEmail(initialListing.email ?? '');
      setLevel(initialListing.level);
      setSubject(
        isPrimaryLevel(initialListing.level) ? GENERAL_SUBJECT : initialListing.subject
      );
      setAppointmentType(initialListing.appointmentType);
      setAppointmentDate(initialListing.appointmentDate ?? '');
      setGrade(initialListing.grade ?? '');
      setCurrentProvince(initialListing.currentProvince);
      setCurrentDistrict(initialListing.currentDistrict);
      setCurrentPalika(initialListing.currentPalika);
      setCurrentWard(initialListing.currentWard ?? '');
      setSchool(initialListing.school);
      setTransferType(initialListing.transferType);
      setDesiredLocations(
        initialListing.desiredLocations.length > 0
          ? initialListing.desiredLocations.map((loc) => ({
              province: loc.province,
              district: loc.district,
              palika: loc.palika,
              ward: loc.ward ?? '',
            }))
          : [{ province: '', district: '', palika: '', ward: '' }]
      );
      setRemarks(initialListing.remarks);
      setConsentChecked(true);
      setFormError('');
    } else {
      resetForm();
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialListing, onClose]);

  if (!isOpen) return null;

  const isEditing = Boolean(initialListing);

  const isIntra = transferType === 'अन्तर-पालिका';

  const handleCurrentChange = (next: LocationEntry) => {
    setCurrentProvince(next.province);
    setCurrentDistrict(next.district);
    setCurrentPalika(next.palika);
    setCurrentWard(next.ward ?? '');
    if (isIntra) {
      setDesiredLocations((prev) =>
        prev.map((pref) => ({
          province: next.province,
          district: next.district,
          palika: pref.palika === next.palika ? '' : pref.palika,
          ward: pref.palika === next.palika ? '' : pref.ward ?? '',
        }))
      );
    }
  };

  const handleTransferTypeChange = (nextType: TransferType) => {
    setTransferType(nextType);
    setFormError('');
    if (nextType === 'अन्तर-पालिका') {
      setDesiredLocations((prev) =>
        prev.map((pref) => {
          const keepPalika =
            pref.district === currentDistrict && pref.palika !== currentPalika;
          return {
            province: currentProvince,
            district: currentDistrict,
            palika: keepPalika ? pref.palika : '',
            ward: keepPalika ? pref.ward ?? '' : '',
          };
        })
      );
    }
  };

  const updatePref = (idx: number, next: LocationEntry) => {
    setDesiredLocations((prev) =>
      prev.map((item, i) => (i === idx ? next : item))
    );
  };

  const addPref = () => {
    if (desiredLocations.length >= 3) return;
    setDesiredLocations((prev) => [
      ...prev,
      {
        province: isIntra ? currentProvince : '',
        district: isIntra ? currentDistrict : '',
        palika: '',
        ward: '',
      },
    ]);
  };

  const removePref = (idx: number) => {
    setDesiredLocations((prev) => prev.filter((_, i) => i !== idx));
  };

  const movePref = (idx: number, direction: -1 | 1) => {
    setDesiredLocations((prev) => {
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  };

  const resetForm = () => {
    setName('');
    setPhone('');
    setEmail('');
    setLevel('');
    setSubject('');
    setAppointmentType(APPOINTMENT_TYPES[0].value);
    setAppointmentDate('');
    setGrade('');
    setCurrentProvince('');
    setCurrentDistrict('');
    setCurrentPalika('');
    setCurrentWard('');
    setSchool('');
    setTransferType('अन्तर-जिल्ला');
    setDesiredLocations([{ province: '', district: '', palika: '', ward: '' }]);
    setRemarks('');
    setConsentChecked(Boolean(consentAccepted));
    setFormError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const normalizedPhone = normalizeNepalPhone(phone);
    if (!isValidNepalWhatsAppNumber(normalizedPhone)) {
      setFormError(
        'कृपया मान्य १० अंकको WhatsApp नम्बर (जस्तै: 9841000000) अनिवार्य रूपमा राख्नुहोस्।'
      );
      return;
    }

    if (!currentProvince || !currentDistrict || !currentPalika) {
      setFormError('कृपया हाल कार्यरत प्रदेश, जिल्ला र पालिका सबै छान्नुहोस्।');
      return;
    }

    const cleanedDesired: LocationEntry[] = [];
    const seen = new Set<string>();

    for (const loc of desiredLocations) {
      const effectiveProv = isIntra ? currentProvince : loc.province;
      const effectiveDist = isIntra ? currentDistrict : loc.district;
      const effectivePalika = loc.palika;

      if (!effectiveProv && !effectiveDist && !effectivePalika) continue;
      if (!effectiveProv || !effectiveDist || !effectivePalika) {
        setFormError('कृपया थपिएको प्राथमिकतामा प्रदेश, जिल्ला र पालिका सबै छान्नुहोस्।');
        return;
      }
      if (effectiveDist === currentDistrict && effectivePalika === currentPalika) {
        setFormError('हाल कार्यरत पालिका र सरुवा हुन चाहेको पालिका एउटै हुन सक्दैन।');
        return;
      }
      if (isIntra && effectiveDist !== currentDistrict) {
        setFormError('अन्तर-पालिका सरुवामा हालको र चाहेको जिल्ला एउटै हुनुपर्छ।');
        return;
      }
      const key = `${effectiveDist}::${effectivePalika}::${loc.ward ?? ''}`;
      if (seen.has(key)) {
        setFormError('एउटै पालिका र वडा दोहोर्याएर प्राथमिकतामा नराख्नुहोस्।');
        return;
      }
      seen.add(key);
      cleanedDesired.push({
        province: effectiveProv,
        district: effectiveDist,
        palika: effectivePalika,
        ward: loc.ward ?? '',
      });
    }

    if (cleanedDesired.length === 0) {
      setFormError('कम्तीमा १ वटा सरुवा हुन चाहेको पालिका छान्नुहोस्।');
      return;
    }

    if (!consentChecked) {
      setFormError(`कृपया अगाडि बढ्नुअघि सहमतिमा टिक लगाउनुहोस्: "${MATCH_CONSENT_LABEL}"`);
      return;
    }

    onConsentAccepted?.();

    const newListing: TransferListing = {
      id: initialListing ? initialListing.id : `post-${Date.now()}`,
      name: name.trim(),
      phone: normalizedPhone,
      email: email.trim() || undefined,
      level,
      subject: isPrimaryLevel(level) ? GENERAL_SUBJECT : subject,
      appointmentType,
      appointmentDate: appointmentDate.trim() || undefined,
      grade: grade || undefined,
      transferType,
      currentProvince,
      currentDistrict,
      currentPalika,
      currentWard: currentWard || undefined,
      school: school.trim(),
      desiredLocations: cleanedDesired,
      remarks: remarks.trim(),
      createdAt: initialListing
        ? initialListing.createdAt
        : new Date().toISOString().split('T')[0],
      isMine: true,
      isHidden: initialListing ? initialListing.isHidden : false,
    };

    onSubmit(newListing);
    resetForm();
    onClose();
  };

  const inputClass =
    'w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15';
  const selectClass = `portal-select ${inputClass}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-4xl max-h-[92vh] overflow-y-auto flex flex-col">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <h2 id="post-modal-title" className="text-lg font-bold text-[#172554]">
            {isEditing
              ? 'मेरो सरुवा विवरण सच्याउनुहोस् (Edit Profile)'
              : 'पारस्परिक सरुवा आवेदन दर्ता फारम'}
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

        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          <div className="p-6 space-y-5">
            {formError && (
              <div
                role="alert"
                className="text-sm font-medium text-[#b91c1c] bg-red-50 border border-red-200 rounded-lg px-4 py-2.5"
              >
                {formError}
              </div>
            )}

            {/* Personal & Academic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="post-name"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  शिक्षकको पूरा नाम (Full Name) <span className="text-[#c8102e]">*</span>
                </label>
                <input
                  id="post-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="उदा: रामप्रसाद अधिकारी (Ram Prasad Adhikari)"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="post-phone"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  WhatsApp नम्बर (अनिवार्य) <span className="text-[#c8102e]">*</span>
                </label>
                <input
                  id="post-phone"
                  type="tel"
                  inputMode="numeric"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="उदा: 9841000000"
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  सार्वजनिक रूपमा देखिँदैन — म्याच भएपछि च्याट र अडियो/भिडियो कल यही WhatsApp नम्बरबाट मात्र हुनेछ।
                </p>
              </div>
            </div>

            <div
              className={`grid grid-cols-1 gap-4 ${
                isPrimaryLevel(level) ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
              }`}
            >
              <div>
                <label
                  htmlFor="post-level"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  तह (Level) <span className="text-[#c8102e]">*</span>
                </label>
                <select
                  id="post-level"
                  required
                  value={level}
                  onChange={(e) => {
                    const nextLevel = e.target.value;
                    const wasPrimary = isPrimaryLevel(level);
                    const nowPrimary = isPrimaryLevel(nextLevel);
                    setLevel(nextLevel);
                    if (nowPrimary) {
                      setSubject(GENERAL_SUBJECT);
                    } else if (wasPrimary && subject === GENERAL_SUBJECT) {
                      setSubject('');
                    }
                  }}
                  className={selectClass}
                >
                  <option value="">तह छान्नुहोस्</option>
                  {TEACHING_LEVELS.map((lvl) => (
                    <option key={lvl.value} value={lvl.value}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>

              {!isPrimaryLevel(level) && (
                <div>
                  <label
                    htmlFor="post-subject"
                    className="block text-xs font-semibold text-slate-600 mb-1"
                  >
                    विषय (Subject) <span className="text-[#c8102e]">*</span>
                  </label>
                  <select
                    id="post-subject"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className={selectClass}
                  >
                    <option value="">विषय छान्नुहोस्</option>
                    {SUBJECTS.map((sub) => (
                      <option key={sub.value} value={sub.value}>
                        {sub.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="post-appointment"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  नियुक्ति प्रकार <span className="text-[#c8102e]">*</span>
                </label>
                <select
                  id="post-appointment"
                  required
                  value={appointmentType}
                  onChange={(e) => setAppointmentType(e.target.value)}
                  className={selectClass}
                >
                  {APPOINTMENT_TYPES.map((apt) => (
                    <option key={apt.value} value={apt.value}>
                      {apt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="post-appointment-date"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  नियुक्ति मिति (BS/AD - ऐच्छिक)
                </label>
                <input
                  id="post-appointment-date"
                  type="text"
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  placeholder="उदा: २०७६/०३/१५"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="post-grade"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  श्रेणी (Grade) <span className="text-[#c8102e]">*</span>
                </label>
                <select
                  id="post-grade"
                  required
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className={selectClass}
                >
                  <option value="">श्रेणी छान्नुहोस्</option>
                  {TEACHER_GRADES.map((gr) => (
                    <option key={gr.value} value={gr.value}>
                      {gr.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="post-email"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  इमेल ठेगाना (Email - ऐच्छिक)
                </label>
                <input
                  id="post-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@example.com"
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  म्याच भेटिँदा रातो घण्टी र इमेल अलर्टमा प्रयोग हुन्छ।
                </p>
              </div>
            </div>

            {/* Current Location */}
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <h3 className="text-sm font-bold text-[#172554]">
                हाल कार्यरत स्थान (Current Location)
              </h3>
              <CascadingLocationSelect
                idPrefix="post-cur"
                province={currentProvince}
                district={currentDistrict}
                palika={currentPalika}
                ward={currentWard}
                showWard
                layout="grid-4"
                required
                labels={{
                  province: 'हालको प्रदेश',
                  district: 'हालको जिल्ला',
                  palika: 'हालको पालिका',
                  ward: 'हालको वडा नं. (ऐच्छिक)',
                }}
                placeholders={{
                  ward: 'कुनै पनि वडा (ऐच्छिक)',
                }}
                onChange={handleCurrentChange}
              />
              <div>
                <label
                  htmlFor="post-school"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  विद्यालयको नाम (School Name) <span className="text-[#c8102e]">*</span>
                </label>
                <input
                  id="post-school"
                  type="text"
                  required
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  placeholder="उदा: श्री अमरसिंह माध्यमिक विद्यालय"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Desired Location */}
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#172554]">
                  सरुवा हुन चाहेको स्थान (Desired Location)
                </h3>
                <span className="text-xs font-medium text-slate-600 tabular-nums">
                  प्राथमिकता क्रम (१, २, ३) · {toNepaliDigits(desiredLocations.length)}/३ पालिका
                </span>
              </div>

              <fieldset>
                <legend className="text-xs font-semibold text-slate-600 mb-2">
                  सरुवाको प्रकार (Transfer Type) <span className="text-[#c8102e]">*</span>
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                      isIntra
                        ? 'border-[#1e3a8a] bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="transferType"
                      value="अन्तर-पालिका"
                      checked={isIntra}
                      onChange={() => handleTransferTypeChange('अन्तर-पालिका')}
                      className="mt-1 accent-[#c8102e]"
                    />
                    <span>
                      <strong className="block text-sm text-[#172554]">
                        अन्तर-पालिका (Same District, Different Palika)
                      </strong>
                      <span className="block text-xs text-slate-500 mt-0.5">
                        एउटै जिल्लाभित्रको अर्को पालिकामा सरुवा
                      </span>
                    </span>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                      !isIntra
                        ? 'border-[#1e3a8a] bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="transferType"
                      value="अन्तर-जिल्ला"
                      checked={!isIntra}
                      onChange={() => handleTransferTypeChange('अन्तर-जिल्ला')}
                      className="mt-1 accent-[#c8102e]"
                    />
                    <span>
                      <strong className="block text-sm text-[#172554]">
                        अन्तर-जिल्ला (Different District)
                      </strong>
                      <span className="block text-xs text-slate-500 mt-0.5">
                        अर्को जिल्ला वा प्रदेशको पालिकामा सरुवा
                      </span>
                    </span>
                  </label>
                </div>
              </fieldset>

              <div className="space-y-3">
                {desiredLocations.map((pref, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50/80 border border-slate-200 rounded-lg p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-bold text-[#172554] tabular-nums">
                        प्राथमिकता क्रम {toNepaliDigits(idx + 1)}{' '}
                        {idx === 0 ? (
                          <span className="text-[#c8102e]">*</span>
                        ) : (
                          <span className="text-slate-500 font-normal">(ऐच्छिक)</span>
                        )}
                      </span>
                      <div className="flex items-center gap-1">
                        {desiredLocations.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => movePref(idx, -1)}
                              disabled={idx === 0}
                              aria-label={`प्राथमिकता ${toNepaliDigits(idx + 1)} माथि सार्नुहोस्`}
                              title="माथि सार्नुहोस्"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => movePref(idx, 1)}
                              disabled={idx === desiredLocations.length - 1}
                              aria-label={`प्राथमिकता ${toNepaliDigits(idx + 1)} तल सार्नुहोस्`}
                              title="तल सार्नुहोस्"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => removePref(idx)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:bg-red-50 px-2 py-1 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            हटाउनुहोस्
                          </button>
                        )}
                      </div>
                    </div>

                    <CascadingLocationSelect
                      idPrefix={`post-pref-${idx}`}
                      province={isIntra ? currentProvince : pref.province}
                      district={isIntra ? currentDistrict : pref.district}
                      palika={pref.palika}
                      ward={pref.ward ?? ''}
                      showWard
                      layout="grid-4"
                      required={idx === 0}
                      lockParentOnly={isIntra}
                      excludePalika={isIntra ? currentPalika : ''}
                      labels={{
                        province: 'चाहेको प्रदेश',
                        district: 'चाहेको जिल्ला',
                        palika: 'चाहेको पालिका',
                        ward: 'चाहेको वडा नं. (ऐच्छिक)',
                      }}
                      placeholders={{
                        palika: isIntra ? 'अर्को पालिका छान्नुहोस्' : 'पालिका छान्नुहोस्',
                        ward: 'कुनै पनि वडा',
                      }}
                      onChange={(next) => updatePref(idx, next)}
                    />

                    {isIntra && (!currentDistrict || !currentPalika) && (
                      <p className="mt-2 text-xs text-[#c8102e]">
                        अन्तर-पालिका सरुवाका लागि पहिले माथि हालको प्रदेश, जिल्ला र पालिका छान्नुहोस्।
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {desiredLocations.length < 3 ? (
                <button
                  type="button"
                  onClick={addPref}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50 border border-slate-300 bg-white px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  अर्को पालिका प्राथमिकता थप्नुहोस् ({toNepaliDigits(desiredLocations.length)}/३)
                </button>
              ) : (
                <p className="text-xs text-slate-600">
                  अधिकतम ३ वटा पालिका प्राथमिकता छानिसकिएको छ। तीर (↑ / ↓) बटनले प्राथमिकता क्रम मिलाउन सक्नुहुन्छ।
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="post-remarks"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                कैफियत / थप जानकारी (Remarks - ऐच्छिक)
              </label>
              <textarea
                id="post-remarks"
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="राजमार्ग नजिक, सहमति पत्र तयार, वा अन्य विवरण..."
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 transition-colors focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15 resize-y"
              />
            </div>
            <label className="flex items-start gap-3 p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 cursor-pointer transition-colors">
              <input
                id="post-consent-checkbox"
                type="checkbox"
                required
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-700 shrink-0 cursor-pointer"
              />
              <span className="text-xs sm:text-sm font-semibold text-[#172554] leading-relaxed">
                {MATCH_CONSENT_LABEL} <span className="text-[#c8102e]">*</span>
              </span>
            </label>
          </div>

          <div className="sticky bottom-0 bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              रद्द गर्नुहोस्
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-[#c8102e] hover:bg-[#a50d26] rounded-lg transition-colors cursor-pointer"
            >
              {isEditing ? 'परिवर्तन सुरक्षित गर्नुहोस्' : 'आवेदन प्रकाशित गर्नुहोस्'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

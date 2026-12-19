import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Link2, MapPin, Send, Trash2, User, X } from 'lucide-react';
import { SHARE_NOTICE_SOURCES } from '../data/sampleNotices';
import type { NoticeSourceType } from '../types';
import { sanitizeExternalUrl, sanitizeNoticeImageUrl } from '../utils/url';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

export interface ShareNoticePayload {
  title: string;
  location?: string;
  sourceType: NoticeSourceType;
  postedByName?: string;
  externalUrl?: string;
  imageUrl?: string;
  description: string;
}

interface ShareNoticeModalProps {
  isOpen: boolean;
  defaultAuthorName?: string;
  onClose: () => void;
  onSubmit: (payload: ShareNoticePayload) => Promise<{ ok: boolean; error?: string }>;
}

export function ShareNoticeModal({
  isOpen,
  defaultAuthorName = '',
  onClose,
  onSubmit,
}: ShareNoticeModalProps) {
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [sourceType, setSourceType] = useState<NoticeSourceType>('Facebook');
  const [postedByName, setPostedByName] = useState(defaultAuthorName);
  const [externalUrl, setExternalUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPostedByName((prev) => prev || defaultAuthorName);
    setError(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, defaultAuthorName, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setTitle('');
    setLocation('');
    setSourceType('Facebook');
    setPostedByName(defaultAuthorName);
    setExternalUrl('');
    setImageUrl('');
    setDescription('');
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImageSelect = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_MIME.has(file.type)) {
      setError('कृपया PNG, JPG, WebP वा GIF फोटो मात्र छान्नुहोस्।');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setError('फोटोको साइज २ MB भन्दा कम हुनुपर्छ।');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onload = () => {
        const maxWidth = 960;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setError('फोटो कम्प्रेस गर्न सकिएन। कृपया सानो फोटो प्रयोग गर्नुहोस्।');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        const safe = sanitizeNoticeImageUrl(compressed);
        if (!safe || safe.length > 480_000) {
          setError('फोटो अझै ठूलो भयो। कृपया कम साइजको फोटो छान्नुहोस्।');
          return;
        }
        setImageUrl(safe);
      };
      img.onerror = () => {
        const safe = sanitizeNoticeImageUrl(result);
        if (safe && safe.length <= 480_000) {
          setImageUrl(safe);
        } else {
          setError('फोटो पढ्न सकिएन। कृपया अर्को फोटो प्रयास गर्नुहोस्।');
        }
      };
      img.src = result;
    };
    reader.onerror = () => {
      setError('फोटो अपलोड गर्दा समस्या आयो।');
    };
    reader.readAsDataURL(file);
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    const cleanUrl = externalUrl.trim();

    if (!cleanTitle) {
      setError('कृपया सूचनाको शीर्षक लेख्नुहोस्।');
      return;
    }
    if (!cleanDescription) {
      setError('कृपया सूचनाको संक्षिप्त विवरण लेख्नुहोस्।');
      return;
    }
    if (cleanUrl && !sanitizeExternalUrl(cleanUrl)) {
      setError('कृपया मान्य https:// वा http:// लिङ्क मात्र राख्नुहोस्।');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onSubmit({
        title: cleanTitle,
        location: location.trim() || undefined,
        sourceType,
        postedByName: postedByName.trim() || undefined,
        externalUrl: cleanUrl || undefined,
        imageUrl: imageUrl || undefined,
        description: cleanDescription,
      });

      if (!result.ok) {
        setError(result.error || 'सूचना प्रकाशित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।');
        return;
      }

      resetForm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-notice-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div>
            <h2 id="share-notice-title" className="text-base sm:text-lg font-bold text-[#172554]">
              सूचना सेयर गर्नुहोस् (Share Saruwa Notice)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Facebook, TikTok, पालिका वेबसाइट वा सूचना पाटीमा देख्नुभएको सरुवा सूचना सबै शिक्षकलाई
              जानकारी दिनुहोस्।
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="बन्द गर्नुहोस्"
            className="w-8 h-8 rounded-lg bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 grid place-items-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 text-[#b91c1c] text-xs font-semibold rounded-lg px-3.5 py-2.5"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="share-notice-heading"
              className="block text-xs font-bold text-slate-800"
            >
              सूचनाको शीर्षक <span className="text-[#c8102e]">*</span>
            </label>
            <input
              id="share-notice-heading"
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="जस्तै: खाँदबारी नगरपालिकाको अन्तर-पालिका सरुवा सूचना"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30 focus:border-[#1e3a8a]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="share-notice-location"
                className="flex items-center gap-1 text-xs font-bold text-slate-800"
              >
                <MapPin className="w-3.5 h-3.5 text-[#c8102e]" />
                सम्बन्धित जिल्ला / पालिका
              </label>
              <input
                id="share-notice-location"
                type="text"
                maxLength={120}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="जस्तै: खाँदबारी, संखुवासभा"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30 focus:border-[#1e3a8a]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="share-notice-source"
                className="block text-xs font-bold text-slate-800"
              >
                स्रोत प्लेटफर्म <span className="text-[#c8102e]">*</span>
              </label>
              <select
                id="share-notice-source"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as NoticeSourceType)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30 focus:border-[#1e3a8a]"
              >
                {SHARE_NOTICE_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="share-notice-author"
              className="flex items-center gap-1 text-xs font-bold text-slate-800"
            >
              <User className="w-3.5 h-3.5 text-[#1e3a8a]" />
              सेयर गर्ने शिक्षकको नाम (ऐच्छिक)
            </label>
            <input
              id="share-notice-author"
              type="text"
              maxLength={100}
              value={postedByName}
              onChange={(e) => setPostedByName(e.target.value)}
              placeholder="तपाईंको नाम (खाली छोडेमा 'शिक्षक प्रयोगकर्ता' देखिनेछ)"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30 focus:border-[#1e3a8a]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="share-notice-description"
              className="block text-xs font-bold text-slate-800"
            >
              संक्षिप्त विवरण <span className="text-[#c8102e]">*</span>
            </label>
            <textarea
              id="share-notice-description"
              required
              rows={3}
              maxLength={1200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="सूचनामा उल्लेख भएको मुख्य मिति, तह, आवश्यक कागजात वा अन्य जानकारी लेख्नुहोस्..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30 focus:border-[#1e3a8a] resize-y"
            />
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
            <p className="text-xs font-bold text-slate-800">
              फोटो / स्क्रिनसट अपलोड गर्नुहोस् वा मूल पोस्ट लिङ्क राख्नुहोस् (ऐच्छिक)
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                id="share-notice-image"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleImageSelect}
                className="sr-only"
              />
              <label
                htmlFor="share-notice-image"
                className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer transition-colors"
              >
                <ImagePlus className="w-4 h-4 text-[#1e3a8a]" />
                फोटो / स्क्रिनसट छान्नुहोस् (अधिकतम २ MB)
              </label>

              {imageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#b91c1c] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  फोटो हटाउनुहोस्
                </button>
              )}
            </div>

            {imageUrl && (
              <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                <img
                  src={imageUrl}
                  alt="अपलोड गरिएको सूचनाको पूर्वावलोकन"
                  className="w-full max-h-44 object-contain mx-auto"
                />
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="share-notice-link"
                className="flex items-center gap-1 text-[11px] font-semibold text-slate-600"
              >
                <Link2 className="w-3.5 h-3.5" />
                वा मूल पोस्ट / वेबसाइट लिङ्क (https://...)
              </label>
              <input
                id="share-notice-link"
                type="url"
                maxLength={1000}
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://facebook.com/... वा https://palika.gov.np/..."
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30 focus:border-[#1e3a8a]"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              रद्द गर्नुहोस्
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 bg-[#c8102e] hover:bg-[#a50d26] disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'सेयर हुँदैछ...' : 'सूचना सेयर गर्नुहोस्'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

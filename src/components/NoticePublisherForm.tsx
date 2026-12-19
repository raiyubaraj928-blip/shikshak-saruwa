import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { NOTICE_SOURCE_TYPES } from '../data/sampleNotices';
import type { NoticeSourceType, SaruwaNotice } from '../types';
import { sanitizeExternalUrl, sanitizeNoticeImageUrl } from '../utils/url';

interface NoticePublisherFormProps {
  notices: SaruwaNotice[];
  onPublish: (notice: SaruwaNotice) => void;
  onUpdate: (notice: SaruwaNotice) => void;
  onDelete: (id: string) => void;
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Admin-only notice publisher form (ready to mount strictly inside the
 * server-authenticated Admin Dashboard for ryubaraj200@gmail.com).
 */
export function NoticePublisherForm({
  notices,
  onPublish,
  onUpdate,
  onDelete,
}: NoticePublisherFormProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState<NoticeSourceType>('पालिका वेबसाइट');
  const [imageUrl, setImageUrl] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!editingId) return;
    const found = notices.find((n) => n.id === editingId);
    if (!found) {
      setEditingId(null);
      return;
    }
    setTitle(found.title);
    setSourceType(found.sourceType);
    setImageUrl(found.imageUrl ?? '');
    setExternalUrl(found.externalUrl ?? '');
    setDescription(found.description);
    setError('');
  }, [editingId, notices]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSourceType('पालिका वेबसाइट');
    setImageUrl('');
    setExternalUrl('');
    setDescription('');
    setError('');
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/.test(file.type)) {
      setError('कृपया PNG, JPG, WebP वा GIF फोटो मात्र अपलोड गर्नुहोस्।');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('फोटोको साइज २ MB भन्दा कम हुनुपर्छ।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const safe = sanitizeNoticeImageUrl(result);
      if (safe) {
        setImageUrl(safe);
      } else {
        setError('अपलोड गरिएको फोटो सुरक्षित ढाँचामा पढ्न सकिएन।');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || !description.trim()) {
      setError('कृपया सूचनाको शीर्षक र विवरण भर्नुहोस्।');
      return;
    }

    if (externalUrl.trim() && !sanitizeExternalUrl(externalUrl)) {
      setError('कृपया मान्य https:// वा http:// लिङ्क मात्र राख्नुहोस्।');
      return;
    }

    const safeLink = sanitizeExternalUrl(externalUrl) ?? undefined;
    const safeImg = sanitizeNoticeImageUrl(imageUrl) ?? undefined;

    if (editingId) {
      const existing = notices.find((n) => n.id === editingId);
      onUpdate({
        id: editingId,
        title: title.trim(),
        sourceType,
        imageUrl: safeImg,
        externalUrl: safeLink,
        description: description.trim(),
        publishedAt: existing?.publishedAt ?? new Date().toISOString().split('T')[0],
      });
    } else {
      onPublish({
        id: `notice-${Date.now()}`,
        title: title.trim(),
        sourceType,
        imageUrl: safeImg,
        externalUrl: safeLink,
        description: description.trim(),
        publishedAt: new Date().toISOString().split('T')[0],
      });
    }
    resetForm();
  };

  const inputClass =
    'w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15';

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#172554]">
            {editingId
              ? 'सूचना सच्याउनुहोस् (Edit Notice)'
              : 'नयाँ सूचना प्रकाशन गर्नुहोस् (Publish New Notice)'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-600 hover:underline cursor-pointer"
            >
              नयाँ सूचनामा फर्कनुहोस्
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="text-xs font-medium text-[#b91c1c] bg-red-50 border border-red-200 rounded-lg px-3.5 py-2"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="notice-title"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              सूचनाको शीर्षक (Notice Title) <span className="text-[#c8102e]">*</span>
            </label>
            <input
              id="notice-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="उदा: शिक्षक पारस्परिक सरुवा सम्बन्धी सूचना"
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="notice-source"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              स्रोत प्रकार (Source Type) <span className="text-[#c8102e]">*</span>
            </label>
            <select
              id="notice-source"
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as NoticeSourceType)}
              className={`portal-select ${inputClass}`}
            >
              {NOTICE_SOURCE_TYPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="notice-url"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              बाह्य लिङ्क (Facebook / TikTok / Website URL - ऐच्छिक)
            </label>
            <input
              id="notice-url"
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://..."
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="notice-image"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              सूचनाको फोटो / स्क्रिनसट अपलोड (ऐच्छिक, अधिकतम २ MB)
            </label>
            <label
              htmlFor="notice-image"
              className="h-10 inline-flex items-center gap-2 px-3.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer w-full"
            >
              <ImagePlus className="w-4 h-4 text-[#1e3a8a] shrink-0" />
              <span className="truncate">
                {imageUrl ? 'अर्को फोटो छान्नुहोस्' : 'फोटो / स्क्रिनसट अपलोड गर्नुहोस्'}
              </span>
              <input
                id="notice-image"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleImageUpload}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {imageUrl && (
          <div className="relative inline-block border border-slate-200 rounded-lg overflow-hidden">
            <img
              src={imageUrl}
              alt="अपलोड गरिएको सूचना पूर्वावलोकन"
              className="h-28 w-auto object-cover"
            />
            <button
              type="button"
              onClick={() => setImageUrl('')}
              aria-label="फोटो हटाउनुहोस्"
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/75 text-white grid place-items-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div>
          <label
            htmlFor="notice-description"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            विवरण (Description) <span className="text-[#c8102e]">*</span>
          </label>
          <textarea
            id="notice-description"
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="सूचनाको संक्षिप्त नेपाली सारांश लेख्नुहोस्..."
            className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              रद्द गर्नुहोस्
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#c8102e] hover:bg-[#a50d26] rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {editingId ? 'सूचना अपडेट गर्नुहोस्' : 'सूचना प्रकाशन गर्नुहोस्'}
          </button>
        </div>
      </form>

      {/* Published Notices Management List */}
      <div className="space-y-2.5">
        {notices.map((notice) => (
          <div
            key={notice.id}
            className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{notice.title}</p>
              <p className="text-xs text-slate-500">
                {notice.sourceType} · {notice.publishedAt}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingId(notice.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-blue-200 bg-blue-50 text-[#1e3a8a] text-xs font-semibold cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                सच्याउनुहोस्
              </button>
              <button
                type="button"
                onClick={() => onDelete(notice.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                हटाउनुहोस्
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

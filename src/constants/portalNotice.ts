import type { SaruwaNotice } from '../types';

export const OFFICIAL_PORTAL_URL = 'https://mutual-saruwa.vercel.app/';

export const MATCH_CONSENT_LABEL =
  'मेरो नाम म्याच सूचीमा देखिन र म्याच भएका व्यक्तिसँग सम्पर्क खुल्न म सहमत छु';

export function isNetlifyHost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.toLowerCase().endsWith('.netlify.app');
}

/**
 * Returns true when a notice is a migration notice pointing to mutual-saruwa.vercel.app
 * and the current visitor is NOT on Netlify (so it stays visible on old Netlify builds
 * without cluttering Vercel).
 */
export function shouldHideMigrationNotice(notice: SaruwaNotice): boolean {
  if (isNetlifyHost()) return false;
  const hay = `${notice.title ?? ''} ${notice.externalUrl ?? ''}`.toLowerCase();
  return hay.includes('mutual-saruwa.vercel.app');
}

export const OFFICIAL_PORTAL_NOTICE: SaruwaNotice = {
  id: 'official-portal-link',
  title:
    'आधिकारिक सूचना: सबै पुराना तथा नयाँ प्रयोगकर्ताले अब https://mutual-saruwa.vercel.app/ बाट सहजै पोर्टल चलाउनुहोस्',
  sourceType: 'अन्य',
  externalUrl: OFFICIAL_PORTAL_URL,
  description:
    'सबै पुराना तथा नयाँ शिक्षक मित्रहरूलाई हार्दिक अनुरोध छ — पारस्परिक शिक्षक सरुवा सहजीकरण पोर्टलको छिटो र भरपर्दो सेवाका लागि अब सधैँ आधिकारिक ठेगाना https://mutual-saruwa.vercel.app/ प्रयोग गर्नुहोस्। तपाईंको पहिलेको Google खाताबाट लगइन गर्दा सबै पुराना विवरण, म्याच, च्याट र सूचना सुरक्षित रूपमा त्यहीँ भेटिनेछन्। सजिलो पहुँचका लागि यो लिङ्क बुकमार्क वा सेभ गरी साथी शिक्षकहरूलाई पनि सेयर गर्नुहोस्।',
  publishedAt: 'महत्त्वपूर्ण',
  isPublic: true,
};

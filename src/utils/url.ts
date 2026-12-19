/**
 * Validates that an external link uses strictly http: or https: protocol
 * to prevent javascript: or unsafe URI schemes.
 */
export function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Allows safe image sources for notice previews (https/http URLs or uploaded raster image data URLs).
 */
export function sanitizeNoticeImageUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  return sanitizeExternalUrl(trimmed);
}

/**
 * Validates that a Facebook Page URL is strictly HTTPS on facebook.com before embedding.
 */
export function sanitizeFacebookPageUrl(raw?: string): string | null {
  const valid = sanitizeExternalUrl(raw);
  if (!valid) return null;
  try {
    const parsed = new URL(valid);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'facebook.com' ||
      host === 'www.facebook.com' ||
      host === 'web.facebook.com' ||
      host === 'm.facebook.com'
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}


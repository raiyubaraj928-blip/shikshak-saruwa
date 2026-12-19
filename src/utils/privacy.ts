import { toNepaliDigits } from '../data/nepalAdminData';

export function normalizeNepalPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('977') && digits.length >= 13) {
    return digits.slice(3);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return digits.slice(1);
  }
  return digits;
}

export function maskPhoneNumber(phone: string): string {
  const digits = normalizeNepalPhone(phone);
  if (digits.length < 6) {
    return '••••••••••';
  }
  const head = digits.slice(0, 2);
  const tail = digits.slice(-2);
  const maskedMiddle = '•'.repeat(Math.max(4, digits.length - 4));
  return `${toNepaliDigits(head)}${maskedMiddle}${toNepaliDigits(tail)}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const clean = normalizeNepalPhone(phone);
  const encoded = encodeURIComponent(message);
  return `https://wa.me/977${clean}?text=${encoded}`;
}

export function buildViberUrl(phone: string): string {
  const clean = normalizeNepalPhone(phone);
  return `viber://chat?number=%2B977${clean}`;
}

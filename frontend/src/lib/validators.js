const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidGstin(value) {
  if (!value) return false;
  return GSTIN_REGEX.test(String(value).trim().toUpperCase());
}

export function isValidIfsc(value) {
  if (!value) return false;
  return IFSC_REGEX.test(String(value).trim().toUpperCase());
}

export function isValidEmail(value) {
  if (!value) return false;
  return EMAIL_REGEX.test(String(value).trim());
}

export function isValidPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

export function isPositiveNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0;
}

export function formatInvoiceNumber(prefix, sequence, paddingLength = 4) {
  const seqStr = String(Math.max(1, Number(sequence) || 1)).padStart(paddingLength, '0');
  return `${prefix}${seqStr}`;
}

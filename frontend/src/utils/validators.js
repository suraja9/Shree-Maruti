const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidGstin(value) {
  if (!value) return false;
  return GSTIN_REGEX.test(String(value).trim().toUpperCase());
}

// GST state codes: the first 2 digits of every GSTIN.
const GST_STATES = {
  '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh',
  '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh',
  '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur',
  '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal',
  '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat',
  '25': 'Daman and Diu', '26': 'Dadra and Nagar Haveli and Daman and Diu', '27': 'Maharashtra',
  '28': 'Andhra Pradesh (old)', '29': 'Karnataka', '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala',
  '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman and Nicobar Islands', '36': 'Telangana',
  '37': 'Andhra Pradesh', '38': 'Ladakh', '97': 'Other Territory',
};

// Place of supply for a registered customer is their state, e.g. "West Bengal (19)"; '' if unknown.
export function stateFromGstin(gstin) {
  const code = String(gstin || '').trim().slice(0, 2);
  return isValidGstin(gstin) && GST_STATES[code] ? `${GST_STATES[code]} (${code})` : '';
}

// Short place for display, from an address written "..., City, State - PIN":
// "Below Bank of India, Beltola Tiniali, Guwahati, Assam - 781028" -> "Guwahati, Assam".
export function placeFromAddress(address) {
  const parts = String(address || '')
    .split(/[,\n]/)
    .map((p) => p.replace(/\b\d{6}\b/, '').replace(/[\s\-–]+$/, '').trim())
    .filter(Boolean);
  const last = parts[parts.length - 1];
  if (!last) return '';
  const state = Object.values(GST_STATES).find((s) => s.toLowerCase() === last.toLowerCase());
  if (!state) return last;
  return parts.length > 1 ? `${parts[parts.length - 2]}, ${state}` : state;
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

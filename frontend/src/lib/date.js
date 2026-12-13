export function pad2(num) {
  return String(num).padStart(2, '0');
}

export function formatDateDDMMYYYY(dateInput) {
  if (!dateInput) return '';
  if (typeof dateInput === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(dateInput.trim())) {
    return dateInput.trim();
  }
  if (typeof dateInput === 'string' && /^\d{2}-\d{2}-\d{4}$/.test(dateInput.trim())) {
    return dateInput.trim().replace(/-/g, '/');
  }
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function parseDDMMYYYY(str) {
  if (!str) return new Date();
  if (str instanceof Date) return str;
  const match = String(str).trim().match(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/);
  if (match) {
    return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  }
  const isoMatch = String(str).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function toInputDateValue(ddmmyyyy) {
  if (!ddmmyyyy) return '';
  const d = parseDDMMYYYY(ddmmyyyy);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function fromInputDateValue(isoStr) {
  if (!isoStr) return '';
  const match = String(isoStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return formatDateDDMMYYYY(isoStr);
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function getMonthKey(dateInput) {
  const date = parseDDMMYYYY(dateInput);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getMonthLabel(monthKey) {
  const [year, month] = String(monthKey || '').split('-');
  const idx = Number(month) - 1;
  if (idx < 0 || idx > 11) return monthKey;
  return `${MONTH_NAMES[idx]} ${year.slice(-2)}`;
}

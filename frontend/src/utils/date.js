export function pad2(num) {
  return String(num).padStart(2, '0');
}

export function formatDateDDMMYYYY(dateInput) {
  if (!dateInput) return '';
  if (typeof dateInput === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(dateInput.trim())) {
    return dateInput.trim();
  }
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function parseDDMMYYYY(str) {
  if (!str) return new Date();
  if (str instanceof Date) return str;
  const match = String(str).trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]) - 1;
    const year = Number(match[3]);
    return new Date(year, month, day);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function getMonthKey(dateInput) {
  const date = parseDDMMYYYY(dateInput);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

// Indian financial year runs April to March: 15/02/2027 is in "2026-27".
export function getFinancialYear(dateInput) {
  const date = parseDDMMYYYY(dateInput);
  const start = date.getFullYear() - (date.getMonth() < 3 ? 1 : 0);
  return `${start}-${String(start + 1).slice(-2)}`;
}

// Report shortcuts, as { from, to } in DD/MM/YYYY: 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_FY'.
export function getPresetRange(preset, today = new Date()) {
  const y = today.getFullYear();
  const m = today.getMonth();
  const range = (from, to) => ({ from: formatDateDDMMYYYY(from), to: formatDateDDMMYYYY(to) });
  if (preset === 'LAST_MONTH') return range(new Date(y, m - 1, 1), new Date(y, m, 0));
  if (preset === 'THIS_FY') {
    const start = m < 3 ? y - 1 : y;
    return range(new Date(start, 3, 1), new Date(start + 1, 2, 31));
  }
  return range(new Date(y, m, 1), new Date(y, m + 1, 0));
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getMonthLabel(monthKey) {
  const [year, month] = String(monthKey || '').split('-');
  const idx = Number(month) - 1;
  if (idx < 0 || idx > 11) return monthKey;
  return `${MONTH_NAMES[idx]} ${year.slice(-2)}`;
}

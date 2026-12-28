/**
 * Precise integer-paise money and GST calculation helpers.
 * Avoids IEEE-754 floating point drift on currency totals.
 */

export function toPaise(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100);
  }
  const cleaned = String(value ?? '')
    .replace(/,/g, '')
    .replace(/₹/g, '')
    .trim();
  if (!cleaned) return 0;
  const match = cleaned.match(/^(-?)(\d*)(?:\.(\d*))?$/);
  if (!match) {
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? Math.round((parsed + Number.EPSILON) * 100) : 0;
  }
  const sign = match[1] === '-' ? -1 : 1;
  const whole = match[2] ? parseInt(match[2], 10) : 0;
  const fracRaw = (match[3] || '').padEnd(3, '0');
  const firstTwo = parseInt(fracRaw.slice(0, 2) || '0', 10);
  const thirdDigit = parseInt(fracRaw.slice(2, 3) || '0', 10);
  const roundedFrac = thirdDigit >= 5 ? firstTwo + 1 : firstTwo;
  return sign * (whole * 100 + roundedFrac);
}

export function fromPaise(paise) {
  return Number(((Number(paise) || 0) / 100).toFixed(2));
}

export function formatIndianNumber(numValue, decimals = 2) {
  const num = Number(numValue) || 0;
  const sign = num < 0 ? '-' : '';
  const fixed = Math.abs(num).toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');

  if (intPart.length <= 3) {
    return `${sign}${intPart}${decimals > 0 ? `.${decPart}` : ''}`;
  }

  const lastThree = intPart.slice(-3);
  const remaining = intPart.slice(0, -3);
  const grouped = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}${grouped},${lastThree}${decimals > 0 ? `.${decPart}` : ''}`;
}

export function formatINR(amountOrPaise, isPaise = false) {
  const decimalAmount = isPaise ? fromPaise(amountOrPaise) : Number(amountOrPaise) || 0;
  return `₹${formatIndianNumber(decimalAmount, 2)}`;
}

export function formatCompactINR(amount) {
  const num = Number(amount) || 0;
  if (Math.abs(num) >= 100000) {
    return `₹${(num / 100000).toFixed(2)}L`;
  }
  if (Math.abs(num) >= 1000) {
    return `₹${(num / 1000).toFixed(1)}k`;
  }
  return formatINR(num);
}

export function calculatePercentPaise(basePaise, ratePercent) {
  const safeBase = Math.round(Number(basePaise) || 0);
  const basisPoints = Math.round((Number(ratePercent) || 0) * 100);
  return Math.round((safeBase * basisPoints) / 10000);
}

export function calculateInvoiceTotals(shipments = [], taxConfig = {}, overrideTaxablePaise = null) {
  const shipmentSumPaise = shipments.reduce((sum, item) => sum + toPaise(item?.amount), 0);
  const freightPaise =
    overrideTaxablePaise !== null && overrideTaxablePaise !== undefined && shipments.length === 0
      ? Math.round(Number(overrideTaxablePaise) || 0)
      : shipmentSumPaise;

  const fuelType = taxConfig.fuelChargeType === 'PERCENT' ? 'PERCENT' : 'AMOUNT';
  const fuelEnabled =
    taxConfig.fuelChargeEnabled !== undefined
      ? Boolean(taxConfig.fuelChargeEnabled)
      : Number(taxConfig.fuelCharges ?? taxConfig.fuelChargeRate ?? 0) > 0;

  let fuelChargesPaise = 0;
  let fuelChargeRate = 0;
  if (fuelEnabled) {
    if (fuelType === 'PERCENT') {
      fuelChargeRate = Math.max(0, Number(taxConfig.fuelChargeRate ?? 0) || 0);
      fuelChargesPaise = calculatePercentPaise(freightPaise, fuelChargeRate);
    } else {
      fuelChargesPaise = Math.max(0, toPaise(taxConfig.fuelCharges ?? 0));
    }
  }

  const taxablePaise = freightPaise + fuelChargesPaise;

  const taxMode = taxConfig.taxMode || 'CGST_SGST';
  const cgstRate = taxMode === 'CGST_SGST' ? Number(taxConfig.cgstRate ?? 9) : 0;
  const sgstRate = taxMode === 'CGST_SGST' ? Number(taxConfig.sgstRate ?? 9) : 0;
  const igstRate = taxMode === 'IGST' ? Number(taxConfig.igstRate ?? 18) : 0;

  const cgstPaise = calculatePercentPaise(taxablePaise, cgstRate);
  const sgstPaise = calculatePercentPaise(taxablePaise, sgstRate);
  const igstPaise = calculatePercentPaise(taxablePaise, igstRate);

  const totalTaxPaise = cgstPaise + sgstPaise + igstPaise;
  const grandTotalPaise = taxablePaise + totalTaxPaise;

  return {
    taxMode,
    freightPaise,
    fuelChargesPaise,
    fuelChargeEnabled: fuelEnabled && fuelChargesPaise > 0,
    fuelChargeType: fuelType,
    fuelChargeRate,
    taxablePaise,
    cgstRate,
    sgstRate,
    igstRate,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalTaxPaise,
    grandTotalPaise,
    freightAmount: fromPaise(freightPaise),
    fuelCharges: fromPaise(fuelChargesPaise),
    taxableValue: fromPaise(taxablePaise),
    cgstAmount: fromPaise(cgstPaise),
    sgstAmount: fromPaise(sgstPaise),
    igstAmount: fromPaise(igstPaise),
    totalTaxAmount: fromPaise(totalTaxPaise),
    grandTotal: fromPaise(grandTotalPaise),
  };
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(n) {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o > 0 ? `${TENS[t]}-${ONES[o]}` : TENS[t];
}

function belowThousandToWords(n) {
  if (n === 0) return '';
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const parts = [];
  if (h > 0) parts.push(`${ONES[h]} Hundred`);
  if (rem > 0) parts.push(twoDigitsToWords(rem));
  return parts.join(' ');
}

function integerToIndianWords(num) {
  if (num === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(num / 10000000);
  let rem = num % 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;

  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (rem > 0) parts.push(belowThousandToWords(rem));
  return parts.join(' ');
}

export function numberToIndianWords(amount) {
  const paiseTotal = Math.max(0, toPaise(amount));
  const rupees = Math.floor(paiseTotal / 100);
  const paise = paiseTotal % 100;
  const rupeesWords = integerToIndianWords(rupees);
  if (paise > 0) {
    return `${rupeesWords} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `${rupeesWords} Only`;
}

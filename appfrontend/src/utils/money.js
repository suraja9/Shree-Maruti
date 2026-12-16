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

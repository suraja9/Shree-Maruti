import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { API_ENDPOINTS } from '../../constants/endpoints';
import { SHREE_MARUTI_LOGO_DATA_URI } from '../../constants/logoPdfDataUri';
import { getFinancialYear, getMonthKey, getMonthLabel, parseDDMMYYYY } from '../../utils/date';
import { escapeHtml } from '../../utils/invoiceHtml';
import { formatINR, fromPaise, toPaise } from '../../utils/money';
import { apiClient, getApiConnectionState } from '../api/apiClient';
import { computeDashboardSummary, isIssued, mockStore } from '../mock/mockStore';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getDashboardSummary() {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.get(API_ENDPOINTS.DASHBOARD);
    return response.data;
  }

  await sleep(200);
  return computeDashboardSummary();
}

export async function getReportsData({ fromDate = null, toDate = null } = {}) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const [revRes, taxRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.REPORTS_REVENUE, { params: { fromDate, toDate } }),
      apiClient.get(API_ENDPOINTS.REPORTS_TAX, { params: { fromDate, toDate } }),
    ]);
    return {
      ...revRes.data,
      taxSummary: taxRes.data,
    };
  }

  await sleep(200);
  const filteredInvoices = mockStore.invoices.filter((inv) => {
    if (!isIssued(inv)) return false;
    const d = parseDDMMYYYY(inv.invoiceDate);
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  });

  let taxablePaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let grandTotalPaise = 0;
  const customerMap = {};
  const yearlyMap = {};
  const monthlyMap = {};

  for (const inv of filteredInvoices) {
    const tP = inv.taxablePaise ?? toPaise(inv.taxableValue);
    const cP = inv.cgstPaise ?? toPaise(inv.cgstAmount);
    const sP = inv.sgstPaise ?? toPaise(inv.sgstAmount);
    const iP = inv.igstPaise ?? toPaise(inv.igstAmount);
    const gP = inv.grandTotalPaise ?? toPaise(inv.grandTotal);

    taxablePaise += tP;
    cgstPaise += cP;
    sgstPaise += sP;
    igstPaise += iP;
    grandTotalPaise += gP;

    const cust = inv.customerName || 'Unknown';
    if (!customerMap[cust]) {
      customerMap[cust] = { customerName: cust, revenuePaise: 0, invoiceCount: 0 };
    }
    customerMap[cust].revenuePaise += gP;
    customerMap[cust].invoiceCount += 1;

    const year = getFinancialYear(inv.invoiceDate);
    if (!yearlyMap[year]) {
      yearlyMap[year] = { year, revenuePaise: 0, invoiceCount: 0 };
    }
    yearlyMap[year].revenuePaise += gP;
    yearlyMap[year].invoiceCount += 1;

    const monthKey = getMonthKey(inv.invoiceDate);
    if (!monthlyMap[monthKey]) {
      monthlyMap[monthKey] = { monthKey, label: getMonthLabel(monthKey), revenuePaise: 0, count: 0 };
    }
    monthlyMap[monthKey].revenuePaise += gP;
    monthlyMap[monthKey].count += 1;
  }

  return {
    monthlyTrend: Object.values(monthlyMap)
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((m) => ({ ...m, revenue: fromPaise(m.revenuePaise) })),
    yearlyRevenue: Object.values(yearlyMap)
      .sort((a, b) => a.year.localeCompare(b.year))
      .map((y) => ({ ...y, revenue: fromPaise(y.revenuePaise) })),
    customerRevenue: Object.values(customerMap)
      .sort((a, b) => b.revenuePaise - a.revenuePaise)
      .map((c) => ({ ...c, revenue: fromPaise(c.revenuePaise) })),
    taxSummary: {
      invoiceCount: filteredInvoices.length,
      taxableAmount: fromPaise(taxablePaise),
      cgstAmount: fromPaise(cgstPaise),
      sgstAmount: fromPaise(sgstPaise),
      igstAmount: fromPaise(igstPaise),
      totalGstAmount: fromPaise(cgstPaise + sgstPaise + igstPaise),
      totalInvoicedAmount: fromPaise(grandTotalPaise),
    },
    invoices: filteredInvoices,
  };
}

export async function exportReportCsv(reportData) {
  const header = ['Invoice No', 'Date', 'Customer', 'Status', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'];
  const rows = (reportData.invoices || []).map((inv) => [
    inv.invoiceNumber,
    inv.invoiceDate,
    `"${String(inv.customerName || '').replace(/"/g, '""')}"`,
    inv.status,
    inv.taxableValue,
    inv.cgstAmount,
    inv.sgstAmount,
    inv.igstAmount,
    inv.grandTotal,
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');

  if (Platform.OS === 'web') {
    return { csv, exportedOnWeb: true };
  }

  const file = new File(Paths.document, `shree_maruti_invoice_report_${Date.now()}.csv`);
  if (file.exists) file.delete();
  await file.write(csv);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: 'Export Invoiced Revenue CSV (Excel compatible)',
    });
  }
  return { uri: file.uri };
}

export async function exportReportPdf(reportData, companyName = 'SHREE MARUTI') {
  const { taxSummary = {}, invoices = [] } = reportData;
  const rowsHtml = invoices
    .map(
      (inv) => `
      <tr>
        <td>${escapeHtml(inv.invoiceNumber)}</td>
        <td>${escapeHtml(inv.invoiceDate)}</td>
        <td>${escapeHtml(inv.customerName)}</td>
        <td>${escapeHtml(inv.status)}</td>
        <td style="text-align:right">${formatINR(inv.taxableValue)}</td>
        <td style="text-align:right">${formatINR(inv.totalTaxAmount)}</td>
        <td style="text-align:right">${formatINR(inv.grandTotal)}</td>
      </tr>`
    )
    .join('');

  const html = `
  <html><body style="font-family: Arial; margin: 24px; color: #1E293B;">
    <img src="${SHREE_MARUTI_LOGO_DATA_URI}" alt="Shree Maruti" style="height:48px; width:auto; display:block; margin-bottom:8px;" />
    <h2 style="color:#173B78; margin-bottom:4px;">${escapeHtml(companyName)} — Invoiced Revenue &amp; GST Summary</h2>
    <p style="color:#64748B; font-size:12px;">Note: Figures represent invoiced revenue, not confirmed cash received.</p>
    <p><strong>Invoices:</strong> ${taxSummary.invoiceCount || 0} &nbsp;|&nbsp;
       <strong>Taxable:</strong> ${formatINR(taxSummary.taxableAmount)} &nbsp;|&nbsp;
       <strong>Total GST:</strong> ${formatINR(taxSummary.totalGstAmount)} &nbsp;|&nbsp;
       <strong>Total Invoiced:</strong> ${formatINR(taxSummary.totalInvoicedAmount)}</p>
    <table style="width:100%; border-collapse:collapse; font-size:12px;">
      <thead>
        <tr style="background:#173B78; color:#fff;">
          <th style="padding:6px; text-align:left;">Invoice No</th>
          <th style="padding:6px; text-align:left;">Date</th>
          <th style="padding:6px; text-align:left;">Customer</th>
          <th style="padding:6px; text-align:left;">Status</th>
          <th style="padding:6px; text-align:right;">Taxable</th>
          <th style="padding:6px; text-align:right;">GST</th>
          <th style="padding:6px; text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </body></html>`;

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return { printedOnWeb: true };
  }

  const { uri } = await Print.printToFileAsync({
    html,
    width: 595,
    height: 842,
  });
  const dest = new File(Paths.document, `shree_maruti_revenue_report_${Date.now()}.pdf`);
  if (dest.exists) dest.delete();
  await new File(uri).copy(dest);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(dest.uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Export Financial Report PDF',
    });
  }
  return { uri: dest.uri };
}

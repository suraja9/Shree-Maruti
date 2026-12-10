import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { API_ENDPOINTS } from '../../constants/endpoints';
import { parseDDMMYYYY } from '../../utils/date';
import { buildInvoicePdfHtml } from '../../utils/invoiceHtml';
import { apiClient, getApiConnectionState, getAuthToken } from '../api/apiClient';
import {
  getNextMockInvoiceNumber,
  isIssued,
  mockStore,
  rebuildInvoiceWithTotals,
  saveLocalData,
  takeNextMockInvoiceNumber,
} from '../mock/mockStore';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Allowed status changes. A finalized invoice is never edited, only moved forward or cancelled.
const STATUS_FLOW = {
  DRAFT: ['FINALIZED'],
  FINALIZED: ['SENT', 'CANCELLED'],
  SENT: ['CANCELLED'],
};

// Preview only: the real number is given when the invoice is finalized.
export async function getNextInvoiceNumber() {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    try {
      const response = await apiClient.get(`${API_ENDPOINTS.INVOICES}/next-number`);
      return response.data?.invoiceNumber || '';
    } catch {
      return '';
    }
  }
  return getNextMockInvoiceNumber();
}

// Filtering happens on the Invoices screen.
export async function listInvoices() {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.get(API_ENDPOINTS.INVOICES);
    return response.data?.invoices || response.data || [];
  }

  await sleep(180);
  return [...mockStore.invoices].sort(
    (a, b) => parseDDMMYYYY(b.invoiceDate) - parseDDMMYYYY(a.invoiceDate)
  );
}

// Docket numbers that are already on another invoice that is not cancelled.
// shortcut: reads every invoice; with a real backend, ask the server for these dockets instead.
export async function findBilledDockets(docketNumbers, excludeInvoiceId) {
  const clean = (d) => String(d || '').trim().toUpperCase();
  const wanted = new Set(docketNumbers.map(clean).filter(Boolean));
  const invoices = await listInvoices();
  return invoices
    .filter((inv) => inv.id !== excludeInvoiceId && inv.status !== 'CANCELLED')
    .flatMap((inv) =>
      (inv.shipments || [])
        .filter((s) => wanted.has(clean(s.docketNumber)))
        .map((s) => ({ docketNumber: clean(s.docketNumber), invoiceNumber: inv.invoiceNumber || 'a draft' }))
    );
}

export async function getInvoiceById(id) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.get(`${API_ENDPOINTS.INVOICES}/${id}`);
    return response.data?.invoice || response.data;
  }

  await sleep(120);
  const found = mockStore.invoices.find((inv) => inv.id === id);
  if (!found) throw new Error('Invoice not found.');
  return found;
}

export async function createInvoice(payload) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.post(API_ENDPOINTS.INVOICES, payload);
    return response.data?.invoice || response.data;
  }

  await sleep(260);
  const now = new Date().toISOString();
  const created = rebuildInvoiceWithTotals({
    ...payload,
    invoiceNumber: payload.status === 'FINALIZED' ? takeNextMockInvoiceNumber() : '',
    id: `inv-${Date.now()}`,
    createdAt: now,
    updatedAt: now,
  });
  mockStore.invoices.unshift(created);
  await saveLocalData();
  return created;
}

export async function updateInvoice(id, payload) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.put(`${API_ENDPOINTS.INVOICES}/${id}`, payload);
    return response.data?.invoice || response.data;
  }

  await sleep(220);
  const index = mockStore.invoices.findIndex((inv) => inv.id === id);
  if (index === -1) throw new Error('Invoice not found.');
  const existing = mockStore.invoices[index];
  const now = new Date().toISOString();

  // A status change applies the status only, never other fields.
  if (payload.allowStatusTransitionOnly) {
    if (!STATUS_FLOW[existing.status]?.includes(payload.status)) {
      throw new Error(`A ${existing.status} invoice cannot be changed to ${payload.status}.`);
    }
    const updated = { ...existing, status: payload.status, updatedAt: now };
    if (payload.status === 'FINALIZED') updated.invoiceNumber = takeNextMockInvoiceNumber();
    mockStore.invoices[index] = updated;
    await saveLocalData();
    return updated;
  }

  if (existing.status !== 'DRAFT') {
    throw new Error(
      'Finalized invoices cannot be modified directly. Duplicate the invoice to issue a corrected version.'
    );
  }

  const updated = rebuildInvoiceWithTotals({
    ...existing,
    ...payload,
    invoiceNumber: payload.status === 'FINALIZED' ? takeNextMockInvoiceNumber() : '',
    updatedAt: now,
  });
  mockStore.invoices[index] = updated;
  await saveLocalData();
  return updated;
}

// Payment is tracked apart from the status: paidAt is when it was marked paid, or null.
export async function setInvoicePaid(id, paid) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.patch(`${API_ENDPOINTS.INVOICES}/${id}/payment`, { paid });
    return response.data?.invoice || response.data;
  }

  await sleep(150);
  const index = mockStore.invoices.findIndex((inv) => inv.id === id);
  if (index === -1) throw new Error('Invoice not found.');
  const existing = mockStore.invoices[index];
  if (paid && !isIssued(existing)) {
    throw new Error('Only finalized or sent invoices can be marked as paid.');
  }
  const now = new Date().toISOString();
  const updated = { ...existing, paidAt: paid ? now : null, updatedAt: now };
  mockStore.invoices[index] = updated;
  await saveLocalData();
  return updated;
}

// Only drafts can be deleted: they hold no invoice number, so no number goes missing.
export async function deleteInvoice(id) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    await apiClient.delete(`${API_ENDPOINTS.INVOICES}/${id}`);
    return;
  }

  await sleep(150);
  const index = mockStore.invoices.findIndex((inv) => inv.id === id);
  if (index === -1) throw new Error('Invoice not found.');
  if (mockStore.invoices[index].status !== 'DRAFT') {
    throw new Error('Only drafts can be deleted. Cancel a finalized invoice instead.');
  }
  mockStore.invoices.splice(index, 1);
  await saveLocalData();
}

export async function generateOrDownloadInvoicePdf(invoice, settings) {
  const safeName = `${String(invoice.invoiceNumber || `draft_${invoice.id}`).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  const { useMockMode, baseUrl } = getApiConnectionState();

  if (Platform.OS === 'web') {
    const html = buildInvoicePdfHtml(invoice, settings);
    await Print.printAsync({ html });
    return { uri: null, fileName: safeName, printedOnWeb: true };
  }

  const destFile = new File(Paths.document, safeName);

  if (!useMockMode && baseUrl) {
    const token = getAuthToken();
    const pdfUrl = `${baseUrl}${API_ENDPOINTS.INVOICES}/${invoice.id}/pdf`;
    const downloaded = await File.downloadFileAsync(pdfUrl, destFile, {
      idempotent: true,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    return { uri: downloaded.uri, file: downloaded, fileName: safeName };
  }

  const html = buildInvoicePdfHtml(invoice, settings);
  const { uri } = await Print.printToFileAsync({
    html,
    width: 595,
    height: 842,
  });
  const tempFile = new File(uri);
  if (destFile.exists) {
    destFile.delete();
  }
  await tempFile.copy(destFile);
  return { uri: destFile.uri, file: destFile, fileName: safeName };
}

export async function previewInvoicePdf(invoice, settings) {
  const result = await generateOrDownloadInvoicePdf(invoice, settings);
  if (result.printedOnWeb || !result.file) return result;

  const canPreview = await result.file.canPreview({ mimeType: 'application/pdf' });
  if (canPreview) {
    await result.file.preview({
      mimeType: 'application/pdf',
      title: `Invoice ${invoice.invoiceNumber || 'Draft'}`,
    });
    return result;
  }

  // Fallback to native share/viewer sheet if no default PDF viewer intent is bound
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(result.uri, {
      mimeType: 'application/pdf',
      dialogTitle: `View Invoice ${invoice.invoiceNumber || 'Draft'}`,
      UTI: 'com.adobe.pdf',
    });
  }
  return result;
}

export async function shareInvoicePdf(invoice, settings) {
  const result = await generateOrDownloadInvoicePdf(invoice, settings);
  if (result.printedOnWeb || !result.uri) return result;

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Native sharing is not available on this device.');
  }

  await Sharing.shareAsync(result.uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Share Invoice ${invoice.invoiceNumber || 'Draft'}`,
    UTI: 'com.adobe.pdf',
  });
  return result;
}

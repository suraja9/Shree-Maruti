import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { API_ENDPOINTS, STORAGE_KEYS } from '../../constants/endpoints';
import { getMonthKey, parseDDMMYYYY } from '../../utils/date';
import { buildInvoicePdfHtml } from '../../utils/invoiceHtml';
import { apiClient, getApiConnectionState } from '../api/apiClient';
import {
  getNextMockInvoiceNumber,
  incrementMockInvoiceSequence,
  mockStore,
  rebuildInvoiceWithTotals,
} from '../mock/mockStore';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function sendInvoiceEmail(invoice, { to, cc = '', subject = '', message = '' } = {}) {
  if (!invoice || !invoice.id) {
    throw new Error('Invoice details are missing.');
  }
  const { useMockMode } = getApiConnectionState();
  if (useMockMode) {
    throw new Error('Email sending requires live backend connection.');
  }
  const response = await apiClient.post(
    `${API_ENDPOINTS.INVOICES}/${encodeURIComponent(invoice.id)}/send-email`,
    {
      to,
      cc,
      subject,
      message,
      invoiceSnapshot: invoice,
    },
    { timeout: 25000 }
  );
  return response.data;
}

export async function getNextInvoiceNumber() {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    try {
      const response = await apiClient.get(`${API_ENDPOINTS.INVOICES}/next-number`);
      if (response.data?.invoiceNumber) {
        return response.data.invoiceNumber;
      }
    } catch {
      // Fallback to local sequence preview if endpoint unavailable
    }
  }
  return getNextMockInvoiceNumber();
}

export async function listInvoices({
  search = '',
  status = 'ALL',
  paymentStatus = 'ALL',
  monthKey = 'ALL',
  fromDate = null,
  toDate = null,
} = {}) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.get(API_ENDPOINTS.INVOICES, {
      params: { search, status, paymentStatus, monthKey, fromDate, toDate },
    });
    return response.data?.invoices || response.data || [];
  }

  await sleep(180);
  const query = search.trim().toLowerCase();

  return [...mockStore.invoices]
    .filter((inv) => {
      if (status !== 'ALL' && inv.status !== status) return false;
      if (paymentStatus !== 'ALL' && (inv.paymentStatus || 'UNPAID') !== paymentStatus) {
        return false;
      }
      if (monthKey !== 'ALL' && getMonthKey(inv.invoiceDate) !== monthKey) return false;
      if (fromDate) {
        const d = parseDDMMYYYY(inv.invoiceDate);
        if (d < fromDate) return false;
      }
      if (toDate) {
        const d = parseDDMMYYYY(inv.invoiceDate);
        if (d > toDate) return false;
      }
      if (query) {
        return (
          inv.invoiceNumber.toLowerCase().includes(query) ||
          (inv.customerName || '').toLowerCase().includes(query)
        );
      }
      return true;
    })
    .sort((a, b) => parseDDMMYYYY(b.invoiceDate) - parseDDMMYYYY(a.invoiceDate));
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
    id: `inv-${Date.now()}`,
    paymentStatus: payload.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
    paidAt: payload.paymentStatus === 'PAID' ? payload.paidAt || now : null,
    createdAt: now,
    updatedAt: now,
  });
  mockStore.invoices.unshift(created);
  if (created.invoiceNumber === getNextMockInvoiceNumber()) {
    incrementMockInvoiceSequence();
  }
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

  // Enforce controlled editing: finalized/sent invoices cannot be silently edited
  if (existing.status !== 'DRAFT' && !payload.allowStatusTransitionOnly) {
    throw new Error(
      'Finalized invoices cannot be modified directly. Duplicate the invoice to issue a corrected version.'
    );
  }

  const nextPaymentStatus =
    payload.paymentStatus !== undefined
      ? payload.paymentStatus === 'PAID'
        ? 'PAID'
        : 'UNPAID'
      : existing.paymentStatus || 'UNPAID';
  const nextPaidAt =
    nextPaymentStatus === 'PAID'
      ? payload.paidAt || existing.paidAt || new Date().toISOString()
      : null;

  const updated = rebuildInvoiceWithTotals({
    ...existing,
    ...payload,
    paymentStatus: nextPaymentStatus,
    paidAt: nextPaidAt,
    updatedAt: new Date().toISOString(),
  });
  mockStore.invoices[index] = updated;
  return updated;
}

export async function generateOrDownloadInvoicePdf(invoice, settings) {
  const safeName = `${String(invoice.invoiceNumber || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  const { useMockMode, baseUrl } = getApiConnectionState();

  if (Platform.OS === 'web') {
    const html = buildInvoicePdfHtml(invoice, settings);
    await Print.printAsync({ html });
    return { uri: null, fileName: safeName, printedOnWeb: true };
  }

  const destFile = new File(Paths.document, safeName);

  if (!useMockMode && baseUrl) {
    try {
      let token = null;
      try {
        token = await SecureStore.getItemAsync(STORAGE_KEYS.AUTH_TOKEN);
      } catch {
        token = null;
      }
      const pdfUrl = `${baseUrl}${API_ENDPOINTS.INVOICES}/${invoice.id}/pdf`;
      const downloaded = await File.downloadFileAsync(pdfUrl, destFile, {
        idempotent: true,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (downloaded?.exists && downloaded.status === 200) {
        return { uri: downloaded.uri, file: downloaded, fileName: safeName };
      }
    } catch {
      // Fall back to local Shree Maruti HTML-to-PDF rendering when remote /pdf is unavailable
    }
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
      title: `Invoice ${invoice.invoiceNumber}`,
    });
    return result;
  }

  // Fallback to native share/viewer sheet if no default PDF viewer intent is bound
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(result.uri, {
      mimeType: 'application/pdf',
      dialogTitle: `View Invoice ${invoice.invoiceNumber}`,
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
    dialogTitle: `Share Invoice ${invoice.invoiceNumber}`,
    UTI: 'com.adobe.pdf',
  });
  return result;
}

import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { API_ENDPOINTS, STORAGE_KEYS } from '../../constants/endpoints';
import { numberToIndianWords } from '../../utils/money';
import { buildMoneyReceiptPdfHtml } from '../../utils/receiptHtml';
import { formatInvoiceNumber } from '../../utils/validators';
import { apiClient, getApiConnectionState } from '../api/apiClient';
import { mockStore } from '../mock/mockStore';

if (!Array.isArray(mockStore.receipts)) {
  mockStore.receipts = [];
}

export async function getNextReceiptNumber() {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    try {
      const response = await apiClient.get(`${API_ENDPOINTS.RECEIPTS}/next-number`);
      if (response.data?.receiptNumber) {
        return response.data.receiptNumber;
      }
    } catch {
      // Fallback to local sequence config
    }
  }
  const cfg = mockStore.settings?.receipt || {};
  return formatInvoiceNumber(
    cfg.prefix ?? '',
    cfg.nextSequence ?? 16,
    cfg.paddingLength ?? 3
  );
}

export async function listReceipts({ search = '', mode = 'ALL' } = {}) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.get(API_ENDPOINTS.RECEIPTS, {
      params: { search, mode },
    });
    return response.data?.receipts || response.data || [];
  }

  const q = search.trim().toLowerCase();
  return mockStore.receipts.filter((r) => {
    if (mode !== 'ALL' && r.paymentMode !== mode) return false;
    if (!q) return true;
    return (
      String(r.receiptNumber || '').toLowerCase().includes(q) ||
      String(r.receivedFrom || '').toLowerCase().includes(q) ||
      String(r.towards || '').toLowerCase().includes(q) ||
      String(r.referenceNo || '').toLowerCase().includes(q)
    );
  });
}

export async function getReceiptById(id) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.get(
      `${API_ENDPOINTS.RECEIPTS}/${encodeURIComponent(id)}`
    );
    return response.data?.receipt || response.data;
  }
  return mockStore.receipts.find((r) => r.id === id) || null;
}

export async function createReceipt(payload) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.post(API_ENDPOINTS.RECEIPTS, payload);
    return response.data?.receipt || response.data;
  }

  const amt = Number(payload.amount) || 0;
  const created = {
    ...payload,
    id: payload.id || `rcpt-${Date.now()}`,
    amount: Number(amt.toFixed(2)),
    amountInWords: payload.amountInWords || numberToIndianWords(amt),
    createdAt: new Date().toISOString(),
  };
  mockStore.receipts.unshift(created);
  if (mockStore.settings?.receipt) {
    mockStore.settings.receipt.nextSequence =
      Number(mockStore.settings.receipt.nextSequence || 16) + 1;
  }
  return created;
}

export async function updateReceipt(id, payload) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.put(
      `${API_ENDPOINTS.RECEIPTS}/${encodeURIComponent(id)}`,
      payload
    );
    return response.data?.receipt || response.data;
  }

  const idx = mockStore.receipts.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Money receipt not found.');
  const updated = {
    ...mockStore.receipts[idx],
    ...payload,
    updatedAt: new Date().toISOString(),
  };
  mockStore.receipts[idx] = updated;
  return updated;
}

export async function deleteReceipt(id) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.delete(
      `${API_ENDPOINTS.RECEIPTS}/${encodeURIComponent(id)}`
    );
    return response.data;
  }
  mockStore.receipts = mockStore.receipts.filter((r) => r.id !== id);
  return { ok: true };
}

export async function sendReceiptEmail(
  receipt,
  { to, cc = '', subject = '', message = '' } = {}
) {
  if (!receipt || !receipt.id) {
    throw new Error('Money receipt details are missing.');
  }
  const { useMockMode } = getApiConnectionState();
  if (useMockMode) {
    throw new Error('Email sending requires live backend connection.');
  }
  const response = await apiClient.post(
    `${API_ENDPOINTS.RECEIPTS}/${encodeURIComponent(receipt.id)}/send-email`,
    {
      to,
      cc,
      subject,
      message,
      receiptSnapshot: receipt,
    },
    { timeout: 25000 }
  );
  return response.data;
}

export async function generateOrDownloadReceiptPdf(receipt, settings) {
  const safeName = `Money_Receipt_${String(receipt.receiptNumber || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  const { useMockMode, baseUrl } = getApiConnectionState();

  if (Platform.OS === 'web') {
    const html = buildMoneyReceiptPdfHtml(receipt, settings);
    await Print.printAsync({ html });
    return { uri: null, fileName: safeName, printedOnWeb: true };
  }

  const destFile = new File(Paths.document, safeName);

  if (!useMockMode && baseUrl && receipt.id) {
    try {
      let token = null;
      try {
        token = await SecureStore.getItemAsync(STORAGE_KEYS.AUTH_TOKEN);
      } catch {
        token = null;
      }
      const pdfUrl = `${baseUrl}${API_ENDPOINTS.RECEIPTS}/${encodeURIComponent(receipt.id)}/pdf`;
      const downloaded = await File.downloadFileAsync(pdfUrl, destFile, {
        idempotent: true,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (downloaded?.exists && downloaded.status === 200) {
        return { uri: downloaded.uri, file: downloaded, fileName: safeName };
      }
    } catch {
      // Fallback to local HTML-to-PDF rendering
    }
  }

  const html = buildMoneyReceiptPdfHtml(receipt, settings);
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

export async function previewReceiptPdf(receipt, settings) {
  const result = await generateOrDownloadReceiptPdf(receipt, settings);
  if (result.printedOnWeb || !result.file) return result;

  const canPreview = await result.file.canPreview({ mimeType: 'application/pdf' });
  if (canPreview) {
    await result.file.preview({
      mimeType: 'application/pdf',
      title: `Money Receipt ${receipt.receiptNumber}`,
    });
    return result;
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(result.uri, {
      mimeType: 'application/pdf',
      dialogTitle: `View Money Receipt ${receipt.receiptNumber}`,
      UTI: 'com.adobe.pdf',
    });
  }
  return result;
}

export async function shareReceiptPdf(receipt, settings) {
  const result = await generateOrDownloadReceiptPdf(receipt, settings);
  if (result.printedOnWeb || !result.uri) return result;

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Native sharing is not available on this device.');
  }

  await Sharing.shareAsync(result.uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Share Money Receipt ${receipt.receiptNumber}`,
    UTI: 'com.adobe.pdf',
  });
  return result;
}

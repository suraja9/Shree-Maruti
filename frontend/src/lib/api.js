const PROD_API_URL = 'https://perky-cyan-tiger-71.hostingersite.com';

export function getDefaultApiUrl() {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  return (configured || PROD_API_URL).replace(/\/+$/, '');
}

async function requestJson(baseUrl, path, options = {}) {
  const cleanBase = (baseUrl || getDefaultApiUrl()).trim().replace(/\/+$/, '');
  const controller = new AbortController();
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 8000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${cleanBase}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `HTTP ${response.status}`);
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(`Request timed out reaching ${cleanBase}`);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function fetchHealth(baseUrl) {
  return requestJson(baseUrl, '/api/health');
}

/* ---------------- V1 MONGODB BACKEND API ---------------- */
export function fetchV1Settings(baseUrl) {
  return requestJson(baseUrl, '/api/v1/settings');
}

export function updateV1Settings(baseUrl, payload) {
  return requestJson(baseUrl, '/api/v1/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function fetchV1Customers(baseUrl) {
  return requestJson(baseUrl, '/api/v1/customers');
}

export function createV1Customer(baseUrl, payload) {
  return requestJson(baseUrl, '/api/v1/customers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateV1Customer(baseUrl, id, payload) {
  return requestJson(baseUrl, `/api/v1/customers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function fetchV1Invoices(baseUrl) {
  return requestJson(baseUrl, '/api/v1/invoices');
}

export function createV1Invoice(baseUrl, payload) {
  return requestJson(baseUrl, '/api/v1/invoices', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateV1Invoice(baseUrl, id, payload) {
  return requestJson(baseUrl, `/api/v1/invoices/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function sendV1InvoiceEmail(baseUrl, id, payload) {
  return requestJson(baseUrl, `/api/v1/invoices/${encodeURIComponent(id)}/send-email`, {
    method: 'POST',
    timeoutMs: 25000,
    body: JSON.stringify(payload),
  });
}

export function fetchV1LedgerPayments(baseUrl) {
  return requestJson(baseUrl, '/api/v1/ledger/payments');
}

export function createV1LedgerPayment(baseUrl, payload) {
  return requestJson(baseUrl, '/api/v1/ledger/payments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteV1LedgerPayment(baseUrl, id) {
  return requestJson(baseUrl, `/api/v1/ledger/payments/${id}`, {
    method: 'DELETE',
  });
}

export function fetchV1Receipts(baseUrl) {
  return requestJson(baseUrl, '/api/v1/receipts');
}

export function fetchV1NextReceiptNumber(baseUrl) {
  return requestJson(baseUrl, '/api/v1/receipts/next-number');
}

export function createV1Receipt(baseUrl, payload) {
  return requestJson(baseUrl, '/api/v1/receipts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateV1Receipt(baseUrl, id, payload) {
  return requestJson(baseUrl, `/api/v1/receipts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteV1Receipt(baseUrl, id) {
  return requestJson(baseUrl, `/api/v1/receipts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function sendV1ReceiptEmail(baseUrl, id, payload) {
  return requestJson(baseUrl, `/api/v1/receipts/${encodeURIComponent(id)}/send-email`, {
    method: 'POST',
    timeoutMs: 25000,
    body: JSON.stringify(payload),
  });
}

export function getV1ReceiptPdfUrl(baseUrl, id) {
  const cleanBase = (baseUrl || getDefaultApiUrl()).trim().replace(/\/+$/, '');
  return `${cleanBase}/api/v1/receipts/${encodeURIComponent(id)}/pdf`;
}

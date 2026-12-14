export function getDefaultApiUrl() {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  return (configured || 'http://localhost:3000').replace(/\/+$/, '');
}

async function requestJson(baseUrl, path, options = {}) {
  const cleanBase = (baseUrl || getDefaultApiUrl()).trim().replace(/\/+$/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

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

export function fetchItems(baseUrl) {
  return requestJson(baseUrl, '/api/items');
}

export function createItem(baseUrl, title) {
  return requestJson(baseUrl, '/api/items', {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
}

export function deleteItem(baseUrl, id) {
  return requestJson(baseUrl, `/api/items/${id}`, {
    method: 'DELETE',
  });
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

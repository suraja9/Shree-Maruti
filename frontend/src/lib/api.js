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

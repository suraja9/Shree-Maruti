import { API_ENDPOINTS } from '../../constants/endpoints';
import { apiClient, getApiConnectionState } from '../api/apiClient';
import { mockStore, saveLocalData } from '../mock/mockStore';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function listCustomers({ includeInactive = true } = {}) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.get(API_ENDPOINTS.CUSTOMERS, {
      params: { includeInactive },
    });
    return response.data?.customers || response.data || [];
  }

  await sleep(180);
  return mockStore.customers.filter((c) => includeInactive || c.isActive);
}

export async function createCustomer(payload) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.post(API_ENDPOINTS.CUSTOMERS, payload);
    return response.data?.customer || response.data;
  }

  await sleep(220);
  const created = {
    ...payload,
    id: `cust-${Date.now()}`,
    isActive: payload.isActive ?? true,
    createdAt: new Date().toISOString(),
  };
  mockStore.customers.unshift(created);
  await saveLocalData();
  return created;
}

export async function updateCustomer(id, payload) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.put(`${API_ENDPOINTS.CUSTOMERS}/${id}`, payload);
    return response.data?.customer || response.data;
  }

  await sleep(200);
  const index = mockStore.customers.findIndex((c) => c.id === id);
  if (index === -1) {
    throw new Error('Customer not found.');
  }
  const updated = {
    ...mockStore.customers[index],
    ...payload,
    updatedAt: new Date().toISOString(),
  };
  mockStore.customers[index] = updated;
  await saveLocalData();
  return updated;
}

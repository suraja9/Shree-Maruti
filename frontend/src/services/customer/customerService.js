import { customerFromRow, customerToRow } from '../api/rows';
import { fetchAll, must, supabase } from '../api/supabase';
import { mockStore, saveLocalData } from '../mock/mockStore';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function listCustomers({ includeInactive = true } = {}) {
  const all = supabase
    ? (await fetchAll('customers', 'created_at')).map(customerFromRow)
    : (await sleep(180), mockStore.customers);
  return all.filter((c) => includeInactive || c.isActive);
}

export async function createCustomer(payload) {
  if (supabase) {
    return customerFromRow(must(await supabase.from('customers').insert(customerToRow(payload)).select().single()));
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
  if (supabase) {
    const rows = must(await supabase.from('customers').update(customerToRow(payload)).eq('id', id).select());
    if (!rows.length) throw new Error('Customer not found.');
    return customerFromRow(rows[0]);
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

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { must, readableError, supabase } from '../api/supabase';
import { listCustomers } from '../customer/customerService';
import { listInvoices } from '../invoice/invoiceService';
import { getBackupText, mockStore, saveLocalData } from '../mock/mockStore';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getSettings() {
  if (supabase) {
    return must(await supabase.from('settings').select('company, bank, invoice').eq('id', 1).single());
  }

  await sleep(150);
  return JSON.parse(JSON.stringify(mockStore.settings));
}

export async function updateSettings(updatedSettings) {
  if (supabase) {
    const { company, bank, invoice } = updatedSettings;
    const { data, error } = await supabase
      .from('settings')
      .update({ company, bank, invoice })
      .eq('id', 1)
      .select('company, bank, invoice');
    if (error) throw new Error(readableError(error));
    if (!data.length) throw new Error('Only the owner can change settings.');
    return data[0];
  }

  await sleep(200);
  mockStore.settings = {
    ...mockStore.settings,
    ...updatedSettings,
    company: { ...mockStore.settings.company, ...(updatedSettings.company || {}) },
    bank: { ...mockStore.settings.bank, ...(updatedSettings.bank || {}) },
    invoice: { ...mockStore.settings.invoice, ...(updatedSettings.invoice || {}) },
  };
  await saveLocalData();
  return JSON.parse(JSON.stringify(mockStore.settings));
}

// Shares one file holding all invoices, customers and settings (Supabase's free plan keeps no backups).
export async function shareBackup() {
  const text = supabase
    ? JSON.stringify(
        {
          app: 'shree-maruti',
          savedAt: new Date().toISOString(),
          settings: await getSettings(),
          customers: await listCustomers(),
          invoices: await listInvoices(),
        },
        null,
        2
      )
    : getBackupText();
  const name = `shree-maruti-backup-${new Date().toISOString().slice(0, 10)}.json`;
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = name;
    link.click();
    return;
  }
  const file = new File(Paths.cache, name);
  file.writeSync(text);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Save a backup of all invoices and customers',
  });
}

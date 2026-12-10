import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { File, Paths } from 'expo-file-system';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

// The login session is kept in a file in the app's private storage (browser storage on web).
const sessionFile = (name) => new File(Paths.document, `${name}.json`);
const fileStorage = {
  getItem: (name) => (sessionFile(name).exists ? sessionFile(name).textSync() : null),
  setItem: (name, value) => sessionFile(name).writeSync(value),
  removeItem: (name) => sessionFile(name).exists && sessionFile(name).delete(),
};

// Without these two settings (see eas.json) the app keeps its data on this phone only.
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: Platform.OS === 'web' ? undefined : fileStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

// Keep the login fresh only while the app is open, as Supabase advises for phones.
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) =>
    state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh()
  );
}

export function readableError(error) {
  const message = error?.message || String(error);
  if (/failed to fetch|network request failed|network error/i.test(message)) {
    return 'No internet connection. Check the connection and try again.';
  }
  return message;
}

// Supabase answers { data, error }: return the data, or throw an error people can read.
export function must({ data, error }) {
  if (error) throw new Error(readableError(error));
  return data;
}

// Every row of a table. Supabase sends at most 1000 rows per request, so read page by page.
// shortcut: the app reads all invoices for lists and reports; move totals into SQL views past ~20,000 invoices.
export async function fetchAll(table, orderColumn) {
  const rows = [];
  for (;;) {
    const page = must(
      await supabase
        .from(table)
        .select('*')
        .order(orderColumn, { ascending: false })
        .order('id')
        .range(rows.length, rows.length + 999)
    );
    rows.push(...page);
    if (page.length === 0) return rows;
  }
}

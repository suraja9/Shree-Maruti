// Node loader so tests can run app service code outside a phone:
// replaces phone-only modules with small fakes and resolves imports written without ".js".
const SRC = new URL('../src/', import.meta.url).href;

const STUBS = {
  'react-native': 'export const Platform = { OS: "android" };',
  'expo-print':
    'export const printAsync = async () => {}; export const printToFileAsync = async (o) => { globalThis.lastHtml = o.html; return { uri: "" }; };',
  'expo-sharing': 'export const isAvailableAsync = async () => false; export const shareAsync = async () => {};',
  'expo-file-system':
    'export class File { exists = false; uri = ""; async copy() {} delete() {} async write() {} }; export const Paths = {};',
  'expo-secure-store':
    'const s = new Map(); export const setItemAsync = async (k, v) => s.set(k, v); export const getItemAsync = async (k) => s.get(k) ?? null; export const deleteItemAsync = async (k) => s.delete(k);',
  axios: 'export default { create: () => ({ interceptors: { request: { use() {} }, response: { use() {} } } }) };',
};

export async function resolve(specifier, context, next) {
  if (specifier in STUBS) {
    return { url: 'data:text/javascript,' + encodeURIComponent(STUBS[specifier]), shortCircuit: true };
  }
  if (specifier.startsWith('.') && !/\.\w+$/.test(specifier)) return next(specifier + '.js', context);
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url.startsWith(SRC)) {
    return { ...(await next(url, { ...context, format: 'module' })), format: 'module', shortCircuit: true };
  }
  return next(url, context);
}

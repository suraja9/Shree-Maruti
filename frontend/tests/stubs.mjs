// Node loader so tests can run app service code outside a phone:
// replaces phone-only modules with small fakes and resolves imports written without ".js".
const SRC = new URL('../src/', import.meta.url).href;

const STUBS = {
  'react-native': 'export const Platform = { OS: "android" };',
  'expo-print':
    'export const printAsync = async () => {}; export const printToFileAsync = async (o) => { globalThis.lastHtml = o.html; return { uri: "" }; };',
  'expo-sharing': 'export const isAvailableAsync = async () => false; export const shareAsync = async () => {};',
  // Files live in a Map (globalThis.fakeDisk), so tests can check what the app saved.
  'expo-file-system': `const disk = (globalThis.fakeDisk ??= new Map());
    export class File {
      constructor(...parts) { this.name = parts.map((p) => p?.name ?? p).join('/'); this.uri = ''; }
      get exists() { return disk.has(this.name); }
      textSync() { return disk.get(this.name); }
      writeSync(text) { disk.set(this.name, text); }
      async write(text) { disk.set(this.name, text); }
      async move(to) { disk.set(to.name, disk.get(this.name)); disk.delete(this.name); this.name = to.name; }
      async copy() {}
      delete() { disk.delete(this.name); }
    }
    export const Paths = { document: 'doc', cache: 'cache' };`,
  // Tests set globalThis.phoneLockLevel (0 = no screen lock) and globalThis.phoneLockPasses.
  'expo-local-authentication':
    'export const SecurityLevel = { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 }; export const getEnrolledLevelAsync = async () => globalThis.phoneLockLevel ?? 1; export const authenticateAsync = async () => ({ success: globalThis.phoneLockPasses ?? true });',
  'expo-secure-store':
    'const s = new Map(); export const setItemAsync = async (k, v) => s.set(k, v); export const getItemAsync = async (k) => s.get(k) ?? null; export const deleteItemAsync = async (k) => s.delete(k);',
  // The response error handler is kept in globalThis.axiosOnError so tests can feed it replies.
  axios:
    'export default { create: () => ({ interceptors: { request: { use() {} }, response: { use(ok, fail) { globalThis.axiosOnError = fail; } } } }) };',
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

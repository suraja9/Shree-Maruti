// Who can open the app and change sensitive settings.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

register('./stubs.mjs', import.meta.url);
const load = (path) => import(new URL(`../src/${path}`, import.meta.url).href);
const { confirmWithPhoneLock } = await load('services/auth/phoneLock.js');

test('the phone screen lock must exist and be passed', async () => {
  globalThis.phoneLockLevel = 0; // phone has no PIN, pattern or fingerprint
  assert.deepEqual(await confirmWithPhoneLock('Unlock'), { ok: false, noLock: true });

  globalThis.phoneLockLevel = 1;
  globalThis.phoneLockPasses = false; // wrong PIN or cancelled
  assert.deepEqual(await confirmWithPhoneLock('Unlock'), { ok: false });

  globalThis.phoneLockPasses = true;
  assert.deepEqual(await confirmWithPhoneLock('Unlock'), { ok: true });
});

test('without Supabase nothing pretends to check a password: demo in development, nobody in a release build', async () => {
  const auth = await load('services/auth/authService.js');
  assert.equal(auth.signInMode(), 'demo');
  assert.equal((await auth.login({ rememberMe: true })).user.name, 'Demo');

  globalThis.__DEV__ = false; // a release (APK) build without the Supabase keys
  try {
    assert.equal(auth.signInMode(), 'not-connected');
    await assert.rejects(
      auth.login({ identifier: 'anyone@example.com', password: 'anything', rememberMe: true }),
      /not connected/
    );
    assert.equal(await auth.restoreSession(), null, 'a remembered demo user does not get in either');
  } finally {
    delete globalThis.__DEV__;
  }
});

test('offline, Change Password never claims a change that did not happen', async () => {
  const auth = await load('services/auth/authService.js');
  await assert.rejects(
    auth.changePassword({ currentPassword: 'old123', newPassword: 'new1234' }),
    /no account password/
  );
});

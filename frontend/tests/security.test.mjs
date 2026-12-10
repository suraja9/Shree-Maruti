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

test('offline, Change Password never claims a change that did not happen', async () => {
  const auth = await load('services/auth/authService.js');
  await assert.rejects(
    auth.changePassword({ currentPassword: 'old123', newPassword: 'new1234' }),
    /no account password/
  );
});

test('a wrong password does not end the session; a rejected token does', async () => {
  const api = await load('services/api/apiClient.js');
  let loggedOut = 0;
  api.setUnauthorizedHandler(() => (loggedOut += 1));
  const reply401 = (headers) =>
    globalThis
      .axiosOnError({ response: { status: 401, data: { message: 'Wrong password' } }, config: { headers } })
      .catch((e) => e.message);

  assert.equal(await reply401({}), 'Wrong password', 'the login request carries no token');
  assert.equal(loggedOut, 0);
  await reply401({ Authorization: 'Bearer expired' });
  assert.equal(loggedOut, 1);
});

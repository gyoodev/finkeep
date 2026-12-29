import test from 'node:test';
import assert from 'node:assert/strict';
import { getAuth } from 'firebase-admin/auth';
import { initializeFirebase } from '../src/app/firebase-admin';
import { POST } from '../src/app/api/ultra/route';

test('Ultra API checks the authenticated tier and only reads the caller’s private vault', async t => {
  const { db, app } = initializeFirebase();
  const id = 'a'.repeat(20);
  const request = (authenticated = true) => POST(new Request('https://example.test/api/ultra', {
    method: 'POST',
    headers: authenticated ? { Authorization: 'Bearer test' } : {},
    body: JSON.stringify({ action: 'download', id, uid: 'another-user' }),
  }));
  assert.equal((await request(false)).status, 401);
  t.mock.method(getAuth(app), 'verifyIdToken', async () => ({ uid: 'buyer' }));
  let subscription = { plan: 'pro', status: 'active', expiresAt: '2099-01-01' };
  t.mock.method(db, 'getAll', async () => [{ data: () => ({ role: 'user' }) }, { data: () => subscription }]);
  const ref = db.doc(`ultraPrivate/buyer/files/${id}`);
  const read = t.mock.method(Object.getPrototypeOf(ref), 'get', async function (this: typeof ref) {
    assert.equal(this.path, ref.path);
    return { data: () => ({ bytes: Buffer.from('%PDF-1.6'), extension: 'pdf' }) };
  });
  assert.equal((await request()).status, 403);
  subscription = { ...subscription, plan: 'ultra', expiresAt: '2000-01-01' };
  assert.equal((await request()).status, 403);
  assert.equal(read.mock.callCount(), 0);
  subscription.expiresAt = '2099-01-01';
  const response = await request();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.match(response.headers.get('Content-Disposition') ?? '', /^attachment/);
  assert.equal(await response.text(), '%PDF-1.6');
  assert.equal(read.mock.callCount(), 1);
});

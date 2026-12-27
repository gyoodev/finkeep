import test from 'node:test';
import assert from 'node:assert/strict';
import { parseServiceAccount } from '../src/lib/firebase-service-account';

const account = {
  project_id: 'demo-test',
  client_email: 'test@example.com',
  private_key: '-----BEGIN PRIVATE KEY-----\nexample\n-----END PRIVATE KEY-----\n',
};

test('Firebase credentials survive common hosting environment encodings', () => {
  const json = JSON.stringify(account);
  for (const raw of [
    json,
    JSON.stringify(json),
    `'${json}'`,
    `"${json}"`,
    json.replace(/"/g, '\\"'),
    json.replace(/\\n/g, '\\\\n'),
    JSON.stringify(account, null, 2).replace(/\\n/g, '\n'),
    Buffer.from(json).toString('base64'),
  ]) {
    assert.deepEqual(parseServiceAccount(raw), {
      projectId: account.project_id,
      clientEmail: account.client_email,
      privateKey: account.private_key,
    });
  }
});

test('invalid or incomplete Firebase credentials are rejected', () => {
  assert.throws(() => parseServiceAccount('broken json'));
  assert.throws(() => parseServiceAccount(JSON.stringify({ ...account, private_key: '' })));
});

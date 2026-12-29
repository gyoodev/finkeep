import type { ServiceAccount } from 'firebase-admin/app';

/** Firebase's PEM parser accepts flattened keys that Node's OAuth signer rejects. */
export function normalizePrivateKey(raw: string) {
  const text = raw.replace(/\\+r\\+n|\\+[rn]/g, '\n').trim();
  const pem = /^-----BEGIN (RSA PRIVATE KEY|PRIVATE KEY)-----([\s\S]+?)-----END \1-----$/.exec(text);
  if (!pem) throw new Error('Invalid Firebase private key envelope.');
  const body = pem[2].replace(/\s/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body)) throw new Error('Invalid Firebase private key encoding.');
  return `-----BEGIN ${pem[1]}-----\n${body.match(/.{1,64}/g)!.join('\n')}\n-----END ${pem[1]}-----\n`;
}

/** Hosting dashboards may quote the JSON or expand PEM newlines when saving it. */
export function parseServiceAccount(raw: string, fallbackProject?: string): ServiceAccount {
  let text = raw.trim();
  if (text.startsWith("'") && text.endsWith("'")) text = text.slice(1, -1).trim();
  if (/^[A-Za-z0-9+/=_-]+$/.test(text))
    text = Buffer.from(text, 'base64').toString('utf8').trim();
  if (text.startsWith('"') && text.endsWith('"')) {
    try {
      text = JSON.parse(text);
    } catch {
      text = text.slice(1, -1);
    }
  }
  if (/^\{\s*\\"/.test(text)) text = text.replace(/\\"/g, '"');
  // Repair literal line breaks only inside JSON strings, preserving formatted JSON.
  const parsed = JSON.parse(text.replace(/"(?:\\.|[^"\\])*"/g, value =>
    value.replace(/\r?\n/g, '\\n'),
  ));
  const projectId = parsed?.project_id ?? parsed?.projectId ?? fallbackProject;
  const clientEmail = parsed?.client_email ?? parsed?.clientEmail;
  const privateKey = parsed?.private_key ?? parsed?.privateKey;
  if (![projectId, clientEmail, privateKey].every(value => typeof value === 'string' && value.trim()))
    throw new Error('Missing Firebase service account fields.');
  return {
    projectId: projectId.trim(),
    clientEmail: clientEmail.trim(),
    privateKey: normalizePrivateKey(privateKey),
  };
}

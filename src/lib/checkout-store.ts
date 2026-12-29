import type { App } from 'firebase-admin/app';

type Data = Record<string, unknown>;
type Ref = { path: string; get(): Promise<{ data(): Data | undefined }> };
type Transaction = {
  get(ref: Ref): ReturnType<Ref['get']>;
  set(ref: Ref, data: Data): void;
};
export interface CheckoutStore {
  collection(name: string): { doc(id: string): Ref };
  runTransaction(work: (tx: Transaction) => Promise<void>): Promise<void>;
}

type Field = {
  nullValue?: null; stringValue?: string; booleanValue?: boolean;
  integerValue?: string; doubleValue?: number; timestampValue?: string;
  arrayValue?: { values?: Field[] };
};
type Document = { fields?: Record<string, Field>; updateTime: string };

function decode(field: Field): unknown {
  if (field.arrayValue) return (field.arrayValue.values ?? []).map(decode);
  if (field.integerValue !== undefined) return Number(field.integerValue);
  return field.stringValue ?? field.booleanValue ?? field.doubleValue ?? field.timestampValue ?? null;
}

function encode(value: unknown): Field {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number' && Number.isFinite(value))
    return Number.isSafeInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  throw new Error('Unsupported checkout field.');
}

export class StoreError extends Error {
  constructor(readonly code: number, readonly reason: string, readonly operation: string) {
    super(`Firestore HTTP ${code}: ${reason}`);
  }
}

// Never expose upstream messages, document paths, token contents or request headers.
function classify(error: unknown) {
  const cause = error instanceof Error ? error.cause : undefined;
  const code = [cause, error].map(e => e && typeof e === 'object' && 'code' in e ? e.code : '').find(Boolean);
  if (typeof code === 'string' && /^(ENOTFOUND|EAI_AGAIN|ECONNRESET|ETIMEDOUT|ECONNREFUSED|ERR_OSSL_UNSUPPORTED|ERR_INVALID_ARG_TYPE|MODULE_NOT_FOUND|UND_ERR_CONNECT_TIMEOUT)$/.test(code))
    return code;
  if (!(error instanceof Error)) return 'UNKNOWN';
  if (/invalid_grant/i.test(error.message)) return 'INVALID_GRANT';
  if (/private key|asymmetric key|secretOrPrivateKey|PEM routines/i.test(error.message)) return 'INVALID_KEY';
  if (/default credentials/i.test(error.message)) return 'MISSING_CREDENTIALS';
  if (/timed? ?out|timeout/i.test(error.message) || error.name === 'TimeoutError') return 'TIMEOUT';
  if (error instanceof SyntaxError) return 'INVALID_JSON';
  if (error instanceof TypeError) return 'TYPE_ERROR';
  return 'UNKNOWN';
}

export function checkoutDiagnostic(error: unknown) {
  const revision = process.env.VERCEL_GIT_COMMIT_SHA;
  const build = revision && /^[a-f0-9]{40}$/i.test(revision) ? revision.slice(0, 7) : 'https-v2';
  const detail = error instanceof StoreError
    ? `${error.operation}:${error.code}:${error.reason}`
    : `runtime:${classify(error)}`;
  return `${build}:${detail}`;
}

/** Server-only, scoped to the flat records written by checkout. */
export function checkoutStore(app: App) {
  const { projectId, credential } = app.options;
  if (!projectId || !credential) throw new StoreError(401, !projectId ? 'NO_PROJECT' : 'NO_CREDENTIAL', 'config');
  const root = `projects/${projectId}/databases/(default)/documents`;
  let token: string | undefined;

  async function request(suffix: string, body?: object) {
    try {
      // The Admin SDK can throw synchronously while signing the OAuth assertion.
      token ??= (await credential!.getAccessToken()).access_token;
    } catch (error) {
      throw new StoreError(401, classify(error), 'oauth');
    }
    if (!token) throw new StoreError(401, 'EMPTY_TOKEN', 'oauth');
    const operation = body ? 'commit' : suffix.startsWith('/subscriptions/') ? 'subscription'
      : suffix.startsWith('/quotas/') ? 'quota' : 'document';
    let response: Response | undefined;
    try {
      response = await fetch(`https://firestore.googleapis.com/v1/${root}${suffix}`, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000),
      });
      const result = await response.json();
      if (!response.ok) {
        const status = result?.error?.status;
        const known = ['NOT_FOUND', 'UNAUTHENTICATED', 'PERMISSION_DENIED', 'INVALID_ARGUMENT',
          'RESOURCE_EXHAUSTED', 'UNAVAILABLE', 'ABORTED', 'ALREADY_EXISTS', 'FAILED_PRECONDITION', 'DEADLINE_EXCEEDED'];
        throw new StoreError(response.status, known.includes(status) ? status : 'UNKNOWN', operation);
      }
      return result;
    } catch (error) {
      if (error instanceof StoreError) throw error;
      throw new StoreError(response?.status ?? 0, classify(error), operation);
    }
  }

  async function read(path: string) {
    let doc: Document | undefined;
    try {
      doc = await request('/' + path.split('/').map(encodeURIComponent).join('/'));
    } catch (error) {
      if (!(error instanceof StoreError && error.code === 404 && error.reason === 'NOT_FOUND')) throw error;
    }
    return {
      version: doc?.updateTime,
      data: () => doc && Object.fromEntries(Object.entries(doc.fields ?? {}).map(([k, v]) => [k, decode(v)])),
    };
  }

  function write(path: string, data: Data, version?: string) {
    const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)]));
    return { update: { name: `${root}/${path}`, fields }, currentDocument: version ? { updateTime: version } : { exists: false } };
  }

  return {
    collection(name: string) {
      return { doc(id: string) {
        if (!id || id.includes('/') || id === '.' || id === '..') throw new Error('Invalid checkout document ID.');
        const path = `${name}/${id}`;
        return {
          path, get: () => read(path),
          create: (data: Data) => request(':commit', { writes: [write(path, data)] }),
        };
      } };
    },
    async runTransaction(work: (tx: Transaction) => Promise<void>) {
      // Every read must be guarded by a version precondition in the same atomic commit.
      for (let attempt = 0; ; attempt++) {
        const versions = new Map<string, string | undefined>();
        const writes = new Map<string, Data>();
        await work({
          async get({ path }) {
            const snapshot = await read(path);
            versions.set(path, snapshot.version);
            return snapshot;
          },
          set({ path }, data) { writes.set(path, data); },
        });
        if (!writes.size) return;
        if (versions.size !== writes.size || [...writes.keys()].some(path => !versions.has(path)))
          throw new Error('Checkout transaction requires matching reads and writes.');
        try {
          await request(':commit', {
            writes: [...writes].map(([path, data]) => write(path, data, versions.get(path))),
          });
          return;
        } catch (error) {
          if (attempt >= 4 || !(error instanceof StoreError) ||
              !['ABORTED', 'ALREADY_EXISTS', 'FAILED_PRECONDITION'].includes(error.reason)) throw error;
        }
      }
    },
  };
}

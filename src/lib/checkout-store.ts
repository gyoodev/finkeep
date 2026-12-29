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

class StoreError extends Error {
  constructor(readonly code: number, readonly reason: string) {
    super(`Firestore HTTP ${code}: ${reason}`);
  }
}

/** Server-only, scoped to the flat records written by checkout. */
export function checkoutStore(app: App) {
  const { projectId, credential } = app.options;
  if (!projectId || !credential) throw new Error('Missing Firebase project ID or credential.');
  const root = `projects/${projectId}/databases/(default)/documents`;
  let token: string | undefined;

  async function request(suffix: string, body?: object) {
    token ??= await credential!.getAccessToken().then(result => result.access_token).catch(() => {
      throw new StoreError(401, 'Firebase Admin credential rejected');
    });
    const response = await fetch(`https://firestore.googleapis.com/v1/${root}${suffix}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    const result = await response.json();
    if (!response.ok) throw new StoreError(response.status, result.error?.status ?? 'UNKNOWN');
    return result;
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

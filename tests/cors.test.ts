import test from 'node:test';
import assert from 'node:assert/strict';
import { preflight, withApiCors } from '../src/lib/cors';

test('native API CORS only allows configured webview origins', () => {
  const previous = [process.env.MOBILE_ORIGINS, process.env.MOBILE_ORIGIN];
  process.env.MOBILE_ORIGINS = 'https://localhost, capacitor://localhost/';
  delete process.env.MOBILE_ORIGIN;
  try {
    for (const origin of ['https://localhost', 'capacitor://localhost']) {
      const request = new Request('https://api.example/api/genkit', {
        method: 'OPTIONS',
        headers: { Origin: origin },
      });
      const response = preflight(request);
      assert.equal(response.status, 204);
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
      assert.match(response.headers.get('Access-Control-Allow-Headers') || '', /Authorization/);

      const result = withApiCors(request, Response.json({ ok: true }));
      assert.equal(result.headers.get('Access-Control-Allow-Origin'), origin);
    }
    const denied = new Request('https://api.example/api/genkit', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(preflight(denied).headers.get('Access-Control-Allow-Origin'), null);
    assert.equal(
      withApiCors(new Request('https://api.example/api/genkit'), Response.json({})).headers.get(
        'Access-Control-Allow-Origin',
      ),
      null,
    );
  } finally {
    if (previous[0] === undefined) delete process.env.MOBILE_ORIGINS;
    else process.env.MOBILE_ORIGINS = previous[0];
    if (previous[1] === undefined) delete process.env.MOBILE_ORIGIN;
    else process.env.MOBILE_ORIGIN = previous[1];
  }
});

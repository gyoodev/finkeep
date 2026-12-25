import test from 'node:test';
import assert from 'node:assert/strict';
import {
  coinGeckoId,
  fetchAssetQuote,
  fetchAssetQuotes,
  normalizeAssetSymbol,
  normalizeAssetType,
  parseCoinGeckoQuote,
  parseYahooQuote,
  yahooSymbol,
  type FetchLike,
} from '../src/lib/asset-prices';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const yahooPayload = (price: number | string) => ({
  chart: { result: [{ meta: { regularMarketPrice: price } }] },
});

test('asset symbols and types are normalized before quoting', () => {
  assert.equal(normalizeAssetSymbol('  aapl '), 'AAPL');
  assert.equal(normalizeAssetSymbol('btc-usd'), 'BTC-USD');
  assert.equal(normalizeAssetSymbol(''), '');
  assert.equal(normalizeAssetSymbol('bad symbol'), '');
  assert.equal(normalizeAssetSymbol('X'.repeat(26)), '');
  assert.equal(normalizeAssetType('CRYPTO'), 'crypto');
  assert.equal(normalizeAssetType(' metal '), 'metal');
  assert.equal(normalizeAssetType('stock'), 'stock');
  assert.equal(normalizeAssetType('unknown'), 'stock');
  assert.equal(normalizeAssetType(null), 'stock');
});

test('asset classes map to provider symbols', () => {
  assert.equal(yahooSymbol('aapl', 'stock'), 'AAPL');
  assert.equal(yahooSymbol('BTC', 'crypto'), 'BTC-USD');
  assert.equal(yahooSymbol('XAU', 'metal'), 'GC=F');
  assert.equal(yahooSymbol('XAG', 'metal'), 'SI=F');
  assert.equal(yahooSymbol('XPT', 'metal'), 'PL=F');
  assert.equal(yahooSymbol('bad symbol', 'stock'), '');
  assert.equal(coinGeckoId('btc'), 'bitcoin');
  assert.equal(coinGeckoId(' sol '), 'solana');
  assert.equal(coinGeckoId('UNKNOWNCOIN'), null);
  assert.equal(coinGeckoId('bad symbol'), null);
});

test('Yahoo chart responses prefer the live market price and fall back to last close', () => {
  assert.equal(parseYahooQuote(yahooPayload(189.5)), 189.5);
  assert.equal(parseYahooQuote(yahooPayload('190.25')), 190.25);
  assert.equal(
    parseYahooQuote({
      chart: {
        result: [
          {
            meta: { regularMarketPrice: null },
            indicators: { quote: [{ close: [100, null, 101.5] }] },
          },
        ],
      },
    }),
    101.5,
  );
  assert.equal(parseYahooQuote({ chart: { result: [] } }), null);
  assert.equal(parseYahooQuote({ chart: { result: [{ meta: { regularMarketPrice: 0 } }] } }), null);
  assert.equal(
    parseYahooQuote({ chart: { result: [{ meta: { regularMarketPrice: -4 } }] } }),
    null,
  );
  assert.equal(parseYahooQuote(null), null);
});

test('CoinGecko responses are parsed by coin id', () => {
  assert.equal(parseCoinGeckoQuote({ bitcoin: { usd: 65000.5 } }, 'bitcoin'), 65000.5);
  assert.equal(parseCoinGeckoQuote({ bitcoin: { usd: '65000.5' } }, 'bitcoin'), 65000.5);
  assert.equal(parseCoinGeckoQuote({ bitcoin: { usd: 0 } }, 'bitcoin'), null);
  assert.equal(parseCoinGeckoQuote({ ethereum: { usd: 3000 } }, 'bitcoin'), null);
  assert.equal(parseCoinGeckoQuote(null, 'bitcoin'), null);
});

test('fetchAssetQuote routes stocks and metals through Yahoo', async () => {
  const calls: string[] = [];
  const fakeFetch: FetchLike = async (url) => {
    calls.push(url);
    if (url.includes('GC%3DF')) return jsonResponse(yahooPayload(2400.75));
    return jsonResponse(yahooPayload(189.5));
  };
  const stock = await fetchAssetQuote({ symbol: 'aapl', type: 'stock' }, fakeFetch);
  assert.deepEqual(stock, { price: 189.5, provider: 'yahoo', sourceSymbol: 'AAPL' });
  const metal = await fetchAssetQuote({ symbol: 'XAU', type: 'metal' }, fakeFetch);
  assert.deepEqual(metal, { price: 2400.75, provider: 'yahoo', sourceSymbol: 'GC=F' });
  assert.ok(calls[0].includes('finance.yahoo.com/v8/finance/chart/AAPL?'));
  assert.ok(calls[1].includes('finance.yahoo.com/v8/finance/chart/GC%3DF?'));
});

test('fetchAssetQuote uses CoinGecko first for known crypto and falls back to Yahoo', async () => {
  const calls: string[] = [];
  const successFetch: FetchLike = async (url) => {
    calls.push(url);
    if (url.includes('api.coingecko.com')) return jsonResponse({ bitcoin: { usd: 65000 } });
    throw new Error('Yahoo should not be called');
  };
  const direct = await fetchAssetQuote({ symbol: 'BTC', type: 'crypto' }, successFetch);
  assert.deepEqual(direct, { price: 65000, provider: 'coingecko', sourceSymbol: 'bitcoin' });
  assert.ok(calls[0].includes('ids=bitcoin'));

  const fallbackCalls: string[] = [];
  const fallbackFetch: FetchLike = async (url) => {
    fallbackCalls.push(url);
    if (url.includes('api.coingecko.com')) return jsonResponse({ error: 'rate limited' }, 429);
    if (url.includes('BTC-USD')) return jsonResponse(yahooPayload(64900));
    throw new Error(`Unexpected URL: ${url}`);
  };
  const fallback = await fetchAssetQuote({ symbol: 'BTC', type: 'crypto' }, fallbackFetch);
  assert.deepEqual(fallback, { price: 64900, provider: 'yahoo', sourceSymbol: 'BTC-USD' });
  assert.equal(fallbackCalls.length, 2);

  const unknownCryptoFetch: FetchLike = async (url) => {
    if (url.includes('finance.yahoo.com')) return jsonResponse(yahooPayload(12.5));
    throw new Error('Unknown crypto should not call CoinGecko');
  };
  const unknown = await fetchAssetQuote(
    { symbol: 'NEWCOIN', type: 'crypto' },
    unknownCryptoFetch,
  );
  assert.deepEqual(unknown, { price: 12.5, provider: 'yahoo', sourceSymbol: 'NEWCOIN-USD' });
});

test('fetchAssetQuote reports provider failures and invalid symbols', async () => {
  const failingFetch: FetchLike = async (url) => {
    if (url.includes('api.coingecko.com')) throw new Error('network down');
    return jsonResponse({}, 503);
  };
  await assert.rejects(
    () => fetchAssetQuote({ symbol: 'BTC', type: 'crypto' }, failingFetch),
    /CoinGecko: network down; Yahoo: HTTP 503/,
  );
  await assert.rejects(
    () => fetchAssetQuote({ symbol: 'not a symbol', type: 'stock' }, failingFetch),
    /Invalid asset symbol/,
  );
  await assert.rejects(
    () => fetchAssetQuote({ symbol: 'AAPL', type: 'stock' }, failingFetch),
    /Yahoo: HTTP 503/,
  );
});

test('fetchAssetQuotes keeps good quotes and reports per-asset failures', async () => {
  const fakeFetch: FetchLike = async (url) => {
    if (url.includes('/chart/AAPL?')) return jsonResponse(yahooPayload(100));
    if (url.includes('ids=bitcoin')) return jsonResponse({ bitcoin: { usd: 50000 } });
    if (url.includes('/chart/ETH-USD?')) return jsonResponse(yahooPayload(3000));
    if (url.includes('api.coingecko.com')) return jsonResponse({}, 503);
    return jsonResponse({}, 404);
  };
  const outcomes = await fetchAssetQuotes(
    [
      { symbol: 'AAPL', type: 'stock' },
      { symbol: 'bad symbol', type: 'stock' },
      { symbol: 'BTC', type: 'crypto' },
      { symbol: 'ETH', type: 'crypto' },
    ],
    fakeFetch,
  );
  assert.equal(outcomes.length, 4);
  assert.equal(outcomes[0].quote?.price, 100);
  assert.equal(outcomes[0].error, null);
  assert.equal(outcomes[1].quote, null);
  assert.match(outcomes[1].error || '', /Invalid asset symbol/);
  assert.equal(outcomes[2].quote?.provider, 'coingecko');
  assert.equal(outcomes[2].quote?.price, 50000);
  assert.equal(outcomes[3].quote?.provider, 'yahoo');
  assert.equal(outcomes[3].quote?.price, 3000);
});

test('fetchAssetQuotes returns failure details when the provider is unreachable', async () => {
  const offlineFetch: FetchLike = async () => {
    throw new Error('offline');
  };
  const outcomes = await fetchAssetQuotes(
    [{ symbol: 'AAPL', type: 'stock' }],
    offlineFetch,
  );
  assert.equal(outcomes.length, 1);
  assert.equal(outcomes[0].quote, null);
  assert.match(outcomes[0].error || '', /Yahoo: offline/);
  assert.deepEqual(await fetchAssetQuotes([], offlineFetch), []);
});

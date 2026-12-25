export type AssetClass = 'stock' | 'crypto' | 'metal';
export type QuoteProvider = 'yahoo' | 'coingecko';

export type AssetQuoteInput = {
  symbol: string;
  type?: string | null;
};

export type AssetQuote = {
  price: number;
  provider: QuoteProvider;
  sourceSymbol: string;
};

export type AssetQuoteOutcome = {
  symbol: string;
  quote: AssetQuote | null;
  error: string | null;
};

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const COINGECKO_IDS: Record<string, string> = {
  ADA: 'cardano',
  ALGO: 'algorand',
  APT: 'aptos',
  ARB: 'arbitrum',
  ATOM: 'cosmos',
  AVAX: 'avalanche-2',
  BCH: 'bitcoin-cash',
  BNB: 'binancecoin',
  BTC: 'bitcoin',
  DOGE: 'dogecoin',
  DOT: 'polkadot',
  ETH: 'ethereum',
  FIL: 'filecoin',
  HBAR: 'hedera-hashgraph',
  ICP: 'internet-computer',
  LINK: 'chainlink',
  LTC: 'litecoin',
  MATIC: 'matic-network',
  NEAR: 'near',
  OP: 'optimism',
  POL: 'polygon-ecosystem-token',
  SHIB: 'shiba-inu',
  SOL: 'solana',
  SUI: 'sui',
  TON: 'the-open-network',
  TRX: 'tron',
  USDC: 'usd-coin',
  USDT: 'tether',
  XLM: 'stellar',
  XRP: 'ripple',
};

const METAL_YAHOO_SYMBOLS: Record<string, string> = {
  XAG: 'SI=F',
  XAU: 'GC=F',
  XPD: 'PA=F',
  XPT: 'PL=F',
};

const SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9._:\-]{0,24}$/;

export function normalizeAssetSymbol(value: unknown): string {
  const symbol = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return SYMBOL_PATTERN.test(symbol) ? symbol : '';
}

export function normalizeAssetType(value: unknown): AssetClass {
  const type = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return type === 'crypto' || type === 'metal' ? type : 'stock';
}

/** Map a stored asset to the symbol expected by Yahoo Finance's chart endpoint. */
export function yahooSymbol(symbol: string, type?: string | null): string {
  const normalized = normalizeAssetSymbol(symbol);
  if (!normalized) return '';
  const assetType = normalizeAssetType(type);
  if (assetType === 'crypto') return `${normalized}-USD`;
  if (assetType === 'metal') return METAL_YAHOO_SYMBOLS[normalized] || normalized;
  return normalized;
}

export function coinGeckoId(symbol: string): string | null {
  const normalized = normalizeAssetSymbol(symbol);
  return normalized ? COINGECKO_IDS[normalized] || null : null;
}

function positivePrice(value: unknown): number | null {
  const price =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim()
        ? Number(value)
        : NaN;
  return Number.isFinite(price) && price > 0 ? price : null;
}

/** Extract the latest regular-market or last close price from a Yahoo chart response. */
export function parseYahooQuote(payload: unknown): number | null {
  const result = (payload as { chart?: { result?: unknown[] } } | null)?.chart?.result?.[0] as
    | {
        meta?: { regularMarketPrice?: unknown };
        indicators?: { quote?: Array<{ close?: unknown[] }> };
      }
    | undefined;
  if (!result || typeof result !== 'object') return null;
  const marketPrice = positivePrice(result.meta?.regularMarketPrice);
  if (marketPrice !== null) return marketPrice;
  const quoteSeries = result.indicators?.quote;
  if (!Array.isArray(quoteSeries)) return null;
  for (let series = quoteSeries.length - 1; series >= 0; series -= 1) {
    const closes = quoteSeries[series]?.close;
    if (!Array.isArray(closes)) continue;
    for (let index = closes.length - 1; index >= 0; index -= 1) {
      const close = positivePrice(closes[index]);
      if (close !== null) return close;
    }
  }
  return null;
}

/** Extract a USD price from CoinGecko's simple/price response. */
export function parseCoinGeckoQuote(payload: unknown, id: string): number | null {
  if (!payload || typeof payload !== 'object') return null;
  const entry = (payload as Record<string, unknown>)[id];
  if (!entry || typeof entry !== 'object') return null;
  return positivePrice((entry as Record<string, unknown>).usd);
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Quote provider unavailable';
}

async function fetchJson(
  url: string,
  fetchImpl: FetchLike,
  timeoutMs = 8000,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FinKeep/1.0 (asset price refresh)',
      },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError')
      throw new Error('Quote request timed out');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchYahooPrice(symbol: string, fetchImpl: FetchLike): Promise<number> {
  const payload = await fetchJson(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`,
    fetchImpl,
  );
  const price = parseYahooQuote(payload);
  if (price === null) throw new Error('Yahoo returned no price');
  return price;
}

async function fetchCoinGeckoPrice(id: string, fetchImpl: FetchLike): Promise<number> {
  const payload = await fetchJson(
    `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd`,
    fetchImpl,
  );
  const price = parseCoinGeckoQuote(payload, id);
  if (price === null) throw new Error('CoinGecko returned no price');
  return price;
}

/** Fetch one live quote. Crypto uses CoinGecko first and falls back to Yahoo. */
export async function fetchAssetQuote(
  asset: AssetQuoteInput,
  fetchImpl: FetchLike = fetch,
): Promise<AssetQuote> {
  const symbol = normalizeAssetSymbol(asset.symbol);
  if (!symbol) throw new Error('Invalid asset symbol');
  const type = normalizeAssetType(asset.type);

  if (type === 'crypto') {
    const errors: string[] = [];
    const id = coinGeckoId(symbol);
    if (id) {
      try {
        const price = await fetchCoinGeckoPrice(id, fetchImpl);
        return { price, provider: 'coingecko', sourceSymbol: id };
      } catch (error) {
        errors.push(`CoinGecko: ${errorMessage(error)}`);
      }
    }
    const proxy = yahooSymbol(symbol, type);
    try {
      const price = await fetchYahooPrice(proxy, fetchImpl);
      return { price, provider: 'yahoo', sourceSymbol: proxy };
    } catch (error) {
      errors.push(`Yahoo: ${errorMessage(error)}`);
    }
    throw new Error(errors.join('; ') || 'Crypto quote unavailable');
  }

  const proxy = yahooSymbol(symbol, type);
  try {
    const price = await fetchYahooPrice(proxy, fetchImpl);
    return { price, provider: 'yahoo', sourceSymbol: proxy };
  } catch (error) {
    throw new Error(`Yahoo: ${errorMessage(error)}`);
  }
}

/** Fetch quotes for a list of assets with bounded concurrency. Failures are per asset. */
export async function fetchAssetQuotes(
  assets: AssetQuoteInput[],
  fetchImpl: FetchLike = fetch,
  concurrency = 4,
): Promise<AssetQuoteOutcome[]> {
  const outcomes: AssetQuoteOutcome[] = new Array(assets.length);
  let next = 0;
  const workerCount = Math.max(1, Math.min(concurrency, assets.length));
  async function worker() {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= assets.length) return;
      const asset = assets[index];
      const symbol = normalizeAssetSymbol(asset?.symbol);
      try {
        if (!symbol) throw new Error('Invalid asset symbol');
        const quote = await fetchAssetQuote({ symbol, type: asset.type }, fetchImpl);
        outcomes[index] = { symbol, quote, error: null };
      } catch (error) {
        outcomes[index] = {
          symbol: symbol || String(asset?.symbol ?? ''),
          quote: null,
          error: errorMessage(error),
        };
      }
    }
  }
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return outcomes;
}

import type { Quote } from "./types";
import { annotateQuoteFreshness } from "./market-hours";

const FINNHUB_BASE = "https://finnhub.io/api/v1";
const QUOTE_CACHE_MS = 5_000;
const SYMBOL_PATTERN = /^[A-Z][A-Z0-9.-]{0,19}$/;

type CachedQuote = {
  quote: Quote;
  expiresAt: number;
};

type FinnhubQuote = {
  c?: number;
  d?: number;
  dp?: number;
  h?: number;
  l?: number;
  o?: number;
  pc?: number;
  t?: number;
};

const quoteCache = new Map<string, CachedQuote>();

export class MarketDataError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "MarketDataError";
    this.status = status;
  }
}

export function normalizeTicker(input: string | null | undefined) {
  const symbol = input?.trim().toUpperCase() ?? "";
  if (!symbol) throw new MarketDataError("Ticker symbol is required.", 400);
  if (!SYMBOL_PATTERN.test(symbol)) throw new MarketDataError("Enter a valid stock ticker symbol.", 400);
  return symbol;
}

export async function getFinnhubQuote(symbolInput: string, apiKey?: string): Promise<Quote> {
  const symbol = normalizeTicker(symbolInput);
  if (!apiKey) throw new MarketDataError("FINNHUB_API_KEY is not configured.", 500);

  const cached = quoteCache.get(symbol);
  if (cached && cached.expiresAt > Date.now()) {
    return annotateQuoteFreshness({ ...cached.quote, cached: true });
  }

  const url = `${FINNHUB_BASE}/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(apiKey)}`;
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store" });
  } catch {
    throw new MarketDataError("Unable to reach Finnhub. Please try again shortly.", 502);
  }

  if (response.status === 429) {
    throw new MarketDataError("Finnhub rate limit reached. Please wait a moment and try again.", 429);
  }
  if (response.status === 404) {
    throw new MarketDataError(`No Finnhub quote is available for ${symbol}.`, 404);
  }
  if (!response.ok) {
    throw new MarketDataError(`Finnhub returned ${response.status}.`, 502);
  }

  const json = (await response.json()) as FinnhubQuote;
  if (!Number.isFinite(json.c) || !json.c || json.c <= 0) {
    throw new MarketDataError(`No Finnhub quote is available for ${symbol}.`, 404);
  }

  const quote: Quote = {
    symbol,
    price: json.c,
    change: json.d ?? json.c - (json.pc ?? json.c),
    percentChange: json.dp ?? 0,
    high: json.h ?? 0,
    low: json.l ?? 0,
    open: json.o ?? 0,
    previousClose: json.pc ?? 0,
    timestamp: json.t,
    fetchedAt: new Date().toISOString(),
    source: "finnhub",
    cached: false,
  };

  const annotated = annotateQuoteFreshness(quote);
  quoteCache.set(symbol, { quote: annotated, expiresAt: Date.now() + QUOTE_CACHE_MS });
  return annotated;
}

export function getErrorStatus(error: unknown) {
  return error instanceof MarketDataError ? error.status : 500;
}

export function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Market data is unavailable.";
}

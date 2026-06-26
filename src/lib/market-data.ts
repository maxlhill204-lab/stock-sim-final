import { demoProfile } from "./demo-data";
import { getErrorMessage, getFinnhubQuote, normalizeTicker } from "./finnhub";
import { getUsMarketSession } from "./market-hours";
import type { CandlePoint, CompanyProfile, MarketEvent, MarketStatus, Quote, SearchResult } from "./types";

const FINNHUB_BASE = "https://finnhub.io/api/v1";
const NASDAQ_BASE = "https://api.nasdaq.com/api";
const HISTORICAL_CACHE_MS = 15 * 60 * 1000;

type CachedCandles = {
  candles: CandlePoint[];
  expiresAt: number;
};

const historicalCache = new Map<string, CachedCandles>();

type ApiEnvelope<T> = {
  data: T;
  demo: boolean;
  error?: string;
  errors?: Record<string, string>;
};

export type QuoteMapResult = {
  quotes: Record<string, Quote>;
  errors: Record<string, string>;
};

export type MarketBundle = {
  quote: Quote;
  profile: CompanyProfile;
  candles: CandlePoint[];
  marketStatus: MarketStatus;
  delayedMessage?: string;
  clock: {
    label: string;
    speed: string;
  };
  events: MarketEvent[];
};

export async function clientSearch(query: string): Promise<SearchResult[]> {
  const response = await fetch(`/api/market?action=search&q=${encodeURIComponent(query)}`);
  const envelope = (await response.json()) as ApiEnvelope<SearchResult[]>;
  if (!response.ok) throw new Error(envelope.error ?? "Search failed.");
  return envelope.data;
}

export async function clientBundle(symbol: string, range = "1M"): Promise<MarketBundle> {
  const response = await fetch(`/api/market?action=bundle&symbol=${encodeURIComponent(symbol)}&range=${range}`);
  const envelope = (await response.json()) as ApiEnvelope<MarketBundle>;
  if (!response.ok) throw new Error(envelope.error ?? "Market data failed.");
  return envelope.data;
}

export async function clientQuotes(symbols: string[]): Promise<QuoteMapResult> {
  if (!symbols.length) return { quotes: {}, errors: {} };
  const response = await fetch(`/api/quote?symbols=${encodeURIComponent(symbols.join(","))}`);
  const envelope = (await response.json()) as ApiEnvelope<Record<string, Quote>>;
  if (!response.ok) throw new Error(envelope.error ?? "Quotes failed.");
  return { quotes: envelope.data, errors: envelope.errors ?? {} };
}

export async function clientQuote(symbol: string): Promise<Quote> {
  const response = await fetch(`/api/quote?symbol=${encodeURIComponent(symbol)}`);
  const envelope = (await response.json()) as ApiEnvelope<Quote>;
  if (!response.ok) throw new Error(envelope.error ?? "Quote failed.");
  return envelope.data;
}

export function getRangeConfig(range: string) {
  const now = Math.floor(Date.now() / 1000);
  const day = 24 * 60 * 60;
  const configs: Record<string, { resolution: string; from: number }> = {
    "1D": { resolution: "30", from: now - day },
    "1W": { resolution: "60", from: now - 7 * day },
    "1M": { resolution: "D", from: now - 31 * day },
    "6M": { resolution: "D", from: now - 183 * day },
    "1Y": { resolution: "W", from: now - 366 * day },
    "5Y": { resolution: "M", from: now - 365 * 5 * day },
  };
  return { ...(configs[range] ?? configs["1M"]), to: now };
}

export async function serverSearch(query: string, apiKey?: string): Promise<ApiEnvelope<SearchResult[]>> {
  if (!apiKey) throw new Error("FINNHUB_API_KEY is not configured.");
  try {
    const json = await finnhub<{ result?: SearchResult[] }>(`/search?q=${encodeURIComponent(query)}`, apiKey);
    const results = (json.result ?? [])
      .filter((item) => isTradableSearchResult(item))
      .slice(0, 12);
    return { data: results, demo: false };
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function serverBundle(symbol: string, range: string, apiKey?: string): Promise<ApiEnvelope<MarketBundle>> {
  const normalized = normalizeTicker(symbol);
  const clockLabel = currentEasternTimeLabel();
  if (!apiKey) {
    throw new Error("FINNHUB_API_KEY is not configured.");
  }

  try {
    const quote = await getFinnhubQuote(normalized, apiKey);
    const [profile, candles] = await Promise.all([
      getProfile(normalized, apiKey),
      getCandles(normalized, range, apiKey, quote),
    ]);
    return {
      data: {
        quote,
        profile,
        candles,
        marketStatus: getUsMarketSession(),
        clock: {
          label: clockLabel,
          speed: "US equities",
        },
        events: [],
      },
      demo: profile.source === "demo",
    };
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

function currentEasternTimeLabel() {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
    timeZoneName: "short",
  }).format(new Date());
}

export async function serverQuotes(symbols: string[], apiKey?: string): Promise<ApiEnvelope<Record<string, Quote>>> {
  const normalized = [...new Set(symbols.map((symbol) => normalizeTicker(symbol)))];
  const pairs = await Promise.all(
    normalized.map(async (symbol) => [symbol, await getFinnhubQuote(symbol, apiKey)] as const),
  );
  return { data: Object.fromEntries(pairs), demo: false };
}

function isTradableSearchResult(item: SearchResult) {
  const display = item.displaySymbol || item.symbol;
  const type = item.type.toLowerCase();
  const symbolLooksClean = /^[A-Z][A-Z0-9.-]{0,9}$/.test(display) && !display.includes(":");
  const isEquity = type.includes("common stock") || type.includes("etf") || type === "";
  return symbolLooksClean && isEquity;
}

async function getProfile(symbol: string, apiKey: string): Promise<CompanyProfile> {
  const json = await finnhub<Partial<CompanyProfile> & { name?: string; ticker?: string }>(
    `/stock/profile2?symbol=${encodeURIComponent(symbol)}`,
    apiKey,
  );
  if (!json.name) return demoProfile(symbol);
  return {
    symbol,
    name: json.name,
    exchange: json.exchange,
    currency: json.currency,
    marketCapitalization: json.marketCapitalization,
    shareOutstanding: json.shareOutstanding,
    industry: json.industry,
    logo: json.logo,
    weburl: json.weburl,
    country: json.country,
    ipo: json.ipo,
    source: "live",
  };
}

async function getCandles(symbol: string, range: string, apiKey: string, quote: Quote): Promise<CandlePoint[]> {
  const cacheKey = `${symbol}:${range}:${quote.timestamp ?? "latest"}`;
  const cached = historicalCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.candles;

  const config = getRangeConfig(range);
  try {
    const json = await finnhub<{ s?: string; c?: number[]; h?: number[]; l?: number[]; o?: number[]; t?: number[]; v?: number[] }>(
      `/stock/candle?symbol=${encodeURIComponent(symbol)}&resolution=${config.resolution}&from=${config.from}&to=${config.to}`,
      apiKey,
    );
    if (json.s !== "ok" || !json.c?.length || !json.t?.length) throw new Error("Finnhub candles unavailable.");
    const candles = json.c.map((close, index) => ({
      time: (json.t?.[index] ?? 0) * 1000,
      label: chartDateLabel((json.t?.[index] ?? 0) * 1000, range),
      close,
      open: json.o?.[index],
      high: json.h?.[index],
      low: json.l?.[index],
      volume: json.v?.[index],
    }));
    historicalCache.set(cacheKey, { candles, expiresAt: Date.now() + HISTORICAL_CACHE_MS });
    return candles;
  } catch {
    const candles = await getNasdaqCandles(symbol, range, quote, config.from * 1000);
    historicalCache.set(cacheKey, { candles, expiresAt: Date.now() + HISTORICAL_CACHE_MS });
    return candles;
  }
}

async function getNasdaqCandles(symbol: string, range: string, quote: Quote, fromTime: number): Promise<CandlePoint[]> {
  const { fromDate, toDate } = getHistoricalDateRange(range);
  const url = `${NASDAQ_BASE}/quote/${encodeURIComponent(symbol)}/historical?assetclass=stocks&fromdate=${fromDate}&todate=${toDate}&limit=9999`;
  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "User-Agent": "Mozilla/5.0",
    },
  });
  if (!response.ok) return quoteOnlyCandles(quote, range);

  const json = (await response.json()) as {
    data?: {
      tradesTable?: {
        rows?: Array<Record<string, string>>;
      };
    };
  };
  const rows = json.data?.tradesTable?.rows ?? [];
  const candles = rows
    .map((row): CandlePoint | null => {
      const time = parseNasdaqDate(row.date);
      if (!time) return null;
      return {
        time,
        label: chartDateLabel(time, range),
        close: parseMarketNumber(row.close),
        open: parseMarketNumber(row.open),
        high: parseMarketNumber(row.high),
        low: parseMarketNumber(row.low),
        volume: parseMarketNumber(row.volume),
      };
    })
    .filter((point): point is CandlePoint => Boolean(point && Number.isFinite(point.close) && point.time >= fromTime))
    .sort((a, b) => a.time - b.time);

  const withQuote = appendLatestQuote(candles.length ? candles : quoteOnlyCandles(quote, range), quote, range);
  return downsampleCandles(withQuote, range);
}

function appendLatestQuote(candles: CandlePoint[], quote: Quote, range: string) {
  if (!quote.timestamp) return candles;
  const quoteTime = quote.timestamp * 1000;
  const quoteDay = dayKey(quoteTime);
  const last = candles[candles.length - 1];
  if (last && dayKey(last.time) === quoteDay) {
    return candles.map((point, index) =>
      index === candles.length - 1
        ? { ...point, close: quote.price, high: Math.max(point.high ?? quote.high, quote.high, quote.price), low: Math.min(point.low ?? quote.low, quote.low || quote.price) }
        : point,
    );
  }
  return [
    ...candles,
    {
      time: quoteTime,
      label: chartDateLabel(quoteTime, range),
      close: quote.price,
      open: quote.open || quote.previousClose || quote.price,
      high: quote.high || quote.price,
      low: quote.low || quote.price,
    },
  ];
}

function quoteOnlyCandles(quote: Quote, range: string): CandlePoint[] {
  const now = (quote.timestamp ?? Math.floor(Date.now() / 1000)) * 1000;
  const previous = now - 24 * 60 * 60 * 1000;
  const previousClose = quote.previousClose || quote.open || quote.price;
  return [
    {
      time: previous,
      label: chartDateLabel(previous, range),
      close: previousClose,
      open: previousClose,
      high: previousClose,
      low: previousClose,
    },
    {
      time: now,
      label: chartDateLabel(now, range),
      close: quote.price,
      open: quote.open || previousClose,
      high: quote.high || quote.price,
      low: quote.low || quote.price,
    },
  ];
}

function getHistoricalDateRange(range: string) {
  const to = new Date();
  const from = new Date(to);
  const months: Record<string, number> = {
    "1D": 1,
    "1W": 1,
    "1M": 2,
    "6M": 7,
    "1Y": 13,
    "5Y": 62,
  };
  from.setMonth(from.getMonth() - (months[range] ?? 2));
  return { fromDate: isoDate(from), toDate: isoDate(to) };
}

function downsampleCandles(candles: CandlePoint[], range: string) {
  if (range === "1D" || range === "1W" || range === "1M" || candles.length <= 260) return candles;
  const target = range === "5Y" ? 260 : 220;
  const step = Math.max(1, Math.ceil(candles.length / target));
  return candles.filter((_, index) => index % step === 0 || index === candles.length - 1);
}

function parseNasdaqDate(value?: string) {
  if (!value) return 0;
  const [month, day, year] = value.split("/").map(Number);
  if (!month || !day || !year) return 0;
  return Date.UTC(year, month - 1, day, 16, 0);
}

function parseMarketNumber(value?: string) {
  if (!value) return 0;
  return Number(value.replace(/[$,]/g, ""));
}

function chartDateLabel(time: number, range: string) {
  return new Intl.DateTimeFormat(
    "en-US",
    range === "5Y"
      ? { month: "short", year: "2-digit", timeZone: "America/New_York" }
      : { month: "short", day: "numeric", timeZone: "America/New_York" },
  ).format(time);
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function dayKey(time: number) {
  return new Date(time).toISOString().slice(0, 10);
}

async function finnhub<T>(path: string, apiKey: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${FINNHUB_BASE}${path}${path.includes("?") ? "&" : "?"}token=${encodeURIComponent(apiKey)}`, {
      next: { revalidate: 30 },
    });
  } catch {
    throw new Error("Unable to reach Finnhub. Please try again shortly.");
  }
  if (response.status === 429) throw new Error("Market data rate limit reached. Please wait a moment and try again.");
  if (!response.ok) throw new Error(`Finnhub returned ${response.status}.`);
  return (await response.json()) as T;
}

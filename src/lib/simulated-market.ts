import type { CandlePoint, CompanyProfile, MarketEvent, Quote, SearchResult } from "./types";

const SIM_DAY_MS = 10 * 60 * 1000;
const REAL_DAY_MS = 24 * 60 * 60 * 1000;
const START_TIME = Date.UTC(2026, 0, 2, 14, 30);

type SymbolConfig = {
  symbol: string;
  name: string;
  sector: string;
  exchange: string;
  currency: string;
  basePrice: number;
  marketCap: number;
  beta: number;
  dailyVolatility: number;
  drift: number;
  country: string;
  weburl?: string;
};

const symbols: Record<string, SymbolConfig> = {
  AAPL: stock("AAPL", "Apple Inc.", "Technology Hardware", 212.45, 3050000, 1.12, 0.018, 0.00035, "https://www.apple.com"),
  MSFT: stock("MSFT", "Microsoft Corporation", "Software", 445.25, 3180000, 0.95, 0.014, 0.00042, "https://www.microsoft.com"),
  NVDA: stock("NVDA", "NVIDIA Corporation", "Semiconductors", 133.54, 3300000, 1.65, 0.032, 0.00072, "https://www.nvidia.com"),
  TSLA: stock("TSLA", "Tesla Inc.", "Automobiles", 184.72, 590000, 1.9, 0.038, 0.0002, "https://www.tesla.com"),
  AMZN: stock("AMZN", "Amazon.com Inc.", "Consumer Internet", 186.34, 1980000, 1.18, 0.021, 0.00036, "https://www.amazon.com"),
  GOOGL: stock("GOOGL", "Alphabet Inc.", "Communication Services", 176.11, 2140000, 1.04, 0.019, 0.00031, "https://abc.xyz"),
  META: stock("META", "Meta Platforms Inc.", "Communication Services", 507.82, 1290000, 1.32, 0.025, 0.00038, "https://about.meta.com"),
  SPY: stock("SPY", "SPDR S&P 500 ETF Trust", "Broad Market", 548.65, 0, 1, 0.011, 0.00022, "https://www.ssga.com"),
};

const sectorHeadlines: Record<string, { good: string[]; bad: string[] }> = {
  "Technology Hardware": {
    good: ["Supply chain checks improve ahead of product cycle", "Analysts lift hardware shipment estimates"],
    bad: ["Component costs rise after supplier disruption", "Regulatory review weighs on device ecosystem"],
  },
  Software: {
    good: ["Cloud spending survey points to stronger enterprise demand", "Margin outlook improves after cost discipline update"],
    bad: ["Enterprise renewals slow as IT budgets tighten", "Security incident across software vendors rattles buyers"],
  },
  Semiconductors: {
    good: ["AI infrastructure orders accelerate across hyperscalers", "Chip equipment data signals capacity expansion"],
    bad: ["Export restriction fears hit semiconductor sentiment", "Inventory digestion pressures near-term chip demand"],
  },
  Automobiles: {
    good: ["Delivery tracker shows stronger electric vehicle demand", "Battery input costs fall for automakers"],
    bad: ["Price cuts pressure electric vehicle margins", "Safety probe raises questions for automaker guidance"],
  },
  "Consumer Internet": {
    good: ["Retail spending data improves into the next reporting cycle", "Cloud and advertising checks support higher estimates"],
    bad: ["Consumer confidence slips and weighs on online retail outlook", "Logistics costs rise after shipping disruption"],
  },
  "Communication Services": {
    good: ["Digital advertising checks improve across large platforms", "Engagement data shows stronger monetization trends"],
    bad: ["Privacy rule proposal pressures advertising platforms", "Ad buyer survey shows cautious campaign spending"],
  },
  "Broad Market": {
    good: ["Soft inflation print supports broad risk appetite", "Credit spreads tighten as investors add equity exposure"],
    bad: ["Hot inflation data sparks broad market selloff", "Growth scare sends investors toward defensive assets"],
  },
};

export function simulatedSearch(query: string): SearchResult[] {
  const q = query.toUpperCase();
  return Object.values(symbols)
    .filter((item) => item.symbol.includes(q) || item.name.toUpperCase().includes(q))
    .map((item) => ({
      symbol: item.symbol,
      displaySymbol: item.symbol,
      description: item.name,
      type: item.symbol === "SPY" ? "ETF" : "Common Stock",
    }));
}

export function simulatedProfile(symbol: string): CompanyProfile {
  const config = getConfig(symbol);
  return {
    symbol: config.symbol,
    name: config.name,
    exchange: config.exchange,
    currency: config.currency,
    marketCapitalization: config.marketCap,
    industry: config.sector,
    weburl: config.weburl,
    country: config.country,
    source: "demo",
  };
}

export function simulatedQuote(symbol: string, at = Date.now()): Quote {
  const config = getConfig(symbol);
  const current = priceAt(config, at);
  const previousCloseTime = previousCloseSimTime(at);
  const previousClose = priceAt(config, previousCloseTime);
  const open = priceAt(config, currentOpenSimTime(at));
  const intraday = sampleIntraday(config, at);
  return {
    symbol: config.symbol,
    price: current,
    change: current - previousClose,
    percentChange: ((current - previousClose) / previousClose) * 100,
    high: intraday.high,
    low: intraday.low,
    open,
    previousClose,
    timestamp: Math.floor(at / 1000),
    source: "demo",
    message: "Demo quote data.",
  };
}

export function simulatedCandles(symbol: string, range: string, at = Date.now()): CandlePoint[] {
  const config = getConfig(symbol);
  const { count, stepMs, labelFormat } = rangeConfig(range);
  return Array.from({ length: count }, (_, index) => {
    const time = at - (count - 1 - index) * stepMs;
    const close = priceAt(config, time);
    const open = priceAt(config, time - stepMs * 0.88);
    const spread = Math.max(close, open) * (config.dailyVolatility * 0.32 + Math.abs(noise(config.symbol, time, 307)) * 0.006);
    return {
      time,
      label: new Intl.DateTimeFormat("en-US", labelFormat).format(new Date(simulatedClock(time).time)),
      close,
      open,
      high: Math.max(open, close) + spread,
      low: Math.max(0.5, Math.min(open, close) - spread),
      volume: Math.round(volumeAt(config, time)),
    };
  });
}

export function currentMarketEvents(symbol: string, at = Date.now()): MarketEvent[] {
  const config = getConfig(symbol);
  const day = simDayIndex(at);
  const events = [
    ...eventsForDay(day - 1),
    ...eventsForDay(day),
    ...eventsForDay(day + 1),
  ];
  return events
    .filter((event) => event.time <= at && at - event.time < SIM_DAY_MS * 1.15)
    .filter((event) => event.affectedSymbols.includes(config.symbol) || event.affectedSectors.includes(config.sector) || event.affectedSectors.includes("Broad Market"))
    .sort((a, b) => b.time - a.time)
    .slice(0, 5);
}

export function simulatedClock(at = Date.now()) {
  const elapsed = Math.max(0, at - START_TIME);
  const simElapsed = elapsed * (REAL_DAY_MS / SIM_DAY_MS);
  const time = START_TIME + simElapsed;
  const minuteOfDay = Math.floor((time % REAL_DAY_MS) / 60000);
  return {
    time,
    label: new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "America/New_York",
    }).format(new Date(time)),
    minuteOfDay,
    marketDay: Math.floor(time / REAL_DAY_MS),
  };
}

function stock(symbol: string, name: string, sector: string, basePrice: number, marketCap: number, beta: number, dailyVolatility: number, drift: number, weburl?: string): SymbolConfig {
  return { symbol, name, sector, exchange: symbol === "SPY" ? "NYSE Arca" : "NASDAQ", currency: "USD", basePrice, marketCap, beta, dailyVolatility, drift, country: "US", weburl };
}

function getConfig(symbol: string): SymbolConfig {
  const normalized = symbol.toUpperCase();
  return symbols[normalized] ?? stock(normalized, `${normalized} Holdings`, "Broad Market", 80 + normalized.charCodeAt(0), 24000, 1.05, 0.022, 0.00018);
}

function priceAt(config: SymbolConfig, at: number): number {
  const day = simDayIndex(at);
  const previousClose = baseClose(config, day - 1);
  const openGap = gapForDay(config, day);
  const dayOpen = previousClose * (1 + openGap);
  const progress = sessionProgress(at);
  const dailyReturn = dailyReturnFor(config, day);
  const eventReturn = activeEventReturn(config, at);
  const intradayShape = Math.sin(progress * Math.PI) * noise(config.symbol, day, 71) * config.dailyVolatility * 0.35;
  const micro = noise(config.symbol, Math.floor(simulatedClock(at).time / (15 * 60 * 1000)), 19) * config.dailyVolatility * 0.18;
  const returnSoFar = dailyReturn * progress + eventReturn + intradayShape + micro;
  return roundPrice(Math.max(0.5, dayOpen * (1 + returnSoFar)));
}

function baseClose(config: SymbolConfig, day: number): number {
  const start = simDayIndex(START_TIME);
  const n = Math.max(0, day - start);
  const trend = n * config.drift * 0.08;
  const macroCycle = Math.sin(n / 31) * 0.035 * config.beta + Math.sin(n / 127) * 0.085 * config.beta;
  const sectorCycle = Math.sin((n + Math.floor(random01(config.sector, 1, 1) * 200)) / 23) * config.dailyVolatility * 2.4;
  const symbolCycle = Math.sin((n + Math.floor(random01(config.symbol, 1, 2) * 160)) / 9) * config.dailyVolatility * 1.8;
  const walkApprox =
    noise(config.symbol, Math.floor(n / 2), 101) * config.dailyVolatility * 0.9 +
    noise(config.symbol, Math.floor(n / 7), 102) * config.dailyVolatility * 1.5 +
    noise("macro-walk", Math.floor(n / 11), 103) * 0.018 * config.beta;
  const logReturn = trend + macroCycle + sectorCycle + symbolCycle + walkApprox;
  return roundPrice(Math.max(0.5, config.basePrice * Math.exp(logReturn)));
}

function dailyReturnFor(config: SymbolConfig, day: number) {
  const macro = noise("macro", day, 1) * 0.0075;
  const sector = noise(config.sector, day, 2) * 0.009;
  const idiosyncratic = noise(config.symbol, day, 3) * config.dailyVolatility;
  const volatilityCluster = 1 + Math.max(0, noise("volatility", Math.floor(day / 3), 4)) * 0.8;
  return config.drift + macro * config.beta + sector * 0.55 + idiosyncratic * volatilityCluster;
}

function gapForDay(config: SymbolConfig, day: number) {
  return noise(config.symbol, day, 11) * config.dailyVolatility * 0.28 + activeEventsForDay(config, day).reduce((sum, event) => sum + eventMagnitude(event) * 0.28, 0);
}

function activeEventReturn(config: SymbolConfig, at: number) {
  const elapsed = (at - currentOpenRealTime(at)) / SIM_DAY_MS;
  const fade = Math.max(0, Math.min(1, elapsed));
  return currentMarketEvents(config.symbol, at).reduce((sum, event) => sum + eventMagnitude(event) * fade, 0);
}

function sampleIntraday(config: SymbolConfig, at: number) {
  const open = currentOpenRealTime(at);
  const samples = Array.from({ length: 16 }, (_, index) => priceAt(config, open + (index / 15) * Math.max(1, at - open)));
  return { high: Math.max(...samples), low: Math.min(...samples) };
}

function volumeAt(config: SymbolConfig, at: number) {
  const base = config.marketCap ? Math.sqrt(config.marketCap) * 78000 : 42000000;
  const activity = 1 + Math.abs(noise(config.symbol, Math.floor(simulatedClock(at).time / 3600000), 23)) * 1.8;
  const eventBoost = currentMarketEvents(config.symbol, at).some((event) => event.severity === "high" || event.severity === "crash") ? 2.4 : 1;
  return base * activity * eventBoost;
}

function rangeConfig(range: string): { count: number; stepMs: number; labelFormat: Intl.DateTimeFormatOptions } {
  const hour = SIM_DAY_MS / 24;
  const day = SIM_DAY_MS;
  const configs: Record<string, { count: number; stepMs: number; labelFormat: Intl.DateTimeFormatOptions }> = {
    "1D": { count: 96, stepMs: hour / 4, labelFormat: { hour: "numeric", minute: "2-digit" } },
    "1W": { count: 168, stepMs: hour, labelFormat: { weekday: "short", hour: "numeric" } },
    "1M": { count: 180, stepMs: day / 4, labelFormat: { month: "short", day: "numeric" } },
    "6M": { count: 180, stepMs: day, labelFormat: { month: "short", day: "numeric" } },
    "1Y": { count: 180, stepMs: day * 2, labelFormat: { month: "short", day: "numeric" } },
    "5Y": { count: 220, stepMs: day * 8, labelFormat: { month: "short", year: "2-digit" } },
  };
  return configs[range] ?? configs["1M"];
}

function eventsForDay(day: number): MarketEvent[] {
  const eventCount = weightedPick(random01("events", day, 0), [0, 1, 2, 3], [0.38, 0.38, 0.18, 0.06]);
  const events: MarketEvent[] = [];
  for (let index = 0; index < eventCount; index += 1) {
    const crashRoll = random01("crash", day, index);
    const sector = pick(Object.keys(sectorHeadlines), random01("sector", day, index));
    const impact = random01("impact", day, index) > 0.48 ? "bullish" : "bearish";
    const severity = crashRoll > 0.987 ? "crash" : crashRoll > 0.9 ? "high" : crashRoll > 0.62 ? "medium" : "low";
    const affectedSymbols = Object.values(symbols).filter((item) => item.sector === sector || sector === "Broad Market").map((item) => item.symbol);
    const headlineSet = sectorHeadlines[sector] ?? sectorHeadlines["Broad Market"];
    const title = severity === "crash"
      ? "Liquidity shock triggers broad de-risking"
      : pick(impact === "bullish" ? headlineSet.good : headlineSet.bad, random01("headline", day, index));
    const simTime = START_TIME + day * REAL_DAY_MS + Math.floor((9.5 * 60 + random01("time", day, index) * 390) * 60000);
    const realTime = START_TIME + ((simTime - START_TIME) / REAL_DAY_MS) * SIM_DAY_MS;
    events.push({
      id: `${day}-${index}-${sector}`,
      time: realTime,
      title,
      summary: eventSummary(sector, impact, severity),
      impact: severity === "crash" ? "bearish" : impact,
      severity,
      affectedSymbols,
      affectedSectors: sector === "Broad Market" ? ["Broad Market"] : [sector],
    });
  }
  return events;
}

function eventSummary(sector: string, impact: "bullish" | "bearish", severity: MarketEvent["severity"]) {
  if (severity === "crash") return "A sudden volatility spike creates forced selling and a broad risk-off move.";
  const direction = impact === "bullish" ? "supports higher estimates and stronger risk appetite" : "pressures expectations and increases near-term volatility";
  return `${sector} news ${direction}.`;
}

function activeEventsForDay(config: SymbolConfig, day: number) {
  return eventsForDay(day).filter((event) => event.affectedSymbols.includes(config.symbol) || event.affectedSectors.includes("Broad Market"));
}

function eventMagnitude(event: MarketEvent) {
  const size = { low: 0.007, medium: 0.018, high: 0.04, crash: 0.115 }[event.severity];
  return (event.impact === "bullish" ? 1 : -1) * size;
}

function previousCloseSimTime(at: number) {
  return currentOpenRealTime(at) - SIM_DAY_MS * 0.08;
}

function currentOpenSimTime(at: number) {
  return currentOpenRealTime(at);
}

function currentOpenRealTime(at: number) {
  const day = simDayIndex(at);
  return START_TIME + day * SIM_DAY_MS;
}

function sessionProgress(at: number) {
  return Math.max(0, Math.min(1, (at - currentOpenRealTime(at)) / SIM_DAY_MS));
}

function simDayIndex(at: number) {
  return Math.floor((at - START_TIME) / SIM_DAY_MS);
}

function roundPrice(value: number) {
  return Math.round(value * 100) / 100;
}

function noise(key: string, step: number, salt: number) {
  return random01(key, step, salt) * 2 - 1;
}

function random01(key: string, step: number, salt: number) {
  const seed = `${key}:${step}:${salt}`;
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  hash += hash << 13;
  hash ^= hash >>> 7;
  hash += hash << 3;
  hash ^= hash >>> 17;
  hash += hash << 5;
  return (hash >>> 0) / 4294967295;
}

function pick<T>(items: T[], roll: number): T {
  return items[Math.min(items.length - 1, Math.floor(roll * items.length))];
}

function weightedPick<T>(roll: number, values: T[], weights: number[]) {
  let cursor = 0;
  for (let index = 0; index < values.length; index += 1) {
    cursor += weights[index] ?? 0;
    if (roll <= cursor) return values[index];
  }
  return values[values.length - 1];
}

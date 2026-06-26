export type TradeSide = "buy" | "sell";

export type MarketSession = "pre-market" | "regular" | "after-hours" | "closed" | "weekend" | "holiday" | "unknown";
export type MarketStatus = MarketSession;
export type OrderType = "market" | "limit" | "stop-loss" | "take-profit";
export type OrderStatus = "pending" | "filled" | "cancelled" | "rejected";

export type MarketEvent = {
  id: string;
  time: number;
  title: string;
  summary: string;
  impact: "bullish" | "bearish" | "mixed";
  severity: "low" | "medium" | "high" | "crash";
  affectedSymbols: string[];
  affectedSectors: string[];
};

export type Quote = {
  symbol: string;
  price: number;
  change: number;
  percentChange: number;
  high: number;
  low: number;
  open: number;
  previousClose: number;
  timestamp?: number;
  fetchedAt?: string;
  ageSeconds?: number;
  session?: MarketSession;
  tradeable?: boolean;
  stale?: boolean;
  delayed?: boolean;
  staleReason?: string;
  lastUpdatedLabel?: string;
  source: "finnhub" | "demo";
  cached?: boolean;
  message?: string;
};

export type CompanyProfile = {
  symbol: string;
  name: string;
  exchange?: string;
  currency?: string;
  marketCapitalization?: number;
  shareOutstanding?: number;
  industry?: string;
  logo?: string;
  weburl?: string;
  country?: string;
  ipo?: string;
  source: "live" | "demo";
};

export type SearchResult = {
  symbol: string;
  description: string;
  displaySymbol: string;
  type: string;
};

export type CandlePoint = {
  time: number;
  label: string;
  close: number;
  open?: number;
  high?: number;
  low?: number;
  volume?: number;
};

export type Holding = {
  symbol: string;
  companyName: string;
  quantity: number;
  averageCost: number;
  invested: number;
};

export type Trade = {
  id: string;
  orderId?: string;
  symbol: string;
  companyName: string;
  side: TradeSide;
  orderType?: OrderType;
  quantity: number;
  price: number;
  quotePrice?: number;
  totalValue: number;
  fee: number;
  feeBreakdown?: FeeBreakdown;
  realizedProfitLoss?: number;
  timestamp: string;
};

export type SimulatorSettings = {
  startingBalance: number;
  feePreset: "simple" | "realistic" | "high-fee" | "custom";
  feesEnabled: boolean;
  commissionFee: number;
  percentFee: number;
  spreadPercent: number;
  slippagePercent: number;
  secFeePercent: number;
  transactionFeeEnabled?: boolean;
  transactionFee?: number;
  slippageEnabled: boolean;
};

export type FeeBreakdown = {
  commission: number;
  percentFee: number;
  spreadCost: number;
  slippageCost: number;
  regulatoryFee: number;
  total: number;
};

export type Order = {
  id: string;
  symbol: string;
  companyName: string;
  side: TradeSide;
  orderType: OrderType;
  status: OrderStatus;
  quantity: number;
  limitPrice?: number;
  stopPrice?: number;
  takeProfitPrice?: number;
  estimatedPrice?: number;
  estimatedFees?: number;
  fillPrice?: number;
  filledQuantity?: number;
  fee?: number;
  realizedProfitLoss?: number;
  message?: string;
  createdAt: string;
  updatedAt: string;
  filledAt?: string;
  cancelledAt?: string;
};

export type SimulatorState = {
  version?: number;
  cash: number;
  holdings: Holding[];
  trades: Trade[];
  orders: Order[];
  watchlist: string[];
  settings: SimulatorSettings;
  realizedProfitLoss: number;
  feesPaid: number;
  migratedFrom?: string;
  updatedAt?: string;
};

export type HoldingValuation = Holding & {
  currentPrice: number;
  currentValue: number;
  gainLoss: number;
  gainLossPercent: number;
  quote?: Quote;
  quoteFresh: boolean;
};

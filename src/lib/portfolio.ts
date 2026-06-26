import { assertQuoteTradeable } from "./market-hours";
import type {
  FeeBreakdown,
  Holding,
  HoldingValuation,
  Order,
  OrderType,
  Quote,
  SimulatorSettings,
  SimulatorState,
  Trade,
  TradeSide,
} from "./types";

export const SAVE_VERSION = 2;

export const defaultSettings: SimulatorSettings = {
  startingBalance: 10000,
  feePreset: "realistic",
  feesEnabled: true,
  commissionFee: 0,
  percentFee: 0,
  spreadPercent: 0.02,
  slippageEnabled: true,
  slippagePercent: 0.03,
  secFeePercent: 0.0000278,
};

export const feePresets: Record<SimulatorSettings["feePreset"], Partial<SimulatorSettings>> = {
  simple: {
    feePreset: "simple",
    feesEnabled: false,
    commissionFee: 0,
    percentFee: 0,
    spreadPercent: 0,
    slippageEnabled: false,
    slippagePercent: 0,
    secFeePercent: 0,
  },
  realistic: {
    feePreset: "realistic",
    feesEnabled: true,
    commissionFee: 0,
    percentFee: 0,
    spreadPercent: 0.02,
    slippageEnabled: true,
    slippagePercent: 0.03,
    secFeePercent: 0.0000278,
  },
  "high-fee": {
    feePreset: "high-fee",
    feesEnabled: true,
    commissionFee: 4.95,
    percentFee: 0.08,
    spreadPercent: 0.06,
    slippageEnabled: true,
    slippagePercent: 0.08,
    secFeePercent: 0.0000278,
  },
  custom: {
    feePreset: "custom",
  },
};

export const defaultState: SimulatorState = {
  version: SAVE_VERSION,
  cash: defaultSettings.startingBalance,
  holdings: [],
  trades: [],
  orders: [],
  watchlist: ["AAPL", "MSFT", "NVDA"],
  settings: defaultSettings,
  realizedProfitLoss: 0,
  feesPaid: 0,
};

export function normalizeSettings(settings?: Partial<SimulatorSettings>): SimulatorSettings {
  const legacyFeeEnabled = settings?.transactionFeeEnabled;
  const legacyFee = settings?.transactionFee;
  const hasLegacyExecutionSettings =
    settings?.feePreset === undefined &&
    (settings?.transactionFeeEnabled !== undefined ||
      settings?.transactionFee !== undefined ||
      settings?.slippageEnabled !== undefined ||
      settings?.slippagePercent !== undefined);
  return {
    ...defaultSettings,
    ...settings,
    feesEnabled: settings?.feesEnabled ?? legacyFeeEnabled ?? defaultSettings.feesEnabled,
    commissionFee: settings?.commissionFee ?? legacyFee ?? defaultSettings.commissionFee,
    slippageEnabled: settings?.slippageEnabled ?? defaultSettings.slippageEnabled,
    feePreset: settings?.feePreset ?? (hasLegacyExecutionSettings ? "custom" : defaultSettings.feePreset),
  };
}

export function applyFeePreset(current: SimulatorSettings, preset: SimulatorSettings["feePreset"]): SimulatorSettings {
  return normalizeSettings({ ...current, ...feePresets[preset], feePreset: preset });
}

export function executionPrice(price: number, side: TradeSide, settings: SimulatorSettings) {
  if (!settings.feesEnabled || !settings.slippageEnabled) return price;
  const spreadAdjustment = price * ((settings.spreadPercent ?? 0) / 100 / 2);
  const slippageAdjustment = price * ((settings.slippagePercent ?? 0) / 100);
  const adjustment = spreadAdjustment + slippageAdjustment;
  return side === "buy" ? price + adjustment : Math.max(0.01, price - adjustment);
}

export function feeBreakdown(settings: SimulatorSettings, side: TradeSide, quantity: number, quotePrice: number): FeeBreakdown {
  if (!settings.feesEnabled) {
    return { commission: 0, percentFee: 0, spreadCost: 0, slippageCost: 0, regulatoryFee: 0, total: 0 };
  }
  const shares = Math.max(0, quantity || 0);
  const notional = shares * quotePrice;
  const commission = Math.max(0, settings.commissionFee ?? 0);
  const percentFee = notional * Math.max(0, settings.percentFee ?? 0) / 100;
  const spreadCost = notional * Math.max(0, settings.spreadPercent ?? 0) / 100 / 2;
  const slippageCost = settings.slippageEnabled ? notional * Math.max(0, settings.slippagePercent ?? 0) / 100 : 0;
  const regulatoryFee = side === "sell" ? notional * Math.max(0, settings.secFeePercent ?? 0) / 100 : 0;
  const directFees = commission + percentFee + regulatoryFee;
  return {
    commission,
    percentFee,
    spreadCost,
    slippageCost,
    regulatoryFee,
    total: directFees + spreadCost + slippageCost,
  };
}

export function directTradeFee(breakdown: FeeBreakdown) {
  return breakdown.commission + breakdown.percentFee + breakdown.regulatoryFee;
}

export function tradeFee(settings: SimulatorSettings) {
  return settings.feesEnabled ? Math.max(0, settings.commissionFee ?? settings.transactionFee ?? 0) : 0;
}

export function estimateOrder(
  state: SimulatorState,
  input: { side: TradeSide; quantity: number; quotePrice: number },
) {
  const quantity = Math.max(0, Number(input.quantity) || 0);
  const settings = normalizeSettings(state.settings);
  const fillPrice = executionPrice(input.quotePrice, input.side, settings);
  const costs = feeBreakdown(settings, input.side, quantity, input.quotePrice);
  const directFees = directTradeFee(costs);
  const grossValue = fillPrice * quantity;
  const cashImpact = input.side === "buy" ? grossValue + directFees : grossValue - directFees;
  return { fillPrice, grossValue, directFees, cashImpact, costs };
}

export function shouldFillPendingOrder(order: Order, quote: Quote) {
  if (order.orderType === "market") return true;
  if (order.side === "buy" && order.orderType === "limit") return quote.price <= (order.limitPrice ?? 0);
  if (order.side === "sell" && order.orderType === "limit") return quote.price >= (order.limitPrice ?? Number.POSITIVE_INFINITY);
  if (order.orderType === "stop-loss") return quote.price <= (order.stopPrice ?? 0);
  if (order.orderType === "take-profit") return quote.price >= (order.takeProfitPrice ?? Number.POSITIVE_INFINITY);
  return false;
}

export function submitOrder(
  state: SimulatorState,
  input: {
    symbol: string;
    companyName: string;
    side: TradeSide;
    orderType: OrderType;
    quantity: number;
    quote: Quote;
    limitPrice?: number;
    stopPrice?: number;
    takeProfitPrice?: number;
  },
): SimulatorState {
  const now = new Date().toISOString();
  const quantity = Number(input.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error("Enter a quantity greater than zero.");

  const order: Order = {
    id: crypto.randomUUID(),
    symbol: input.symbol,
    companyName: input.companyName,
    side: input.side,
    orderType: input.orderType,
    status: "pending",
    quantity,
    limitPrice: input.limitPrice,
    stopPrice: input.stopPrice,
    takeProfitPrice: input.takeProfitPrice,
    estimatedPrice: input.quote.price,
    estimatedFees: estimateOrder(state, { side: input.side, quantity, quotePrice: input.quote.price }).directFees,
    createdAt: now,
    updatedAt: now,
  };

  if (input.orderType === "market" || shouldFillPendingOrder(order, input.quote)) {
    assertQuoteTradeable(input.quote);
    return applyTrade({ ...state, orders: [order, ...(state.orders ?? [])] }, { ...input, orderId: order.id, marketPrice: input.quote.price });
  }

  validatePendingOrder(state, order);
  return { ...state, orders: [order, ...(state.orders ?? [])], updatedAt: now };
}

export function cancelOrder(state: SimulatorState, orderId: string): SimulatorState {
  const now = new Date().toISOString();
  return {
    ...state,
    orders: (state.orders ?? []).map((order) =>
      order.id === orderId && order.status === "pending"
        ? { ...order, status: "cancelled", cancelledAt: now, updatedAt: now, message: "Cancelled by user." }
        : order,
    ),
    updatedAt: now,
  };
}

export function applyTrade(
  state: SimulatorState,
  input: {
    symbol: string;
    companyName: string;
    side: TradeSide;
    quantity: number;
    marketPrice: number;
    quote?: Quote;
    orderId?: string;
    orderType?: OrderType;
  },
): SimulatorState {
  if (input.quote) assertQuoteTradeable(input.quote);
  const quantity = Number(input.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Enter a quantity greater than zero.");
  }

  const settings = normalizeSettings(state.settings);
  const estimate = estimateOrder({ ...state, settings }, { side: input.side, quantity, quotePrice: input.marketPrice });
  const totalValue = estimate.grossValue;
  const fee = estimate.directFees;
  const price = estimate.fillPrice;
  const current = state.holdings.find((holding) => holding.symbol === input.symbol);

  if (input.side === "buy") {
    const totalCost = totalValue + fee;
    if (totalCost > state.cash + 0.000001) {
      throw new Error("This order exceeds your available virtual cash after estimated fees.");
    }

    const previousQuantity = current?.quantity ?? 0;
    const previousInvested = current?.invested ?? 0;
    const newQuantity = previousQuantity + quantity;
    const newInvested = previousInvested + totalValue;
    const nextHolding: Holding = {
      symbol: input.symbol,
      companyName: input.companyName,
      quantity: newQuantity,
      invested: newInvested,
      averageCost: newInvested / newQuantity,
    };

    return recordTrade(
      {
        ...state,
        settings,
        cash: state.cash - totalCost,
        holdings: upsertHolding(state.holdings, nextHolding),
        feesPaid: (state.feesPaid ?? 0) + fee,
      },
      input,
      price,
      input.marketPrice,
      totalValue,
      fee,
      estimate.costs,
    );
  }

  if (!current || quantity > current.quantity + 0.000001) {
    throw new Error("You cannot sell more shares than you own.");
  }

  const realizedProfitLoss = (price - current.averageCost) * quantity - fee;
  const remainingQuantity = current.quantity - quantity;
  const remainingInvested = current.averageCost * remainingQuantity;
  const nextHoldings =
    remainingQuantity <= 0.000001
      ? state.holdings.filter((holding) => holding.symbol !== input.symbol)
      : upsertHolding(state.holdings, {
          ...current,
          quantity: remainingQuantity,
          invested: remainingInvested,
          averageCost: current.averageCost,
        });

  return recordTrade(
    {
      ...state,
      settings,
      cash: state.cash + totalValue - fee,
      holdings: nextHoldings,
      realizedProfitLoss: (state.realizedProfitLoss ?? 0) + realizedProfitLoss,
      feesPaid: (state.feesPaid ?? 0) + fee,
    },
    input,
    price,
    input.marketPrice,
    totalValue,
    fee,
    estimate.costs,
    realizedProfitLoss,
  );
}

function validatePendingOrder(state: SimulatorState, order: Order) {
  if (order.side === "sell") {
    const current = state.holdings.find((holding) => holding.symbol === order.symbol);
    if (!current || order.quantity > current.quantity + 0.000001) {
      throw new Error("You cannot place a sell order for more shares than you own.");
    }
  }
}

function upsertHolding(holdings: Holding[], next: Holding) {
  const found = holdings.some((holding) => holding.symbol === next.symbol);
  return found
    ? holdings.map((holding) => (holding.symbol === next.symbol ? next : holding))
    : [...holdings, next].sort((a, b) => a.symbol.localeCompare(b.symbol));
}

function recordTrade(
  state: SimulatorState,
  input: { symbol: string; companyName: string; side: TradeSide; quantity: number; orderId?: string; orderType?: OrderType },
  price: number,
  quotePrice: number,
  totalValue: number,
  fee: number,
  costs: FeeBreakdown,
  realizedProfitLoss?: number,
): SimulatorState {
  const now = new Date().toISOString();
  const trade: Trade = {
    id: crypto.randomUUID(),
    orderId: input.orderId,
    symbol: input.symbol,
    companyName: input.companyName,
    side: input.side,
    orderType: input.orderType ?? "market",
    quantity: input.quantity,
    price,
    quotePrice,
    totalValue,
    fee,
    feeBreakdown: costs,
    realizedProfitLoss,
    timestamp: now,
  };

  return {
    ...state,
    trades: [trade, ...state.trades],
    orders: markOrderFilled(state.orders ?? [], trade, now),
    updatedAt: now,
  };
}

function markOrderFilled(orders: Order[], trade: Trade, now: string) {
  if (!trade.orderId) return orders;
  return orders.map((order) =>
    order.id === trade.orderId
      ? {
          ...order,
          status: "filled" as const,
          filledQuantity: trade.quantity,
          fillPrice: trade.price,
          fee: trade.fee,
          realizedProfitLoss: trade.realizedProfitLoss,
          filledAt: now,
          updatedAt: now,
        }
      : order,
  );
}

export function valueHoldings(holdings: Holding[], quotes: Record<string, Quote | undefined>): HoldingValuation[] {
  return holdings.map((holding) => {
    const quote = quotes[holding.symbol];
    const currentPrice = quote && !quote.stale ? quote.price : holding.averageCost;
    const currentValue = currentPrice * holding.quantity;
    const gainLoss = currentValue - holding.invested;
    return {
      ...holding,
      currentPrice,
      currentValue,
      gainLoss,
      gainLossPercent: holding.invested ? (gainLoss / holding.invested) * 100 : 0,
      quote,
      quoteFresh: Boolean(quote && !quote.stale),
    };
  });
}

export function portfolioSummary(state: SimulatorState, quotes: Record<string, Quote | undefined>) {
  const holdings = valueHoldings(state.holdings, quotes);
  const investedAmount = state.holdings.reduce((sum, holding) => sum + holding.invested, 0);
  const holdingsValue = holdings.reduce((sum, holding) => sum + holding.currentValue, 0);
  const unrealizedProfitLoss = holdings.reduce((sum, holding) => sum + holding.gainLoss, 0);
  const totalValue = state.cash + holdingsValue;
  const profitLoss = totalValue - state.settings.startingBalance;
  const dailyGainLoss = state.holdings.reduce((sum, holding) => {
    const quote = quotes[holding.symbol];
    return sum + (quote && !quote.stale ? quote.change * holding.quantity : 0);
  }, 0);
  const filledTrades = state.trades ?? [];
  const sellTrades = filledTrades.filter((trade) => trade.side === "sell");
  const bestTrade = sellTrades.reduce<Trade | undefined>(
    (best, trade) => (best && (best.realizedProfitLoss ?? 0) >= (trade.realizedProfitLoss ?? 0) ? best : trade),
    undefined,
  );
  const worstTrade = sellTrades.reduce<Trade | undefined>(
    (worst, trade) => (worst && (worst.realizedProfitLoss ?? 0) <= (trade.realizedProfitLoss ?? 0) ? worst : trade),
    undefined,
  );

  return {
    holdings,
    cash: state.cash,
    buyingPower: state.cash,
    investedAmount,
    holdingsValue,
    totalValue,
    profitLoss,
    profitLossPercent: state.settings.startingBalance ? (profitLoss / state.settings.startingBalance) * 100 : 0,
    dailyGainLoss,
    realizedProfitLoss: state.realizedProfitLoss ?? 0,
    unrealizedProfitLoss,
    feesPaid: state.feesPaid ?? filledTrades.reduce((sum, trade) => sum + (trade.fee ?? 0), 0),
    allTimeGainLoss: profitLoss,
    bestTrade,
    worstTrade,
  };
}

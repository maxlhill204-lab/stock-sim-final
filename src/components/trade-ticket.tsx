"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Clock3, ShoppingCart, TrendingDown } from "lucide-react";
import { estimateOrder } from "@/lib/portfolio";
import { marketSessionLabel } from "@/lib/market-hours";
import { money, number, percent } from "@/lib/format";
import type { Holding, OrderType, Quote, SimulatorSettings, SimulatorState, TradeSide } from "@/lib/types";
import { Card, Pill } from "./ui";

export function TradeTicket({
  symbol,
  quote,
  cash,
  holding,
  state,
  onTrade,
}: {
  symbol: string;
  companyName: string;
  quote: Quote;
  cash: number;
  holding?: Holding;
  settings: SimulatorSettings;
  state: SimulatorState;
  onTrade: (input: { side: TradeSide; orderType: OrderType; quantity: number; limitPrice?: number; stopPrice?: number; takeProfitPrice?: number }) => void | Promise<void>;
}) {
  const [side, setSide] = useState<TradeSide>("buy");
  const [orderType, setOrderType] = useState<OrderType>("market");
  const [quantity, setQuantity] = useState("1");
  const [limitPrice, setLimitPrice] = useState("");
  const [stopPrice, setStopPrice] = useState("");
  const [takeProfitPrice, setTakeProfitPrice] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const quantityNumber = Number(quantity);
  const estimate = useMemo(
    () => estimateOrder(state, { side, quantity: quantityNumber || 0, quotePrice: quote.price }),
    [state, side, quantityNumber, quote.price],
  );
  const owned = holding?.quantity ?? 0;
  const sellQuantity = Math.min(Math.max(0, quantityNumber || 0), owned);
  const sellGross = estimate.fillPrice * Math.max(0, quantityNumber || 0);
  const estimatedSellProfit = holding ? (estimate.fillPrice - holding.averageCost) * sellQuantity - estimate.directFees : 0;
  const estimatedSellPercent = holding?.averageCost ? (estimatedSellProfit / (holding.averageCost * sellQuantity || 1)) * 100 : 0;
  const breakEvenPrice = holding && sellQuantity ? holding.averageCost + estimate.directFees / sellQuantity : undefined;
  const cannotMarketTrade = orderType === "market" && !quote.tradeable;
  const exceedsCash = side === "buy" && estimate.cashImpact > cash + 0.000001;
  const exceedsShares = side === "sell" && quantityNumber > owned + 0.000001;
  const invalidQuantity = !Number.isFinite(quantityNumber) || quantityNumber <= 0;
  const disabled = submitting || invalidQuantity || cannotMarketTrade || exceedsCash || exceedsShares;

  async function submit() {
    if (disabled) return;
    if (side === "sell") {
      const confirmed = window.confirm(
        `Sell preview for ${symbol}\n\nYou bought at ${money(holding?.averageCost ?? 0)} average.\nEstimated fill: ${money(estimate.fillPrice)}\nEstimated direct fees: ${money(estimate.directFees)}\nEstimated final P/L: ${money(estimatedSellProfit)} (${percent(estimatedSellPercent)})`,
      );
      if (!confirmed) return;
    }
    setSubmitting(true);
    try {
      await onTrade({
        side,
        orderType,
        quantity: quantityNumber,
        limitPrice: Number(limitPrice) || undefined,
        stopPrice: Number(stopPrice) || undefined,
        takeProfitPrice: Number(takeProfitPrice) || undefined,
      });
      setMessage(orderType === "market" ? `${side === "buy" ? "Bought" : "Sold"} ${number(quantityNumber)} ${symbol}.` : `${orderTypeLabel(orderType)} order submitted for ${number(quantityNumber)} ${symbol}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Trade failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="sticky top-24">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Trade ticket</p>
          <h2 className="mt-1 text-xl font-semibold text-white">{symbol}</h2>
        </div>
        <p className="text-right text-sm text-slate-400">Virtual cash<br /><span className="text-white">{money(cash)}</span></p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Pill tone={quote.tradeable ? "gain" : "warn"}>{marketSessionLabel(quote.session)}</Pill>
        <Pill tone={quote.stale ? "loss" : "neutral"}>{quote.stale ? "Stale quote" : "Fresh quote"}</Pill>
      </div>
      <p className="mb-4 flex items-start gap-2 rounded border border-white/10 bg-black/20 p-3 text-xs text-slate-400">
        {quote.tradeable ? <Clock3 className="mt-0.5 shrink-0" size={14} /> : <AlertTriangle className="mt-0.5 shrink-0 text-amber-300" size={14} />}
        <span>{quote.tradeable ? quote.lastUpdatedLabel : quote.staleReason ?? "Market orders are disabled until a fresh quote arrives."}</span>
      </p>

      <div className="grid grid-cols-2 rounded border border-white/10 bg-black/20 p-1">
        {(["buy", "sell"] as TradeSide[]).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setSide(item)}
            className={`rounded px-3 py-2 text-sm font-semibold transition ${side === item ? (item === "buy" ? "bg-emerald-400 text-[#07100c]" : "bg-rose-400 text-[#16070a]") : "text-slate-400 hover:text-white"}`}
          >
            {item === "buy" ? "Buy" : "Sell"}
          </button>
        ))}
      </div>

      <label className="mt-4 block text-sm text-slate-400" htmlFor="order-type">Order type</label>
      <select
        id="order-type"
        value={orderType}
        onChange={(event) => setOrderType(event.target.value as OrderType)}
        className="mt-2 w-full rounded border border-white/10 bg-[#0b1017] px-3 py-3 text-white outline-none transition focus:border-emerald-300"
      >
        <option value="market">Market</option>
        <option value="limit">Limit</option>
        <option value="stop-loss">Stop loss</option>
        <option value="take-profit">Take profit</option>
      </select>

      {orderType === "limit" ? <PriceInput label="Limit price" value={limitPrice} onChange={setLimitPrice} /> : null}
      {orderType === "stop-loss" ? <PriceInput label="Stop price" value={stopPrice} onChange={setStopPrice} /> : null}
      {orderType === "take-profit" ? <PriceInput label="Take profit price" value={takeProfitPrice} onChange={setTakeProfitPrice} /> : null}

      <label className="mt-4 block text-sm text-slate-400" htmlFor="quantity">Shares</label>
      <input
        id="quantity"
        type="number"
        min="0"
        step="0.0001"
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
        className="mt-2 w-full rounded border border-white/10 bg-[#0b1017] px-3 py-3 text-white outline-none transition focus:border-emerald-300"
      />

      <div className="mt-4 space-y-2 text-sm">
        <Line label="Current quote" value={money(quote.price)} />
        <Line label="Estimated fill" value={money(estimate.fillPrice)} />
        <Line label="Commission" value={money(estimate.costs.commission)} />
        <Line label="Percent/regulatory fees" value={money(estimate.costs.percentFee + estimate.costs.regulatoryFee)} />
        <Line label="Spread/slippage cost" value={money(estimate.costs.spreadCost + estimate.costs.slippageCost)} />
        <Line label={side === "buy" ? "Estimated cash needed" : "Estimated proceeds"} value={money(estimate.cashImpact)} />
        <Line label="Owned" value={`${number(owned)} shares`} />
      </div>

      {holding ? (
        <div className="mt-4 rounded border border-white/10 bg-black/20 p-3 text-sm">
          <p className="font-medium text-white">Position preview</p>
          <div className="mt-3 space-y-2">
            <Line label="Average buy price" value={money(holding.averageCost)} />
            <Line label="Unrealized P/L" value={`${money((quote.price - holding.averageCost) * owned)} (${percent(((quote.price - holding.averageCost) / holding.averageCost) * 100)})`} />
            <Line label="Estimated sell value" value={money(sellGross - estimate.directFees)} />
            <Line label="Estimated sell P/L" value={`${money(estimatedSellProfit)} (${percent(estimatedSellPercent)})`} />
            <Line label="Break-even price" value={breakEvenPrice ? money(breakEvenPrice) : "-"} />
          </div>
        </div>
      ) : null}

      {cannotMarketTrade ? <p className="mt-4 rounded border border-amber-300/20 bg-amber-400/10 p-3 text-sm text-amber-100">Use a pending limit/stop/take-profit order or wait for a fresh live/extended-hours quote.</p> : null}
      {exceedsCash ? <p className="mt-3 text-sm text-rose-200">This buy exceeds available cash after estimated fees.</p> : null}
      {exceedsShares ? <p className="mt-3 text-sm text-rose-200">You cannot sell more shares than you own.</p> : null}

      <motion.button
        whileTap={{ scale: 0.98 }}
        type="button"
        onClick={submit}
        disabled={disabled}
        className={`mt-5 flex w-full items-center justify-center gap-2 rounded px-4 py-3 font-semibold text-slate-950 transition disabled:cursor-not-allowed disabled:opacity-70 ${side === "buy" ? "bg-emerald-400 hover:bg-emerald-300" : "bg-rose-400 hover:bg-rose-300"}`}
      >
        {side === "buy" ? <ShoppingCart size={18} /> : <TrendingDown size={18} />}
        {submitting ? "Checking latest quote..." : orderType === "market" ? `${side === "buy" ? "Buy" : "Sell"} market order` : "Place pending order"}
      </motion.button>
      {message ? <p className="mt-3 rounded border border-white/10 bg-white/5 p-3 text-sm text-slate-300">{message}</p> : null}
      <p className="mt-4 text-xs text-slate-500">Paper order only. This ticket never routes orders to a broker and cannot place real trades.</p>
    </Card>
  );
}

function PriceInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="mt-4 block text-sm text-slate-400">
      {label}
      <input
        type="number"
        min="0"
        step="0.01"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded border border-white/10 bg-[#0b1017] px-3 py-3 text-white outline-none transition focus:border-emerald-300"
      />
    </label>
  );
}

function orderTypeLabel(type: OrderType) {
  if (type === "stop-loss") return "Stop loss";
  if (type === "take-profit") return "Take profit";
  return type[0].toUpperCase() + type.slice(1);
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-200">{value}</span>
    </div>
  );
}

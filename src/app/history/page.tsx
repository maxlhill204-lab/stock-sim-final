"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card, EmptyState, PageHeader, Pill } from "@/components/ui";
import { useSimulator } from "@/hooks/use-simulator";
import { dateTime, money, number } from "@/lib/format";
import type { TradeSide } from "@/lib/types";

export default function HistoryPage() {
  const simulator = useSimulator();
  const [ticker, setTicker] = useState("");
  const [side, setSide] = useState<TradeSide | "all">("all");
  const trades = useMemo(
    () =>
      simulator.state.trades.filter((trade) => {
        const tickerMatch = ticker ? trade.symbol.includes(ticker.toUpperCase()) : true;
        const sideMatch = side === "all" ? true : trade.side === side;
        return tickerMatch && sideMatch;
      }),
    [simulator.state.trades, ticker, side],
  );

  function reset() {
    if (window.confirm("Reset the paper trading account? This clears holdings and order history but keeps your watchlist.")) {
      simulator.resetAccount();
    }
  }

  return (
    <AppShell>
      <PageHeader title="Order History" eyebrow="Paper order log">
        <button type="button" onClick={reset} className="rounded border border-rose-300/30 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-400/10">Reset account</button>
      </PageHeader>
      <Card className="mb-5">
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <input value={ticker} onChange={(event) => setTicker(event.target.value)} placeholder="Filter by ticker" className="rounded border border-white/10 bg-[#0b1017] px-3 py-3 text-white outline-none focus:border-emerald-300" />
          <select value={side} onChange={(event) => setSide(event.target.value as TradeSide | "all")} className="rounded border border-white/10 bg-[#0b1017] px-3 py-3 text-white outline-none focus:border-emerald-300">
            <option value="all">All trades</option>
            <option value="buy">Buy orders</option>
            <option value="sell">Sell orders</option>
          </select>
        </div>
      </Card>
      <Card>
        {trades.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.16em] text-slate-500">
                <tr className="border-b border-white/10">
                  <th className="py-3">Date</th>
                  <th className="px-3 py-3">Side</th>
                  <th className="px-3 py-3">Ticker</th>
                  <th className="px-3 py-3">Company</th>
                  <th className="px-3 py-3 text-right">Quantity</th>
                  <th className="px-3 py-3 text-right">Price</th>
                  <th className="px-3 py-3 text-right">Fee</th>
                  <th className="px-3 py-3 text-right">Realised P/L</th>
                  <th className="py-3 pl-3 text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((trade) => (
                  <tr key={trade.id} className="border-b border-white/6">
                    <td className="py-4 text-slate-300">{dateTime(trade.timestamp)}</td>
                    <td className={`px-3 py-4 font-semibold ${trade.side === "buy" ? "text-emerald-300" : "text-rose-300"}`}>{trade.side.toUpperCase()}</td>
                    <td className="px-3 py-4 font-semibold text-white">{trade.symbol}</td>
                    <td className="px-3 py-4 text-slate-300">{trade.companyName}</td>
                    <td className="px-3 py-4 text-right">{number(trade.quantity)}</td>
                    <td className="px-3 py-4 text-right">{money(trade.price)}</td>
                    <td className="px-3 py-4 text-right">{money(trade.fee)}</td>
                    <td className={`px-3 py-4 text-right ${(trade.realizedProfitLoss ?? 0) >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{trade.side === "sell" ? money(trade.realizedProfitLoss ?? 0) : "-"}</td>
                    <td className="py-4 pl-3 text-right text-white">{money(trade.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No matching orders" body="Completed paper buys and sells will be recorded here." />
        )}
      </Card>

      <Card className="mt-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Order status</h2>
          <Pill tone="neutral">{simulator.state.orders.length} orders</Pill>
        </div>
        {simulator.state.orders.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.16em] text-slate-500">
                <tr className="border-b border-white/10">
                  <th className="py-3">Created</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Side</th>
                  <th className="px-3 py-3">Ticker</th>
                  <th className="px-3 py-3 text-right">Quantity</th>
                  <th className="px-3 py-3 text-right">Est. price</th>
                  <th className="px-3 py-3 text-right">Fill</th>
                  <th className="py-3 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {simulator.state.orders.map((order) => (
                  <tr key={order.id} className="border-b border-white/6">
                    <td className="py-4 text-slate-300">{dateTime(order.createdAt)}</td>
                    <td className="px-3 py-4"><Pill tone={order.status === "filled" ? "gain" : order.status === "cancelled" ? "neutral" : order.status === "rejected" ? "loss" : "warn"}>{order.status}</Pill></td>
                    <td className="px-3 py-4 text-slate-300">{order.orderType}</td>
                    <td className={`px-3 py-4 font-semibold ${order.side === "buy" ? "text-emerald-300" : "text-rose-300"}`}>{order.side.toUpperCase()}</td>
                    <td className="px-3 py-4 font-semibold text-white">{order.symbol}</td>
                    <td className="px-3 py-4 text-right">{number(order.quantity)}</td>
                    <td className="px-3 py-4 text-right">{order.estimatedPrice ? money(order.estimatedPrice) : "-"}</td>
                    <td className="px-3 py-4 text-right">{order.fillPrice ? money(order.fillPrice) : "-"}</td>
                    <td className="py-4 pl-3 text-right">
                      {order.status === "pending" ? (
                        <button type="button" onClick={() => simulator.cancelPendingOrder(order.id)} className="rounded border border-white/10 px-3 py-2 text-slate-200 hover:border-rose-300">Cancel</button>
                      ) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No orders yet" body="Market and pending paper orders will appear here." />
        )}
      </Card>
    </AppShell>
  );
}

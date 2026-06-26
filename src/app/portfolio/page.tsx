"use client";

import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Card, EmptyState, PageHeader, Pill, StatCard } from "@/components/ui";
import { useQuotes } from "@/hooks/use-market";
import { useSimulator } from "@/hooks/use-simulator";
import { money, number, percent } from "@/lib/format";
import { portfolioSummary } from "@/lib/portfolio";

export default function PortfolioPage() {
  const simulator = useSimulator();
  const { quotes, error } = useQuotes(simulator.ownedSymbols, { priority: "watchlist" });
  const summary = portfolioSummary(simulator.state, quotes);

  return (
    <AppShell>
      <PageHeader title="Portfolio" eyebrow="Open virtual positions" />
      <div className="mb-5 grid gap-4 md:grid-cols-4">
        <StatCard label="Total Account Value" value={money(summary.totalValue)} />
        <StatCard label="Cash Available" value={money(summary.cash)} />
        <StatCard label="Market Value" value={money(summary.holdingsValue)} />
        <StatCard label="Unrealised P/L" value={money(summary.unrealizedProfitLoss)} tone={summary.unrealizedProfitLoss >= 0 ? "gain" : "loss"} />
        <StatCard label="Realised P/L" value={money(summary.realizedProfitLoss)} tone={summary.realizedProfitLoss >= 0 ? "gain" : "loss"} />
        <StatCard label="Daily Gain/Loss" value={money(summary.dailyGainLoss)} tone={summary.dailyGainLoss >= 0 ? "gain" : "loss"} />
        <StatCard label="All-Time Gain/Loss" value={money(summary.allTimeGainLoss)} tone={summary.allTimeGainLoss >= 0 ? "gain" : "loss"} />
        <StatCard label="Fees Paid" value={money(summary.feesPaid)} />
      </div>
      {error ? <div className="mb-5"><Pill tone="loss">{error}</Pill></div> : null}
      <Card>
        {summary.holdings.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.16em] text-slate-500">
                <tr className="border-b border-white/10">
                  <th className="py-3">Ticker</th>
                  <th className="px-3 py-3">Company</th>
                  <th className="px-3 py-3 text-right">Quantity</th>
                  <th className="px-3 py-3 text-right">Average Cost</th>
                  <th className="px-3 py-3 text-right">Latest Price</th>
                  <th className="px-3 py-3">Freshness</th>
                  <th className="px-3 py-3 text-right">Market Value</th>
                  <th className="px-3 py-3 text-right">Unrealised P/L</th>
                  <th className="py-3 pl-3 text-right">Trade</th>
                </tr>
              </thead>
              <tbody>
                {summary.holdings.map((holding) => (
                  <tr key={holding.symbol} className="border-b border-white/6">
                    <td className="py-4 font-semibold text-white">{holding.symbol}</td>
                    <td className="px-3 py-4 text-slate-300">{holding.companyName}</td>
                    <td className="px-3 py-4 text-right">{number(holding.quantity)}</td>
                    <td className="px-3 py-4 text-right">{money(holding.averageCost)}</td>
                    <td className="px-3 py-4 text-right">{money(holding.currentPrice)}</td>
                    <td className="px-3 py-4">{holding.quoteFresh ? <Pill tone="gain">Fresh</Pill> : <Pill tone="warn">Using cost basis</Pill>}</td>
                    <td className="px-3 py-4 text-right text-white">{money(holding.currentValue)}</td>
                    <td className={`px-3 py-4 text-right ${holding.gainLoss >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{money(holding.gainLoss)} ({percent(holding.gainLossPercent)})</td>
                    <td className="py-4 pl-3 text-right"><Link href={`/stock/${holding.symbol}`} className="rounded border border-white/10 px-3 py-2 text-slate-200 hover:border-emerald-300">Buy/Sell</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Portfolio is empty" body="Your paper holdings will appear here after you buy shares with virtual cash." />
        )}
      </Card>
    </AppShell>
  );
}

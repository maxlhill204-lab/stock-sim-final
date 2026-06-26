"use client";

import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card, EmptyState, PageHeader, Pill, StatCard } from "@/components/ui";
import { useQuotes } from "@/hooks/use-market";
import { useSimulator } from "@/hooks/use-simulator";
import { money, percent } from "@/lib/format";
import { portfolioSummary } from "@/lib/portfolio";

export default function DashboardPage() {
  const simulator = useSimulator();
  const dashboardSymbols = [...new Set([...simulator.ownedSymbols, ...simulator.state.watchlist])];
  const { quotes, error } = useQuotes(dashboardSymbols, { priority: "watchlist" });
  const summary = portfolioSummary(simulator.state, quotes);
  const profitTone = summary.unrealizedProfitLoss >= 0 ? "gain" : "loss";

  return (
    <AppShell>
      <PageHeader title="Dashboard" eyebrow="Paper trading">
        <Link href="/markets" className="inline-flex items-center gap-2 rounded bg-emerald-400 px-4 py-2 text-sm font-semibold text-[#07100c] hover:bg-emerald-300">
          <Search size={17} /> Find stocks
        </Link>
      </PageHeader>

      {error ? <div className="mb-5"><Pill tone="loss">{error}</Pill></div> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Buying Power" value={money(summary.buyingPower)} detail="Available virtual cash balance" />
        <StatCard label="Portfolio Value" value={money(summary.totalValue)} detail={`${money(summary.holdingsValue)} market value`} />
        <StatCard label="Unrealised P/L" value={money(summary.unrealizedProfitLoss)} detail={`${percent(summary.profitLossPercent)} total return`} tone={profitTone} />
        <StatCard label="Daily gain/loss" value={money(summary.dailyGainLoss)} detail="Based on quote change where available" tone={summary.dailyGainLoss >= 0 ? "gain" : "loss"} />
        <StatCard label="Average Cost Basis" value={money(summary.investedAmount)} detail="Cost basis of open positions" />
        <StatCard label="Realised P/L" value={money(summary.realizedProfitLoss)} detail="Closed paper positions" tone={summary.realizedProfitLoss >= 0 ? "gain" : "loss"} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Open positions</h2>
            <Link href="/portfolio" className="text-sm text-emerald-300 hover:text-emerald-200">Portfolio</Link>
          </div>
          {summary.holdings.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="text-xs uppercase tracking-[0.16em] text-slate-500">
                  <tr className="border-b border-white/10">
                    <th className="py-3">Symbol</th>
                    <th className="px-3 py-3 text-right">Qty</th>
                    <th className="px-3 py-3 text-right">Value</th>
                    <th className="px-3 py-3 text-right">Gain/Loss</th>
                    <th className="py-3 pl-3 text-right">Open</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.holdings.map((holding) => (
                    <tr key={holding.symbol} className="border-b border-white/6">
                      <td className="py-4 font-semibold text-white">{holding.symbol}<p className="text-xs font-normal text-slate-500">{holding.companyName}</p></td>
                      <td className="px-3 py-4 text-right text-slate-300">{holding.quantity.toFixed(4)}</td>
                      <td className="px-3 py-4 text-right text-white">{money(holding.currentValue)}</td>
                      <td className={`px-3 py-4 text-right ${holding.gainLoss >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{money(holding.gainLoss)} ({percent(holding.gainLossPercent)})</td>
                      <td className="py-4 pl-3 text-right"><Link href={`/stock/${holding.symbol}`} className="inline-flex size-9 items-center justify-center rounded border border-white/10 hover:border-emerald-300"><ArrowUpRight size={16} /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No open positions yet" body="Search for a ticker, review the latest quote, and place a paper buy order." />
          )}
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-white">Watchlist</h2>
          <div className="mt-4 space-y-3">
            {simulator.state.watchlist.slice(0, 6).map((symbol) => (
              <Link key={symbol} href={`/stock/${symbol}`} className="flex items-center justify-between rounded border border-white/8 bg-black/15 p-3 hover:border-emerald-300/40">
                <span className="font-semibold text-white">{symbol}</span>
                <span className={(quotes[symbol]?.percentChange ?? 0) >= 0 ? "text-emerald-300" : "text-rose-300"}>{quotes[symbol] ? percent(quotes[symbol].percentChange) : "Open"}</span>
              </Link>
            ))}
            {!simulator.state.watchlist.length ? <Pill tone="warn">Your watchlist is empty</Pill> : null}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

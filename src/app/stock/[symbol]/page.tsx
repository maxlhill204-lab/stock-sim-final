"use client";

import { use, useState } from "react";
import { Check, Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { StockChart } from "@/components/stock-chart";
import { TradeTicket } from "@/components/trade-ticket";
import { Card, PageHeader, Pill, StatCard } from "@/components/ui";
import { useQuotes, useStockBundle } from "@/hooks/use-market";
import { useSimulator } from "@/hooks/use-simulator";
import { compact, money, percent } from "@/lib/format";
import { marketSessionLabel } from "@/lib/market-hours";
import { clientQuote } from "@/lib/market-data";

const ranges = ["1D", "1W", "1M", "6M", "1Y", "5Y"];

export default function StockDetailPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = use(params);
  const normalized = symbol.toUpperCase();
  const [range, setRange] = useState("1M");
  const [watchlistMessage, setWatchlistMessage] = useState(false);
  const { bundle, loading, error } = useStockBundle(normalized, range);
  const { quotes: liveQuotes } = useQuotes([normalized], { priority: "active" });
  const simulator = useSimulator();
  const holding = simulator.state.holdings.find((item) => item.symbol === normalized);
  const quote = liveQuotes[normalized] ?? bundle?.quote;

  return (
    <AppShell>
      <PageHeader title={bundle?.profile.name ?? normalized} eyebrow={normalized}>
        <button
          type="button"
          onClick={() => {
            simulator.addToWatchlist(normalized);
            setWatchlistMessage(true);
            window.setTimeout(() => setWatchlistMessage(false), 1400);
          }}
          className={`inline-flex items-center gap-2 rounded border px-4 py-2 text-sm font-semibold transition ${watchlistMessage ? "border-emerald-300 bg-emerald-400/12 text-emerald-200" : "border-white/10 text-slate-200 hover:border-emerald-300"}`}
        >
          {watchlistMessage ? <Check size={17} /> : <Plus size={17} />}
          {watchlistMessage ? "Added" : "Watchlist"}
        </button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-2">
        <Pill tone={quote?.tradeable ? "gain" : "neutral"}>{marketSessionLabel(quote?.session ?? bundle?.marketStatus)}</Pill>
        <Pill tone={quote?.stale ? "loss" : "neutral"}>{quote?.stale ? "Stale quote" : quote?.cached ? "Cached quote" : "Finnhub quote"}</Pill>
        {quote?.lastUpdatedLabel ? <Pill tone="neutral">{quote.lastUpdatedLabel}</Pill> : null}
        {bundle?.clock ? <Pill>{bundle.clock.label}</Pill> : null}
        {loading ? <Pill>Loading...</Pill> : null}
        {error ? <Pill tone="loss">{error}</Pill> : null}
      </div>

      {bundle && quote ? (
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <div className="space-y-5">
            <Card>
              <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-4xl font-semibold text-white">{money(quote.price, bundle.profile.currency ?? "USD")}</p>
                  <p className={quote.percentChange >= 0 ? "mt-1 text-emerald-300" : "mt-1 text-rose-300"}>
                    {money(quote.change)} {percent(quote.percentChange)}
                  </p>
                  {quote.staleReason ? <p className="mt-2 max-w-xl text-sm text-amber-200">{quote.staleReason}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ranges.map((item) => (
                    <button key={item} type="button" onClick={() => setRange(item)} className={`rounded px-3 py-2 text-sm font-medium ${range === item ? "bg-emerald-400 text-[#07100c]" : "border border-white/10 text-slate-300 hover:border-emerald-300"}`}>{item}</button>
                  ))}
                </div>
              </div>
              <StockChart key={`${normalized}-${range}`} data={bundle.candles} />
            </Card>

            <div className="grid gap-4 md:grid-cols-3">
              <StatCard label="Open" value={money(quote.open)} />
              <StatCard label="High" value={money(quote.high)} />
              <StatCard label="Low" value={money(quote.low)} />
              <StatCard label="Previous close" value={money(quote.previousClose)} />
              <StatCard label="Market cap" value={compact(bundle.profile.marketCapitalization ? bundle.profile.marketCapitalization * 1_000_000 : undefined)} />
              <StatCard label="Exchange" value={bundle.profile.exchange ?? "N/A"} />
            </div>

            <Card>
              <h2 className="text-lg font-semibold text-white">Company profile</h2>
              <div className="mt-4 grid gap-3 text-sm md:grid-cols-2">
                <Info label="Industry" value={bundle.profile.industry ?? "N/A"} />
                <Info label="Country" value={bundle.profile.country ?? "N/A"} />
                <Info label="Currency" value={bundle.profile.currency ?? "USD"} />
                <Info label="Website" value={bundle.profile.weburl ?? "N/A"} />
              </div>
            </Card>
          </div>

          <TradeTicket
            symbol={normalized}
            companyName={bundle.profile.name}
            quote={quote}
            cash={simulator.state.cash}
            holding={holding}
            settings={simulator.state.settings}
            state={simulator.state}
            onTrade={async ({ side, quantity, orderType, limitPrice, stopPrice, takeProfitPrice }) => {
              const latestQuote = await clientQuote(normalized);
              simulator.placeOrder({ symbol: normalized, companyName: bundle.profile.name, side, quantity, orderType, quote: latestQuote, limitPrice, stopPrice, takeProfitPrice });
            }}
          />
        </div>
      ) : (
        <Card>{error ? `Market data unavailable: ${error}` : "Loading market data..."}</Card>
      )}
    </AppShell>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-white/8 bg-black/15 p-3">
      <p className="text-xs uppercase tracking-[0.16em] text-slate-500">{label}</p>
      <p className="mt-1 break-words text-slate-200">{value}</p>
    </div>
  );
}

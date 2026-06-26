"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card, EmptyState, PageHeader, Pill } from "@/components/ui";
import { QuoteTable } from "@/components/quote-table";
import { useQuotes, useSearch } from "@/hooks/use-market";
import { useSimulator } from "@/hooks/use-simulator";
import { marketDirectory, marketSectors } from "@/lib/market-universe";

const QUOTE_BATCH_SIZE = 36;

export default function MarketsPage() {
  const [query, setQuery] = useState("");
  const [selectedSector, setSelectedSector] = useState("All");
  const [visibleCount, setVisibleCount] = useState(QUOTE_BATCH_SIZE);
  const { results, loading, error } = useSearch(query);
  const simulator = useSimulator();
  const directoryItems = useMemo(
    () => marketDirectory.filter((item) => selectedSector === "All" || item.sector === selectedSector),
    [selectedSector],
  );
  const visibleDirectory = directoryItems.slice(0, visibleCount);
  const symbols = useMemo(
    () => (results.length ? results.map((item) => item.symbol) : visibleDirectory.map((item) => item.symbol)),
    [results, visibleDirectory],
  );
  const names = useMemo(
    () =>
      Object.fromEntries(
        (results.length
          ? results.map((item) => [item.symbol, item.description])
          : visibleDirectory.map((item) => [item.symbol, `${item.name} - ${item.sector}`])),
      ),
    [results, visibleDirectory],
  );
  const { quotes, quoteErrors, error: quoteError } = useQuotes(symbols, { priority: "background" });

  function chooseSector(sector: string) {
    setSelectedSector(sector);
    setVisibleCount(QUOTE_BATCH_SIZE);
  }

  return (
    <AppShell>
      <PageHeader title="Markets" eyebrow="Browse and search" />
      <Card className="mb-5">
        <label className="flex items-center gap-3 rounded border border-white/10 bg-black/20 px-4 py-3">
          <Search size={20} className="text-slate-500" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ticker or company name" className="w-full bg-transparent text-white outline-none placeholder:text-slate-600" />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <Pill tone="neutral">Scrollable market directory</Pill>
          <Pill tone="neutral">Quotes load in batches to respect API limits</Pill>
          {loading ? <Pill>Searching...</Pill> : null}
          {error ? <Pill tone="loss">{error}</Pill> : null}
          {quoteError ? <Pill tone="loss">{quoteError}</Pill> : null}
        </div>
      </Card>

      {!query.trim() ? (
        <div className="mb-5 overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2">
            {marketSectors.map((sector) => (
              <button
                key={sector}
                type="button"
                onClick={() => chooseSector(sector)}
                className={`rounded border px-4 py-2 text-sm font-semibold transition ${selectedSector === sector ? "border-emerald-300 bg-emerald-400 text-[#07100c]" : "border-white/10 text-slate-300 hover:border-emerald-300"}`}
              >
                {sector}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <Card>
        {symbols.length ? (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-white">{query.trim() ? "Search results" : `${selectedSector} markets`}</h2>
                <p className="mt-1 text-sm text-slate-400">
                  {query.trim() ? `${results.length} matches from Finnhub search` : `Showing ${visibleDirectory.length} of ${directoryItems.length} symbols`}
                </p>
              </div>
              {!query.trim() && visibleCount < directoryItems.length ? (
                <button type="button" onClick={() => setVisibleCount((count) => count + QUOTE_BATCH_SIZE)} className="rounded border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-emerald-300">
                  Load more
                </button>
              ) : null}
            </div>
            <div className="max-h-[68vh] overflow-auto pr-1">
              <QuoteTable symbols={symbols} quotes={quotes} quoteErrors={quoteErrors} names={names} onAdd={simulator.addToWatchlist} />
            </div>
            {results.length ? (
              <div className="mt-4 grid gap-2 md:grid-cols-2">
                {results.slice(0, 8).map((item) => (
                  <Link key={`${item.symbol}-${item.description}`} href={`/stock/${item.symbol}`} className="rounded border border-white/8 bg-black/15 p-3 hover:border-emerald-300/40">
                    <p className="font-semibold text-white">{item.displaySymbol}</p>
                    <p className="text-sm text-slate-400">{item.description}</p>
                  </Link>
                ))}
              </div>
            ) : null}
          </>
        ) : (
          <EmptyState title="No results" body="Try a different ticker or company name." />
        )}
      </Card>
    </AppShell>
  );
}

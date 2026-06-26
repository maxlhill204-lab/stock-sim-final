"use client";

import { AppShell } from "@/components/app-shell";
import { QuoteTable } from "@/components/quote-table";
import { Card, EmptyState, PageHeader, Pill } from "@/components/ui";
import { useQuotes } from "@/hooks/use-market";
import { useSimulator } from "@/hooks/use-simulator";

export default function WatchlistPage() {
  const simulator = useSimulator();
  const { quotes, quoteErrors, error } = useQuotes(simulator.state.watchlist, { priority: "watchlist" });
  return (
    <AppShell>
      <PageHeader title="Watchlist" eyebrow="Tracked symbols" />
      {error ? <div className="mb-5"><Pill tone="loss">{error}</Pill></div> : null}
      <Card>
        {simulator.state.watchlist.length ? (
          <QuoteTable symbols={simulator.state.watchlist} quotes={quotes} quoteErrors={quoteErrors} onRemove={simulator.removeFromWatchlist} removeMode />
        ) : (
          <EmptyState title="No watched symbols" body="Use Markets or a stock detail page to add tickers to your watchlist." />
        )}
      </Card>
    </AppShell>
  );
}

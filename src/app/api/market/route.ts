import { NextRequest, NextResponse } from "next/server";
import { getErrorMessage, getErrorStatus } from "@/lib/finnhub";
import { serverBundle, serverQuotes, serverSearch } from "@/lib/market-data";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");
  const apiKey = process.env.FINNHUB_API_KEY;

  if (action === "search") {
    const query = searchParams.get("q")?.trim() ?? "";
    if (!query) return NextResponse.json({ data: [], demo: false });
    try {
      return NextResponse.json(await serverSearch(query, apiKey));
    } catch (error) {
      return NextResponse.json({ error: getErrorMessage(error), data: [], demo: false }, { status: getErrorStatus(error) });
    }
  }

  if (action === "bundle") {
    const symbol = searchParams.get("symbol")?.trim() ?? "AAPL";
    const range = searchParams.get("range") ?? "1M";
    try {
      return NextResponse.json(await serverBundle(symbol, range, apiKey));
    } catch (error) {
      return NextResponse.json({ error: getErrorMessage(error), data: null, demo: false }, { status: getErrorStatus(error) });
    }
  }

  if (action === "quotes") {
    const symbols = searchParams.get("symbols")?.split(",") ?? [];
    try {
      return NextResponse.json(await serverQuotes(symbols, apiKey));
    } catch (error) {
      return NextResponse.json({ error: getErrorMessage(error), data: null, demo: false }, { status: getErrorStatus(error) });
    }
  }

  return NextResponse.json({ error: "Unknown market action." }, { status: 400 });
}

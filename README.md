# PaperTrail Paper Trading

PaperTrail is a Next.js paper trading platform. It uses virtual capital, stores a versioned browser backup, can optionally sync accounts to Firebase, and fetches stock quotes from Finnhub through server-side API routes.

This app never places real trades, never connects to a brokerage, and never asks for banking details.

## Features

- Dashboard with buying power, cash, portfolio value, market value, unrealised P/L, realised P/L, fees paid, and watchlist quotes.
- Stock search by ticker or company name through Finnhub.
- Stock detail pages with latest quote, quote stats, company profile, optional historical candles, and a paper buy/sell ticket.
- Paper buy and sell orders with fractional share support, average-cost accounting, stale-quote validation, configurable fees, spread/slippage simulation, and realised P/L on sells.
- Market, limit, stop-loss, and take-profit paper orders with filled, pending, and cancelled status.
- Portfolio, watchlist, trade history, order history, and settings pages.
- Versioned `localStorage` persistence with automatic migration from `paper-trail-simulator-v1` to `paper-trail-simulator-v2`.
- Optional Firebase Auth and Firestore cloud sync plus JSON export/import backups.
- Server-side Finnhub quote cache to reduce free API rate-limit pressure.

## Tech Stack

- Next.js App Router
- TypeScript
- React
- Tailwind CSS
- Framer Motion
- Recharts
- lucide-react
- Firebase

## Finnhub Setup

Create a file called `.env.local` in the project root and add:

```bash
FINNHUB_API_KEY=your_api_key_here
```

The key is only read on the server through `process.env.FINNHUB_API_KEY`. Frontend code calls local backend routes such as `/api/quote?symbol=AAPL` and never calls Finnhub directly.

`.env.local` is included in `.gitignore` so the API key does not get uploaded to GitHub.

## Optional Firebase Setup

Cloud saving is disabled unless these public Firebase web app variables are present:

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_firebase_app_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=optional_storage_bucket
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=optional_sender_id
```

Enable Email/Password authentication in Firebase Auth and create Firestore rules appropriate for per-user documents in `paperTrailAccounts/{userId}`.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

Useful checks:

```bash
curl "http://localhost:3000/api/quote?symbol=AAPL"
npm run lint
npm run build
```

## API Routes

- `/api/quote?symbol=AAPL` returns one latest Finnhub quote.
- `/api/quote?symbols=AAPL,MSFT,NVDA` returns multiple latest Finnhub quotes.
- `/api/market?action=search&q=Apple` searches symbols through Finnhub.
- `/api/market?action=bundle&symbol=AAPL&range=1M` returns detail-page data.

Quotes are cached per ticker for about 5 seconds on the server. The UI polls active stock pages more frequently than large/background lists, and every quote carries a source timestamp, market session, freshness state, and stale-trading warning.

## Deploy to Vercel

1. Push this project to GitHub.
2. Import the repository into Vercel.
3. Add `FINNHUB_API_KEY` in Vercel Project Settings.
4. Add the `NEXT_PUBLIC_FIREBASE_*` variables if cloud sync should be enabled.
5. Redeploy after adding or changing environment variables.

Vercel will run `next build` automatically.

## Scripts

```bash
npm run dev
npm run lint
npm run build
npm run start
```

## Data Safety

- Existing browser saves under `paper-trail-simulator-v1` are copied into the v2 schema on first run.
- The old v1 key is not deleted during migration.
- Portfolio, settings, watchlist, trades, orders, and fees are saved under `paper-trail-simulator-v2`.
- Firestore sync is optional and keeps local storage as a cache/backup.
- Settings includes JSON export/import buttons for manual backups.
- Clearing browser storage can still remove local backups, so export JSON before doing that if cloud sync is not configured.
- Free market APIs may be delayed, incomplete for some symbols, or rate-limited.

## Market Realism

- US market sessions are classified as pre-market, regular, after-hours, closed, weekend, or holiday.
- Instant market orders are disabled when the quote is stale or when the market is closed without a valid live/extended-hours quote.
- Portfolio valuation avoids using stale quotes for instant trading decisions.
- All filled trades record execution price, quote price, fees, and order status.

## Disclaimer

Paper trading only. Market data may be delayed. Not financial advice.

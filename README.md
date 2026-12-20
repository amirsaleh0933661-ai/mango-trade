# Mango Trade

A Persian-first trading terminal prototype with live public cryptocurrency market data.

## Live market terminal

- Binance Spot public market data: live ticker prices, 24-hour statistics, candlestick history and streaming candle updates.
- Interactive candlestick chart powered by TradingView Lightweight Charts, with volume and moving averages (MA20 / MA50).
- Multiple timeframes, symbol watchlist and recent aggregate trade flow.
- Public market endpoints do not require an API key. The app does not request, store or use exchange credentials.

## Important scope and limitations

- Live market feed currently covers Binance Spot crypto pairs only. Stocks, forex, indices and commodities require separate market-data providers and may require API keys or paid data plans.
- Order-flow panel shows recent public aggregate trades; it is not a full depth-of-market/order-book visualization.
- No exchange account connection, order execution, deposits, withdrawals, or broker connectivity.
- Trade journal and preferences remain local to the current browser using localStorage. There are no secure accounts or cloud synchronization.
- Market access can vary by network, region, provider policy or browser restrictions. If Binance data is blocked, the terminal may show a connection error.
- This is a market-data and journaling prototype, not investment advice.

## Run locally

Open `index.html` in a modern browser with internet access.

## Data sources and libraries

- Binance Spot public REST API and WebSocket market streams.
- TradingView Lightweight Charts (Apache 2.0).

## GitHub Pages

The site is deployed from the repository's GitHub Actions workflow.


## Advanced live chart terminal
- Searchable universe of active Binance Spot USDT pairs (top 100 by quote volume in the live watchlist; search across the returned USDT universe).
- Live candlesticks across 1m, 5m, 15m, 1h, 4h, 1d and 1w intervals.
- Toggleable SMA 20, SMA 50, volume histogram and candlestick-pattern markers.
- Automatic pattern recognition on completed candles: Doji, Hammer, Inverted Hammer, Shooting Star, Bullish/Bearish Engulfing, Morning/Evening Star, Piercing Line, Dark Cloud Cover, Three White Soldiers and Three Black Crows.
- Pattern cards explain the detected formation and show its time. Pattern detection is educational, not a trading signal.
- Public Binance market data only. No exchange account connection, no private keys, no order placement. Availability may vary by network or region.


## Mango Trade 0.2.0 quality pass
- Repaired navigation and layout controls that previously treated a single DOM element as a collection.
- Added a custom inline SVG mango-and-candlestick brand mark.
- Improved the risk calculator so estimated entry and exit fees affect position sizing, net target profit, maximum loss and net reward-to-risk; invalid zero-distance setups are rejected.
- Hardened WebSocket lifecycle handling so sockets closed during symbol/timeframe changes do not reconnect as stale duplicate feeds.
- Pattern scanner can scan up to 100 high-volume USDT Spot pairs, reports failed market requests, and clears results when the timeframe changes.
- Updated pattern count to reflect the actual number of completed candles loaded.
- Ran JavaScript syntax checks, DOM-ID coverage checks, and simulated interaction smoke tests for navigation, modal, journal save/PnL/CSV, calculator, layout, symbol search/selection, watchlist sorting, chart timeframes, indicators, scanner controls/results and chart fit.
- Live exchange connectivity and pixel-level browser rendering still depend on the user's browser, network and Binance regional availability.


## Mango Trade 0.3.0 — trade intelligence
- Trade entry modal can fetch the latest public Binance Spot price for a selected crypto pair and fill the entry price. Manual override remains available.
- Added trade-vs-market benchmark analytics for the latest 12 journal entries: trade return after recorded fees, directional market move from the recorded entry price to the latest quote, and relative performance.
- Open trades can display mark-to-market PnL when a current quote has been retrieved.
- Live watchlist now updates row values in place instead of replacing the entire list for every ticker event; it displays price, 24-hour change and quote volume.
- Comparison refreshes on journal changes and periodically while the page is open.
- Historical comparison for legacy records is an entry-price-to-current-price benchmark, not a reconstruction of exact historical candle prices. Only Binance Spot crypto quotes are automatically supported; other asset classes require their own market-data source.

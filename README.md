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

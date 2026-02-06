# Three Risk Dialects

Interactive tools that teach how financial mechanisms actually work, presented in three terminological registers:

- **Beginner** — plain English, no jargon
- **TradFi** — standard institutional finance vocabulary
- **DeFi** — crypto-native framing (perps, liquidation engines, on-chain protocols)

The math is identical across all three. Only the language changes. Toggle freely.

## Labs

| # | Topic | What it covers |
|---|-------|---------------|
| 1 | Drawdown & Recovery | Why a 50% loss needs a 100% gain to recover. S&P 500, Nasdaq, BTC, Nikkei. |
| 2 | Volatility | What annualized vol actually measures. Fat tails vs the bell curve. Real daily returns since 1990. |
| 3 | Order Book | Bid/ask spreads, depth, slippage. Real order book snapshots (BTC vs SHIB). |
| 4 | Leverage & Liquidation | How leverage amplifies returns and why liquidation is path-dependent. |
| 5 | Yield Curve | 35 years of Treasury curves. Inversions, steepening, recession signals. |
| 6 | Bond Duration | Modified duration, convexity. Real ETF performance from the 2022 rate hikes. |
| 7 | Options Payoff | Payoff diagrams, Black-Scholes, time decay, break-even. |
| 8 | Put-Call Parity | The arbitrage identity linking calls, puts, and the underlying. |
| 9 | DCA vs Lump Sum | When dollar-cost averaging helps vs hurts across market regimes. |

Every lab has quizzes targeting specific misconceptions. Wrong answers get mechanistic explanations, not just corrections.

## Using it

Everything in `dist/` is self-contained HTML. No server, no dependencies.

```
open dist/site/index.html
```

## Rebuilding

```
python3 scripts/bundle.py
```

To refresh market data:

```
pip install yfinance
python3 scripts/fetch_data.py
python3 scripts/bundle.py
```

## Data

All embedded data is public: equity prices from Yahoo Finance, Treasury yields from FRED, order books from the Coinbase public API. See `docs/sources.html` for citations.

## License

MIT

# Changelog

## 5.2.0

Everything ChainLens 4 checked is back, and new methods are added on top. Bot detection is the core of the score again.

### Restored
- Bots count on every token. 5.1.0 muted them on large tokens; that is gone. Bot activity and trade patterns carry 30 of 100 points, with all version 4 thresholds and limits.
- Checks: mild repetition, buys without sells per time window, buy and sell balance, buyer trend, whale trades, round amounts, cross-validation, top 5 holders, same-size wallets, insider wallets, contract holdings, deceptive burn, liquidity above valuation, low liquidity ratio, pools per DEX, single pool, liquidity locker with expiry, dead token rate, pump and dump, decline without recovery, age levels, logo, website, X, community, description and CoinGecko.
- Views: holder bubbles and distribution bar, wallet groups, warning banner, summary in plain words, copycat tab, description, trade and Bubblemaps links, all-holders link, circulating supply, decimals, unique buyers and sellers, source statistics and coverage by area, share card preview with copy, quick score and bot ratio in the feed.
- De.Fi, Solscan and Birdeye are connected again with the version 4 calls. They currently refuse keyless requests (404, 404 and 401), so the report shows them as closed until they answer.
- Any chain DexScreener lists can be scanned, as in version 4, for example Tron, Sui and TON.
- A public proxy as the second route to GeckoTerminal.

### Added
- 19 chains: Monad, Berachain, Sonic, Linea, Scroll, Blast, Mantle, zkSync Era, Cronos, Gnosis, Unichain, World Chain, Abstract, HyperEVM, Plasma, Ink, Soneium, PulseChain and opBNB.
- Jupiter token data for Solana: organic volume share, holder count, developer balance and earlier mints. It replaces what Birdeye and Solscan used to give.
- Token description, links, holder count and distribution from GeckoTerminal.
- Buys per buyer is counted from the trades themselves when no source counts wallets.

### Fixed
- The GoPlus locker never answered in version 4, because the request used parameter names the service rejects.
- A token whose trades could not be examined can not reach the top score.

## 5.1.0

Brings back analysis that the 5.0.0 rewrite had dropped, and extends it.

### Restored
- Bot analysis with its own tab and score area: trades per unique wallet by time window, identical sizes, same-second trades, buy streaks, size variety, micro-trades, round amounts, whale trades and sell size compared with buy size.
- The scam pattern overview, now ten patterns that follow the individual checks.
- Trading by time, supply, liquidity owners, and age and size labels for tokens with the same symbol.
- Slow liquidity drain, sandwich risk, continuous decline, short-term volatility, price comparison, cooldown, size limits, external calls, partial honeypot, Honeypot.is warnings, RugCheck risks, trusted lists and GoPlus rug-pull detection.

### Added
- Bot detection per wallet: round trips, timers, fixed sizes and bursts, with an estimate of how many trades are automated.
- Sandwich attacks found from actual trades.
- Trades are read from the blockchain when GeckoTerminal does not answer (EVM chains).

## 5.0.0

A rewrite of the analysis engine as readable ES modules, shared with the WordPress plugin.

### Added
- Robinhood Chain, Arbitrum, Polygon, Optimism and Avalanche.
- Sell and buy simulation with real holders on every EVM chain, without API keys.
- Tracing of the wallet behind a launch, also through launchpad factories.
- Creator registry with evidence-based flags, collected by a scheduled GitHub Action.
- Bytecode inspection, launch sniper detection, per-wallet wash trading analysis and a data coverage figure.
- Fallback sources, circuit breaker, health check, unit tests and a live benchmark.

### Fixed
- Missing data was scored as safe. An empty security response gave 20/20.
- The deployer check searched DexScreener by wallet, which finds nothing, and always reported "First token".
- Any token lock counted as locked liquidity, whatever its size.
- Numeric GoPlus flags were ignored, so locked liquidity and contract holders were missed.
- Team, marketing and deployer wallets were excluded from concentration as "exchanges".

### Removed
- Sources that no longer work without a key: Solscan, Birdeye, De.Fi and Jupiter price v2.
- Public CORS proxies.

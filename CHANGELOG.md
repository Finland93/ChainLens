# Changelog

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
- The MEV and slow-drain patterns, which were derived from liquidity size alone.

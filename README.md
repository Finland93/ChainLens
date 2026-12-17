<p align="center">
  <img src="docs/banner.png" alt="ChainLens — Free multi-chain token safety scanner" width="100%" />
</p>

<h1 align="center">ChainLens</h1>

<p align="center">
  <strong>Free, open-source token safety scanner with real sell simulation and creator tracking</strong>
</p>

<p align="center">
  <a href="https://finland93.github.io/ChainLens/">
    <img src="https://img.shields.io/badge/%E2%96%B6%20Live%20Demo-Open%20ChainLens-8b5cf6?style=for-the-badge" alt="Live Demo — open ChainLens in your browser" />
  </a>
</p>

<p align="center">
  <a href="https://finland93.github.io/ChainLens/">Live demo</a> ·
  <a href="#what-it-checks">What it checks</a> ·
  <a href="#creator-flags">Creator flags</a> ·
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="#contributing">Contributing</a>
</p>

---

## What is ChainLens?

Paste a token address and ChainLens answers four questions: is the trading real or made by bots, can you sell it, what can its owner do to you, and who launched it. It runs in your browser, needs no account, wallet or API key, and shows its evidence.

**Chains:** Solana, Ethereum, BNB Chain, Base, Robinhood Chain, Arbitrum, Polygon, Optimism and Avalanche. Also Monad, Berachain, Sonic, Linea, Scroll, Blast, Mantle, zkSync Era, Cronos, Gnosis, Unichain, World Chain, Abstract, HyperEVM, Plasma, Ink, Soneium, PulseChain and opBNB.

Any other chain on DexScreener, such as Tron, Sui or TON, gets the checks that need no blockchain node.

## What it checks

| Area | How |
|---|---|
| **Bot activity** (15 points) | Buys per unique buyer in six time windows, volume against liquidity, buys without sells, round-trip wallets, timers, organic volume on Solana. Estimates the share of automated trades. |
| **Trade patterns** (15 points) | Identical sizes, same-second bursts, buy streaks, size variety, micro-trades, round amounts, whales, dumping into small buys and sandwich attacks. |
| **Can you sell?** | Moves tokens from real holders, preferably recent buyers, into the pool inside a read-only `eth_call` and measures the tax. Cross-checked with Honeypot.is and GoPlus. |
| **Contract powers** | Mint, pause, blacklist, tax and balance changes, hidden owners and upgradeable code. Reads the bytecode too, so unverified contracts are covered. |
| **Creator history** | Finds the wallet that signed the launch, even behind a launchpad factory, and lists its other tokens, reports and flags. |
| **Liquidity** | Share of the pool that is burned or locked, lock expiry, and withdrawals signed by the creator. |
| **Holders** | Concentration after removing pools, lockers, exchanges and burned supply. Launch snipers, insiders and wallets with identical amounts. |
| **Market** | Collapses, pump and dump, continuous decline and tokens nobody sells. |
| **Public presence** | Links, listings and look-alike tokens. Weighs little, because it is easy to fake. |

## Score and coverage

The 0-100 score is higher for safer tokens. 85+ is low risk, 65-84 moderate, 35-64 elevated, 15-34 high and below 15 extreme.

- **Bots count on every token.** They are 30 of the 100 points, and heavy bot trading limits the score to 50, 40 or 25. Well-known tokens are not exempt: bots trade on them too.
- **Serious findings cap the score.** A token that can not be sold stays near zero however good the rest looks. The report names the finding that set the cap.
- **Missing data is never "safe".** Every unanswered check lowers the coverage figure. When too little is known, the verdict is *Not enough data*.

No scanner catches every scam. A simulation shows the state at this moment, and an owner with the right powers can change it a minute later. Restrictions inside a DEX router or a Uniswap v4 hook are not simulated.

## Creator flags

A scheduled GitHub Action ([collector](collector/collect.js)) watches new pools, records who launched them and checks each token again after 1 h, 6 h, 24 h, 3 d, 7 d and 14 d. The results are published as [`flags.json`](https://raw.githubusercontent.com/Finland93/ChainLens/data/flags.json), free for anyone to use.

| Flag | Evidence required |
|---|---|
| `CONFIRMED_RUG` | A liquidity withdrawal signed by the launching wallet that took at least 80% of the pool, or a withdrawal together with an 80% fall in pool value. Never when at least half of the peak liquidity is still in the token's pools, because that is a move, not a rug. On Solana, a rug recorded by RugCheck. |
| `HONEYPOT_DEPLOYER` | Simulated sells by at least two buyers all fail while buying works and almost nobody has sold. |
| `DEV_DUMP` | The creator sold at least half of its tokens and 5% of supply before the pool lost 80%. |
| `LINKED_TO_RUGGER` | First funded by the same small wallet as a flagged creator. Only on chains with an open explorer: Ethereum and Optimism. |

A token that simply died is never a flag. Flags describe transactions, not people. [Report a wallet](../../issues/new?template=creator_report.md) or [appeal a flag](../../issues/new?template=flag_appeal.md); reports are reviewed by hand before they go into `data/manual-flags.json`.

The registry knows only what it has seen since it was switched on, so it becomes more useful with time.

## Fail-safes

All sources are free and keyless, and any of them can disappear. Each call has a timeout, a failing source is skipped for a minute, and every important question has more than one way to be answered:

| Question | First | Then |
|---|---|---|
| Pools and prices | DexScreener | GeckoTerminal |
| Can it be sold? | Own simulation, Honeypot.is and GoPlus together | Whichever of them answers |
| Solana security | RugCheck and GoPlus together | The mint account, read from RPC |
| Launching wallet | Blockscout | Sourcify, GoPlus, then first mint event from RPC |
| Holders to simulate with | Recent buyers from RPC | GoPlus, Blockscout, recent recipients |
| Blockchain nodes | First public RPC | One to three others per chain. Solana's second node refuses browsers, so it only helps the tools. |
| Bot data | GeckoTerminal | A public proxy, a second attempt, then pool transfers from RPC (EVM) or Jupiter (Solana) |
| Holder count | GoPlus | Jupiter, RugCheck, GeckoTerminal |
| Creator registry | GitHub | jsDelivr |

De.Fi, Solscan and Birdeye stay connected with their old keyless calls. In December 2026 all three refused them, so they count as closed until they answer again.

`npm run health` tests every source. It also runs weekly and fails only when a question has no working source left.

## Run it yourself

No build step and no dependencies. Node 20 or newer is needed only for the tools.

```bash
npm start                            # http://localhost:8000
npm test                             # unit tests
npm run scan -- <address> [chain]    # scan in the terminal
npm run benchmark                    # score known tokens live
npm run sync:wp                      # update the WordPress plugin in ../cryptostack-chainlens
```

It also works from any static host. ES modules do not load from `file://`, so opening `index.html` directly is not supported.

```
core/        Analysis engine: plain data in, plain data out
js/ css/     Web app
collector/   Creator watch
data/        Reviewed manual flags and appeals
tools/       Command line, health check, benchmark, plugin sync
tests/       Unit tests and the benchmark token list
```

To add a chain, add one entry to [`core/chains.js`](core/chains.js). The web app, the collector and the [WordPress plugin](https://github.com/Finland93/cryptostack-chainlens) all read it.

## Privacy

There is no ChainLens server, account or analytics. History and watchlist stay in your browser. Token addresses are sent to the public data sources listed above, which also see your IP address. The website shows ads from A-ADS and a GMGN referral link; the engine and the WordPress plugin contain neither.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Changes to the scoring need a test in `tests/analyze.test.js`.

---

## Disclaimer

ChainLens is an independent research tool. It does **not** constitute financial advice. No score guarantees a token's safety or profitability. Cryptocurrency carries significant risk, including total loss of capital. Always do your own research.

---

## License

[MIT License with Attribution](LICENSE) — free to use, modify and distribute, with a request to credit ChainLens and link back to this repository in public-facing derivatives.

---

<p align="center">
  <sub>Built for traders who'd rather verify than trust. ⭐ the repo if it saved you from a bad trade.</sub>
</p>

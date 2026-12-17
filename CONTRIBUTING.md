# Contributing to ChainLens

Thanks for your interest in improving ChainLens! This guide explains how to contribute effectively.

## How can I contribute?

### 🐛 Report bugs
- Use the [Bug Report](../../issues/new?template=bug_report.md) template
- Include: token address, chain, browser, what happened vs. what you expected
- Screenshots help a lot

### 💡 Suggest features
- Use the [Feature Request](../../issues/new?template=feature_request.md) template
- Explain the problem your feature solves, not just the feature itself

### 🔧 Submit code
1. Fork the repository
2. Create a branch: `git checkout -b fix/description` or `feat/description`
3. Make your changes
4. Test with multiple tokens on multiple chains
5. Open a Pull Request

### 🌍 Translations
- Help translate the UI to reach more people
- Open an issue first to coordinate

## Development setup

```bash
git clone https://github.com/Finland93/ChainLens.git
cd ChainLens
npm start      # http://localhost:8000, Node 20 or newer, nothing to install
npm test
```

## Code guidelines

- Plain ES modules. No build step, frameworks or runtime dependencies.
- `core/` never touches the page. It is shared with the WordPress plugin, so run `npm run sync:wp` after changing it.
- All network calls go through `core/net.js`, which handles timeouts, retries and dead sources.
- Build the page with `js/dom.js`. Never put data from an API into `innerHTML`.
- New sources must be free and usable without a key, and need a fallback.

### Analysis changes

- A check has a status: `pass`, `info`, `warn`, `fail`, `critical` or `unknown`. If no source answered, it is `unknown`, never `pass`.
- Only direct evidence may cap the score near zero. Add a test to `tests/analyze.test.js` for the case you are fixing.
- Run `npm run benchmark` before and after, and mention changed results in the pull request.

## Testing checklist

- [ ] `npm test` passes
- [ ] A scan works on Solana (BONK) and on an EVM chain (PEPE)
- [ ] The layout works at 375 px width
- [ ] No script errors in the console. 404 and 429 answers from sources are normal.

## Pull request process

1. Fill out the PR description completely
2. Reference any related issues
3. One PR per concern — don't mix unrelated changes
4. Be patient and constructive in review discussions

## Code of conduct

See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Be respectful — we're all here to make crypto safer.

## Questions?

Open a [Discussion](../../discussions) or an [Issue](../../issues) for anything that isn't a confirmed bug.

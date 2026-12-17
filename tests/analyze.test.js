import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, classifyHolder } from '../core/analyze.js';

const NOW = 1_800_000_000_000; const W = (i) => '0x' + String(i).padStart(40, '1');
const facts = (over = {}) => ({
  family: 'evm', now: NOW, pools: [], copycats: [], trades: null, gecko: null, honeypot: null, rug: null, sol: null, removals: null, snipers: null, position: { heldPct: 0 },
  market: { totalLiquidity: 120_000, poolCount: 1, createdAt: NOW - 30 * 864e5, change: { h1: 1, h24: 5 }, txns: { h24: { buys: 90, sells: 70 } }, volume: { h24: 50_000 }, fdv: 2e6, info: { websites: [{}], socials: [] } },
  goplus: { openSource: true, mintable: false, hiddenOwner: false, takeBack: false, changeBalance: false, pausable: false, blacklist: false, taxModifiable: false, personalTax: false, honeypot: false, cannotSellAll: false, buyTax: 0, sellTax: 0, owner: '0x0000000000000000000000000000000000000000', holderCount: 2500, holders: [], lpHolders: [] },
  contract: { exists: true, proxy: null, owner: '0x0000000000000000000000000000000000000000', renounced: true, functions: {} }, source: { match: 'exact' },
  sim: { tested: 3, failed: 0, routerBlocked: 0, sellTax: 0, buyTax: 0, buyOk: true },
  launcher: { address: W(9), direct: true, confidence: 'high' }, creator: { wallet: W(9), reports: [], flags: [], launches: 1, others: [], priced: true, historyKnown: true, dead: 0 },
  lp: { protectedPct: 100, creatorPct: 0 }, holders: Array.from({ length: 12 }, (_, i) => ({ address: W(i + 20), pct: 2 + i / 10, tag: '', contract: false })), ...over,
});
const merge = (k, v) => ({ [k]: { ...facts()[k], ...v } });

test('a clean token scores high', () => { const r = analyze(facts()); assert.ok(r.score >= 85, `${r.score} ${r.summary}`); assert.equal(r.level, 'safe'); });
test('missing data never earns points or a verdict (v4 gave full marks here)', () => {
  const r = analyze(facts({ goplus: null, contract: null, sim: null, source: null, creator: null, launcher: null, lp: null, holders: [], position: null }));
  assert.equal(r.verdict, 'NOT ENOUGH DATA'); assert.ok(r.score < 50);
  for (const id of ['sell', 'mint', 'hiddenOwner', 'top1', 'history']) assert.equal(r.checks.find((c) => c.id === id).status, 'unknown', id);
});
test('a honeypot is extreme risk no matter how good everything else looks', () => assert.ok(analyze(facts({ ...merge('goplus', { honeypot: true }), ...merge('sim', { failed: 3 }), gecko: { listed: true, rank: 900 } })).score <= 3));
test('our own simulation alone is enough when no other source supports the chain', () => assert.equal(analyze(facts({ ...merge('goplus', { honeypot: null }), ...merge('sim', { failed: 3 }) })).level, 'scam'));
test('one dissenting source does not become a false honeypot alarm', () => { const r = analyze(facts({ ...merge('goplus', { honeypot: true }), honeypot: { honeypot: false, simulated: true, buyTax: 0, sellTax: 0 } })); assert.equal(r.checks.find((c) => c.id === 'sell').status, 'fail'); assert.ok(r.score > 14 && r.score <= 45); });
test('selectively blocked wallets are caught', () => assert.ok(analyze(facts(merge('sim', { failed: 1 }))).score <= 34));
test('measured tax beats a reported zero', () => assert.ok(analyze(facts(merge('sim', { sellTax: 60 }))).score <= 10));
test('a proven rugger is extreme risk and the proof is attached', () => { const r = analyze(facts(merge('creator', { flags: [{ type: 'CONFIRMED_RUG', token: W(3), tx: '0xabc', detail: 'OLD' }] }))); assert.ok(r.score <= 10); assert.equal(r.checks.find((c) => c.id === 'rugs').tx, '0xabc'); });
test('dead tokens alone never read as extreme risk', () => { const r = analyze(facts(merge('creator', { launches: 8, dead: 7, others: Array.from({ length: 7 }, (_, i) => ({ address: W(i), traded: true, liquidity: 0 })) }))); assert.ok(r.score > 34); });
test('a token lock of a few percent is not "locked" (v4 gave full marks here)', () => assert.ok(analyze(facts({ lp: { protectedPct: 3, creatorPct: 97 } })).score <= 30));
test('expiring locks are flagged', () => assert.ok(analyze(facts({ lp: { protectedPct: 100, endsAt: NOW + 5 * 864e5, creatorPct: 0 } })).checks.some((c) => c.id === 'lock' && c.status === 'fail')));
test('owner powers count while ownership is live and are defused after renouncing', () => {
  const g = { mintable: true, pausable: true, owner: W(5) };
  assert.ok(analyze(facts({ ...merge('goplus', g), ...merge('contract', { owner: W(5), renounced: false }) })).score <= 60);
  assert.ok(analyze(facts(merge('goplus', { mintable: true, pausable: true }))).score >= 85);
  assert.ok(analyze(facts(merge('goplus', { mintable: true, hiddenOwner: true }))).score <= 25);
});
test('large centralised tokens are not called scams', () => {
  const g = { mintable: true, changeBalance: true, pausable: true, blacklist: true, owner: W(5), holderCount: 3e6 };
  const r = analyze(facts({ ...merge('goplus', g), ...merge('contract', { owner: W(5), renounced: false }), ...merge('market', { totalLiquidity: 5e7, createdAt: NOW - 900 * 864e5 }), gecko: { listed: true, rank: 3 } }));
  assert.ok(r.score >= 65, String(r.score));
});
test('team wallets stay in the concentration, real exchanges do not', () => {
  const c = (tag, x = {}) => classifyHolder({ address: W(1), tag, contract: false, ...x }, []);
  assert.deepEqual(['Team Wallet', 'Deployer', 'Marketing', 'Treasury'].map((t) => c(t)), Array(4).fill('wallet'));
  assert.equal(c('Binance 14'), 'exchange'); assert.equal(c('UniswapV2 Pair'), 'pool'); assert.equal(c('', { locked: true }), 'locked'); assert.equal(c('Null Address'), 'burned');
});
test('burning 95% does not hide a whale', () => assert.equal(analyze(facts({ holders: [{ address: '0x000000000000000000000000000000000000dead', pct: 95, tag: '' }, { address: W(1), pct: 3, tag: '', contract: false }] })).checks.find((c) => c.id === 'top1').status, 'critical'));
test('nobody selling is treated as a honeypot sign', () => assert.ok(analyze(facts(merge('market', { txns: { h24: { buys: 120, sells: 0 } } }))).score <= 15));
test('a well-known token keeps its verdict when CoinGecko is down', () => {
  const over = (gecko) => facts({ gecko, ...merge('goplus', { mintable: true, owner: W(5), holderCount: 80_000 }), ...merge('contract', { owner: W(5), renounced: false }), ...merge('market', { totalLiquidity: 3e6, createdAt: NOW - 700 * 864e5 }), lp: { protectedPct: 5, creatorPct: 0 } });
  assert.equal(analyze(over(null)).verdict, analyze(over({ listed: true, rank: 120 })).verdict);
});
test('real sellers outvote one failing simulator', () => {
  const trades = Array.from({ length: 40 }, (_, i) => ({ t: i, kind: i % 2 ? 'buy' : 'sell', usd: 20 + i * 3.7, wallet: 'w' + i }));
  const r = analyze(facts({ trades, ...merge('goplus', { honeypot: null }), honeypot: { honeypot: true, simulated: false } })); assert.equal(r.checks.find((c) => c.id === 'sell').status, 'fail');
});
test('unknown owner powers on a small token give no verdict', () => {
  const u = Object.fromEntries(['mintable', 'hiddenOwner', 'takeBack', 'changeBalance', 'pausable', 'blacklist', 'taxModifiable', 'personalTax'].map((k) => [k, null]));
  assert.equal(analyze(facts({ ...merge('goplus', u), ...merge('contract', { owner: W(5), renounced: false }) })).verdict, 'NOT ENOUGH DATA');
});
test('scam patterns follow the checks', () => {
  const by = (r, id) => r.patterns.find((p) => p.id === id).status;
  const clean = analyze(facts()); assert.equal(clean.patterns.length, 10); assert.ok(clean.patterns.every((p) => p.status !== 'detected'), JSON.stringify(clean.patterns.filter((p) => p.status === 'detected')));
  const bad = analyze(facts({ ...merge('goplus', { honeypot: true, mintable: true, owner: W(5) }), ...merge('contract', { owner: W(5), renounced: false }), lp: { protectedPct: 0, creatorPct: 100 } }));
  for (const id of ['honeypot', 'liquidity', 'powers']) assert.equal(by(bad, id), 'detected', id);
});
test('a partial honeypot is caught even when the honeypot flag is missing', () => assert.ok(analyze(facts(merge('goplus', { honeypot: null, cannotSellAll: true }))).score <= 20));
test('bots count on every token, famous or not', () => {
  const trades = Array.from({ length: 80 }, (_, i) => ({ t: NOW - 1e7 + i * 3e4, kind: i % 2 ? 'buy' : 'sell', usd: 50, wallet: 'w' + (i % 2 + Math.floor(i / 2) % 2 * 2) }));
  const small = analyze(facts({ trades })); assert.ok(small.score <= 40, String(small.score)); assert.equal(small.patterns.find((p) => p.id === 'wash').status, 'detected');
  const big = analyze(facts({ trades, gecko: { listed: true, rank: 20 }, ...merge('market', { totalLiquidity: 5e6 }) })); assert.ok(big.score <= 50, String(big.score));
  assert.deepEqual(big.checks.filter((c) => c.cat === 'trades').map((c) => c.status), small.checks.filter((c) => c.cat === 'trades').map((c) => c.status));
  const botMax = big.breakdown.filter((b) => ['bots', 'trades'].includes(b.key)).reduce((s, b) => s + b.max, 0); assert.equal(botMax, 30);
});
test('holder, liquidity and market checks of ChainLens 4', () => {
  const id = (r, x) => r.checks.find((c) => c.id === x)?.status; const H = (...p) => p.map((pct, i) => ({ address: W(i + 40), pct, tag: '', contract: false }));
  const burn = analyze(facts({ holders: [{ address: '0x000000000000000000000000000000000000dead', pct: 92, tag: '' }, ...H(4, 1)] })); assert.equal(id(burn, 'burntrick'), 'critical');
  assert.equal(id(analyze(facts({ holders: H(20, 16, 15, 14, 8) })), 'top5'), 'fail');
  assert.equal(id(analyze(facts({ holders: H(2.01, 2.04, 1.98, 1) })), 'clusters'), 'warn');
  assert.equal(id(analyze(facts({ holders: H(3, 3.2, 2.5, 2, 1).map((h, i) => ({ ...h, insider: i < 3 })) })), 'insiderWallets'), 'warn');
  assert.equal(id(analyze(facts(merge('market', { totalLiquidity: 30_000, fdv: 20_000 }))), 'odd'), 'critical'); assert.equal(id(analyze(facts(merge('market', { fdv: 1e7 }))), 'ratio'), 'warn');
  const lock = (days) => id(analyze(facts({ locks: [{ kind: 'lp', name: 'UNCX', endsAt: NOW + days * 864e5 }] })), 'locker'); assert.deepEqual([-1, 3, 20, 200].map(lock), ['critical', 'critical', 'fail', 'pass']);
  const ch = (h1, h6, h24) => analyze(facts(merge('market', { change: { h1, h6, h24 } }))); assert.equal(id(ch(-45, 250, 100), 'pumpdump'), 'critical'); assert.equal(id(ch(-55, 10, 600), 'pump'), 'critical'); assert.equal(id(ch(-5, -20, -75), 'decline'), 'fail');
  const soc = analyze(facts()); for (const x of ['logo', 'website', 'twitter', 'community', 'description']) assert.ok(id(soc, x), x);
  assert.match(analyze(facts()).story, /No common risk pattern/); assert.equal(id(soc, 'cross'), 'pass');
});

test('the summary never reads as clean when bot signs were found', async () => {
  const { narrative } = await import('../core/patterns.js'); const base = { score: 90, level: 'low', patterns: [], age: null, creator: null, unknownBots: false };
  assert.match(narrative({ ...base, botSigns: true }), /signs of bot trading/);
  assert.match(narrative({ ...base, botSigns: false }), /No common risk pattern/);
});

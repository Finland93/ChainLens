import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeBots } from '../core/bots.js';

const T0 = 1_800_000_000_000; const f = (trades, x = {}) => analyzeBots({ trades, txns: {}, volume24: 1e5, liquidity: 1e5, ...x });
const t = (sec, wallet, kind, usd, block = sec) => ({ t: T0 + sec * 1000, wallet, kind, usd, block }); const st = (r, id) => r.checks.find((c) => c.id === id)?.status;
const organic = Array.from({ length: 80 }, (_, i) => t(i * 37 + (i * i) % 23, 'w' + i, (i * 7) % 5 < 3 ? 'buy' : 'sell', 12 + ((i * 7919) % 613) * 1.37));

test('an organic market has no bot findings', () => { const r = f(organic); assert.equal(r.level, 'low'); assert.deepEqual(r.checks.filter((c) => c.hit > 0).map((c) => c.id), []); });
test('wash trading is found through wallets', () => { const r = f(Array.from({ length: 60 }, (_, i) => t(i * 30, 'w' + (i % 3), i % 2 ? 'buy' : 'sell', 100 + i))); assert.equal(st(r, 'wash'), 'critical'); assert.equal(r.level, 'high'); assert.ok(r.strong >= 2); });
test('trades per unique wallet, from pool statistics alone', () => {
  const r = f(null, { txns: { h1: { buys: 300, sells: 10, buyers: 20, sellers: 9 } } }); assert.equal(st(r, 'ratio'), 'critical'); assert.equal(r.level, 'unknown'); assert.equal(st(r, 'wash'), 'unknown');
  assert.equal(st(f(null, { txns: { m5: { buys: 6, sells: 0, buyers: 1, sellers: 0 } } }), 'ratio'), 'pass');
  assert.equal(st(f(null, { txns: { h24: { buys: 600, sells: 10 } } }), 'ratio'), 'unknown');
});
test('identical sizes, same-second bursts and buy streaks', () => {
  const r = f([...organic, ...Array.from({ length: 25 }, (_, i) => t(5000, 's' + i, 'buy', 50))]);
  assert.equal(st(r, 'identical'), 'critical'); assert.equal(st(r, 'cluster'), 'fail'); assert.ok(['warn', 'fail'].includes(st(r, 'streak'))); assert.equal(r.identical[0].n, 25);
});
test('a busy market is not a same-second burst', () => assert.equal(st(f(Array.from({ length: 300 }, (_, i) => t(Math.floor(i / 5) + 1, 'w' + i, i % 2 ? 'buy' : 'sell', 10 + (i * 31) % 400))), 'cluster'), 'pass'));
test('a wallet trading on a timer is a bot', () => { const r = f([...organic, ...Array.from({ length: 12 }, (_, i) => t(i * 60, 'timer', 'buy', 20 + i * 9))]); assert.ok(r.top.find((w) => w.wallet === 'timer').why.includes('trades on a timer')); });
test('insiders selling into small buys', () => assert.equal(st(f([...Array.from({ length: 30 }, (_, i) => t(i * 41, 'b' + i, 'buy', 15 + i)), ...Array.from({ length: 6 }, (_, i) => t(i * 173 + 9, 's' + i, 'sell', 900 + i * 350))]), 'selloff'), 'fail'));
test('sandwich attacks need the same wallet on both sides of another buyer', () => {
  const attack = (b) => [t(b, 'mev', 'buy', 500, b), t(b, 'victim' + b, 'buy', 90 + b, b), t(b, 'mev', 'sell', 505, b)];
  assert.equal(st(f([...organic, ...attack(9001), ...attack(9100)]), 'sandwich'), 'warn'); assert.equal(st(f(organic), 'sandwich'), 'pass');
});
test('too few trades give unknown, not a clean result', () => { const r = f(organic.slice(0, 5)); assert.equal(r.level, 'unknown'); assert.ok(r.checks.filter((c) => c.status === 'unknown').length >= 7); });
test('values computed with the current price are not used as evidence', () => { const r = f(organic.map((x) => ({ ...x, usd: x.usd / 1e6 })), { estimated: true }); assert.equal(st(r, 'micro'), 'unknown'); assert.equal(st(r, 'selloff'), 'unknown'); assert.equal(r.avgBuy, null); });

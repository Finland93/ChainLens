import test from 'node:test';
import assert from 'node:assert/strict';
import { judgeRemoval, emptyState, recordLaunch, addFlag, applyLinks, publish, prune } from '../collector/collect.js';

const A = 'base:0x' + 'a'.repeat(40); const B = 'base:0x' + 'b'.repeat(40);
test('a rug needs a removal signed by the creator, not just a fallen price', () => {
  assert.equal(judgeRemoval({ peak: 50_000, now: 100, removals: [] }), null);
  assert.equal(judgeRemoval({ peak: 50_000, now: 30_000, removals: [{ tx: '0x1', share: 0.1 }] }), null);
  assert.equal(judgeRemoval({ peak: 50_000, now: 9_000, removals: [{ tx: '0x1', share: 0.2 }] }), null);
  assert.equal(judgeRemoval({ peak: 50_000, now: 4_000, removals: [{ tx: '0x2', share: 0.95 }] }).tx, '0x2');
  assert.equal(judgeRemoval({ peak: 50_000, now: 40_000, removals: [{ tx: '0x2', share: 0.95 }] }), null, 'liquidity moved to another pool');
  assert.equal(judgeRemoval({ peak: 50_000, now: null, removals: [{ tx: '0x2', share: null }] }), null, 'a missing value is not a fall to zero');
  assert.equal(judgeRemoval({ peak: 50_000, now: null, removals: [{ tx: '0x2', share: 1 }] }).tx, '0x2');
  assert.equal(judgeRemoval({ peak: 50_000, now: 500, removals: [{ tx: '0x3', share: null }] }).tx, '0x3');
});
test('launches and flags are counted once', () => {
  const s = emptyState(); const t = { address: '0xAB', symbol: 'X', createdAt: 1 };
  recordLaunch(s, A, t); recordLaunch(s, A, { ...t, address: '0xab' }); assert.equal(s.wallets[A].launches, 1);
  assert.equal(addFlag(s, A, { type: 'CONFIRMED_RUG', token: '0xAB' }), true); assert.equal(addFlag(s, A, { type: 'CONFIRMED_RUG', token: '0xab' }), false);
});
test('wallets sharing a funder with a rugger are linked, unrelated ones are not', () => {
  const s = emptyState(); const C = 'base:0x' + 'c'.repeat(40); for (const w of [A, B, C]) recordLaunch(s, w, { address: w, symbol: 'X' });
  addFlag(s, A, { type: 'CONFIRMED_RUG', token: '0x1' }); s.funders = { [A]: { address: '0xf', tx: '0x9' }, [B]: { address: '0xf', tx: '0x8' }, [C]: null }; applyLinks(s);
  assert.equal(s.wallets[B].flags[0].type, 'LINKED_TO_RUGGER'); assert.equal(s.wallets[C].flags.length, 0); assert.equal(s.wallets[A].flags.length, 1);
});
test('published registry leaves out ordinary wallets and honours appeals', () => {
  const s = emptyState(); recordLaunch(s, B, { address: '0x1', symbol: 'X' }); recordLaunch(s, A, { address: '0x2', symbol: 'Y' }); addFlag(s, A, { type: 'CONFIRMED_RUG', token: '0x2' });
  assert.deepEqual(Object.keys(publish(s).wallets), [A]); assert.deepEqual(Object.keys(publish(s, {}, [{ wallet: A }]).wallets), []);
});
test('old tokens are forgotten, flagged wallets are not', () => {
  const s = emptyState(); s.tokens.x = { createdAt: 0, step: 0 }; addFlag(s, A, { type: 'CONFIRMED_RUG', token: '0x2' }); prune(s); assert.deepEqual(s.tokens, {}); assert.ok(s.wallets[A]);
});

test('withdrawn share of a concentrated pool is read from its own events', async () => {
  const { liquidityRemovals, T } = await import('../core/creator.js'); const w = (n) => BigInt.asUintN(256, BigInt(n)).toString(16).padStart(64, '0');
  const ev = (d, h) => ({ topics: [T.modifyV4], data: '0x' + w(-100) + w(100) + w(d) + w(0), transactionHash: h, blockNumber: '0x1' });
  const rpc = (logs, from) => ({ logs: async () => logs, get: async () => ({ from }) }); const pool = '0x' + '1'.repeat(64); const run = (logs, from = '0xa') => liquidityRemovals(rpc(logs, from), { v4: ['0x1'] }, pool, '0xa', 1, 9);
  assert.equal((await run([ev(1000, 'x'), ev(-1000, 'y')])).removals[0].share, 1);
  assert.equal((await run([ev(900, 'x'), ev(100, 'z'), ev(-100, 'y')])).removals[0].share, 0.1);
  assert.equal((await run([ev(-100, 'y')])).removals[0].share, null);
  assert.equal((await run([ev(1000, 'x'), ev(-1000, 'y')], '0xb')).removals.length, 0);
});

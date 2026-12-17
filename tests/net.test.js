import test from 'node:test';
import assert from 'node:assert/strict';
import { Net, resetBreakers } from '../core/net.js';
import { Rpc } from '../core/evm.js';
import { flag, goplusEvm } from '../core/sources.js';
import { CHAINS } from '../core/chains.js';
import { scan } from '../core/scan.js';

const res = (body, status = 200) => ({ ok: status < 400, status, headers: new Map(), json: async () => body });
test.beforeEach(resetBreakers);

test('a dead source returns null, is logged, and is then skipped', async () => {
  let calls = 0; const net = new Net({ fetch: async () => { calls++; throw new TypeError('down'); } });
  for (let i = 0; i < 5; i++) assert.equal(await net.json('X', 'https://dead.example/', { retries: 0 }), null);
  assert.equal(calls, 3); assert.match(net.log.at(-1).note, /source is down/);
});
test('HTTP 404 does not mark a source as dead', async () => {
  let calls = 0; const net = new Net({ fetch: async () => { calls++; return res({}, 404); } });
  for (let i = 0; i < 5; i++) await net.json('X', 'https://alive.example/', { retries: 0 });
  assert.equal(calls, 5);
});
test('firstOf falls through failures and errors', async () => {
  assert.equal(await new Net({ fetch: async () => res({}) }).firstOf([async () => null, async () => { throw new Error('x'); }, async () => 7]), 7);
});
test('RPC fails over to the next endpoint, but a revert is an answer', async () => {
  const net = new Net({ fetch: async (u) => { if (u.includes('one')) throw new TypeError('down'); return res({ jsonrpc: '2.0', id: 1, result: '0x10' }); } });
  assert.equal(await new Rpc(net, { rpc: ['https://one.example', 'https://two.example'] }).blockNumber(), 16);
  let n = 0; const rev = new Net({ fetch: async () => { n++; return res({ error: { code: 3, message: 'execution reverted' } }); } });
  assert.equal((await new Rpc(rev, { rpc: ['https://a.example', 'https://b.example'] }).raw('eth_call', [])).reverted, true); assert.equal(n, 1);
});
test('GoPlus flags keep "unknown" apart from "no", for strings and numbers', async () => {
  assert.deepEqual(['1', 1, '0', 0, undefined, ''].map(flag), [true, true, false, false, null, null]);
  const body = { result: { '0x1': { token_symbol: 'A', is_open_source: '1', holder_count: '5', lp_holders: [{ address: '0x2', percent: '1', is_locked: 1, is_contract: 1 }], holders: [] } } };
  const g = await goplusEvm(new Net({ fetch: async () => res(body) }), CHAINS.ethereum, '0x1');
  assert.equal(g.lpHolders[0].locked, true); assert.equal(g.hiddenOwner, null); assert.equal(g.openSource, true);
});
test('a scan with every source down says so instead of inventing a score', async () => {
  await assert.rejects(scan('0x6982508145454Ce325dDbE47a25d4ec3d2311933', { fetch: async () => { throw new TypeError('down'); } }), (e) => e.code === 'sources');
});
test('only market data available: no verdict is given', async () => {
  const pair = { chainId: 'ethereum', dexId: 'uniswap', pairAddress: '0x' + '1'.repeat(40), baseToken: { address: '0x6982508145454Ce325dDbE47a25d4ec3d2311933', name: 'A', symbol: 'A' }, quoteToken: { symbol: 'WETH' }, priceUsd: '1', liquidity: { usd: 900000 }, volume: { h24: 1000 }, txns: { h24: { buys: 30, sells: 30 } }, priceChange: { h24: 1 }, fdv: 5e6, pairCreatedAt: Date.now() - 9e9 };
  const r = await scan('0x6982508145454Ce325dDbE47a25d4ec3d2311933', { registryUrls: [], fetch: async (u) => { if (u.includes('dexscreener.com/latest/dex/tokens')) return res({ pairs: [pair] }); return res({}, 404); } });
  assert.equal(r.verdict, 'NOT ENOUGH DATA'); assert.ok(r.score < 50); assert.ok(r.coverage < 60);
});

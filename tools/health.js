/** Checks every free source. Exits 1 only when a capability has NO working source left, so a single outage is not an alarm. */
import { CHAINS } from '../core/chains.js';
import { Net, sleep } from '../core/net.js';
import { Rpc } from '../core/evm.js';
import * as S from '../core/sources.js';

const net = new Net(); const eth = CHAINS.ethereum; const PEPE = eth.examples[0][0]; const BONK = CHAINS.solana.examples[0][0];
const cap = {
  'Market data': { DexScreener: () => S.dexPairs(net, PEPE), GeckoTerminal: () => S.gtTokenPools(net, eth, 'ethereum', PEPE) },
  'EVM security': { GoPlus: () => S.goplusEvm(net, eth, PEPE), 'Honeypot.is': () => S.honeypotIs(net, eth, PEPE) },
  'Solana security': { RugCheck: () => S.rugcheck(net, BONK), GoPlus: () => S.goplusSolana(net, BONK) },
  'Source code': { Sourcify: () => S.sourcify(net, eth, PEPE), GoPlus: async () => (await S.goplusEvm(net, eth, PEPE))?.openSource },
  'Creator trace': { Blockscout: () => net.json('Blockscout', `${eth.blockscout}/api/v2/addresses/${PEPE}`), RPC: () => new Rpc(net, eth).blockAt(Math.floor(Date.now() / 1000) - 86400) },
};
for (const [k, c] of Object.entries(CHAINS)) cap[`RPC ${k}`] = Object.fromEntries(c.rpc.map((u) => [new URL(u).host, () => new Rpc(net, { ...c, rpc: [u] }).get(c.family === 'evm' ? 'eth_blockNumber' : 'getLatestBlockhash', [])]));
let dead = 0;
for (const [name, sources] of Object.entries(cap)) {
  const r = []; for (const [s, f] of Object.entries(sources)) { let ok = false; try { const v = await f(); ok = v !== null && v !== undefined && !(Array.isArray(v) && !v.length); } catch { /* counted as down */ } r.push([s, ok]); await sleep(150); }
  const up = r.filter((x) => x[1]).length; if (!up) dead++;
  console.log(`${up === r.length ? 'OK  ' : up ? 'PART' : 'DEAD'} ${name.padEnd(18)} ${r.map(([s, ok]) => `${ok ? '+' : '-'}${s}`).join('  ')}`);
}
process.exit(dead ? 1 : 0);

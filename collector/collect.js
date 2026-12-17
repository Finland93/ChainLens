/**
 * Creator watch. Runs for free on a GitHub Actions schedule, keeps its memory in the `data` branch and publishes
 * flags.json, which every ChainLens client reads. No server and no paid API involved.
 *
 * 1. discover  new pools on every chain -> resolve the wallet that really launched each token
 * 2. re-check  each token after 1 h, 6 h, 24 h, 3 d, 7 d and 14 d
 * 3. flag      only with evidence (an on-chain transaction, a failed sell simulation or a named external report)
 *
 * A dead token alone never creates a flag: most small tokens fade without fraud.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { CHAINS } from '../core/chains.js';
import { Net, sleep } from '../core/net.js';
import { Rpc, word, topicAddr } from '../core/evm.js';
import * as S from '../core/sources.js';
import { findLauncher, liquidityRemovals, T } from '../core/creator.js';
import { simulateTrading } from '../core/simulate.js';
import { inspectContract } from '../core/contract.js';
import { ENGINE_VERSION } from '../core/version.js';

const H = 3_600_000;
export const SCHEDULE = [1 * H, 6 * H, 24 * H, 72 * H, 168 * H, 336 * H];
const LIMITS = { perChain: 8, minLiquidity: 1500, maxTokens: 12_000, maxWallets: 25_000 };

export const emptyState = () => ({ tokens: {}, wallets: {}, fingerprints: {}, funders: {} });

export function recordLaunch(state, key, token) {
  const w = (state.wallets[key] ||= { launches: 0, tokens: [], flags: [], seen: 0 });
  if (w.tokens.some((t) => S.same(t.address, token.address))) return w;
  w.launches++; w.seen = Date.now(); w.tokens.push({ address: token.address, symbol: token.symbol, at: token.createdAt });
  if (w.tokens.length > 30) w.tokens.shift();
  return w;
}
export function addFlag(state, key, flag) {
  const w = (state.wallets[key] ||= { launches: 0, tokens: [], flags: [], seen: 0 });
  if (w.flags.some((f) => f.type === flag.type && S.same(f.token, flag.token))) return false;
  w.flags.push({ ...flag, at: flag.at || Date.now() }); w.seen = Date.now(); return true;
}

/** Decide whether liquidity events prove a rug. Pure function, unit-tested. */
export function judgeRemoval({ peak, now, removals }) {
  // Most of the value is still there: the creator moved the liquidity to another pool, or the price source is behind. Not a rug.
  if (now !== null && peak > 0 && now >= peak * 0.5) return null;
  const full = removals.find((r) => r.share !== null && r.share >= 0.8);
  if (full) return { tx: full.tx, share: full.share };
  const drop = now !== null && peak > 0 ? 1 - now / peak : 0;
  const unknownShare = removals.filter((r) => r.share === null);
  return drop >= 0.8 && unknownShare.length ? { tx: unknownShare[unknownShare.length - 1].tx, share: null, drop } : null;
}

async function discover(ctx, key) {
  const { state, net } = ctx; const chain = CHAINS[key];
  const pools = await S.gtNewPools(net, chain, key);
  if (!pools) return;
  const rpc = new Rpc(net, chain); let n = 0;
  for (const p of pools.sort((a, b) => (b.liquidity || 0) - (a.liquidity || 0))) {
    if (n >= LIMITS.perChain || ctx.expired()) break;
    const id = S.walletKey(key, p.base.address);
    if (state.tokens[id] || (p.liquidity || 0) < LIMITS.minLiquidity || !p.createdAt) continue;
    n++;
    let launcher = null;
    if (chain.family === 'evm') {
      const gp = await S.goplusEvm(net, chain, p.base.address);
      launcher = await findLauncher({ net, rpc, chain, token: p.base.address.toLowerCase(), goplus: gp, source: null, pairCreatedAt: p.createdAt });
      if (launcher?.confidence === 'low') launcher = null; // relayed launch: the signer is not the creator
    } else { const r = await S.rugcheck(net, p.base.address); if (r?.creator) launcher = { address: r.creator, direct: true }; }
    const t = { chain: key, address: p.base.address, symbol: (p.base.symbol || '').slice(0, 24), pool: p.address, dex: p.dex, createdAt: p.createdAt, launcher: launcher?.address || null, block: launcher?.block || null, peak: p.liquidity || 0, last: p.liquidity || 0, step: 0, outcome: null };
    state.tokens[id] = t; ctx.stats.discovered++;
    if (t.launcher) { recordLaunch(state, S.walletKey(key, t.launcher), t); await linkFunder(ctx, key, t.launcher); }
  }
}

/** Same first funder as a flagged wallet. Needs an open explorer, so it only runs where one exists. */
async function linkFunder(ctx, key, wallet) {
  const chain = CHAINS[key]; const { state, net } = ctx; const id = S.walletKey(key, wallet);
  if (!chain.blockscout || state.funders[id] !== undefined) return;
  const r = await net.json('Blockscout', `${chain.blockscout}/api/v2/addresses/${wallet}/transactions?filter=to`);
  if (!r || r.next_page_params) { state.funders[id] = null; return; }
  const first = (r.items || []).filter((x) => x.value !== '0').pop(); const from = first?.from;
  // Exchanges and contracts fund thousands of unrelated people.
  if (!from || from.is_contract || from.name || from.metadata?.tags?.length) { state.funders[id] = null; return; }
  const count = await new Rpc(net, chain).get('eth_getTransactionCount', [from.hash, 'latest']);
  state.funders[id] = count && parseInt(count, 16) < 500 ? { address: from.hash.toLowerCase(), tx: first.hash } : null;
}
export function applyLinks(state) {
  const byFunder = {}; const severe = (w) => state.wallets[w]?.flags.find((f) => f.type === 'CONFIRMED_RUG' || f.type === 'HONEYPOT_DEPLOYER');
  for (const [w, f] of Object.entries(state.funders)) if (f) (byFunder[w.split(':')[0] + ':' + f.address] ||= []).push(w);
  for (const ws of Object.values(byFunder)) { const bad = ws.find(severe); if (bad) for (const w of ws) if (w !== bad && !severe(w)) addFlag(state, w, { type: 'LINKED_TO_RUGGER', token: bad, tx: state.funders[w].tx, detail: `First funded by the same wallet as ${bad.split(':')[1]}` }); }
}

async function soldByCreator(rpc, t, tip) {
  const to = Math.min(tip, t.block + 400_000); const me = topicAddr(t.launcher); const sink = t.pool.length === 42 ? t.pool : CHAINS[t.chain].v4?.[0];
  if (!sink) return null;
  const [out, inn, sup] = await Promise.all([rpc.logs({ address: t.address, topics: [T.transfer, me, topicAddr(sink)] }, t.block + 1, to, 5000), rpc.logs({ address: t.address, topics: [T.transfer, null, me] }, t.block, to, 5000), rpc.call(t.address, '0x18160ddd')]);
  if (!out || !inn || !sup || sup === '0x') return null;
  const sum = (l) => l.reduce((s, x) => s + (x.data === '0x' ? 0n : BigInt(x.data)), 0n); const sold = sum(out); const got = sum(inn); const supply = BigInt(sup);
  if (!got || !supply) return null;
  return { ofOwn: Number(sold * 1000n / got) / 10, ofSupply: Number(sold * 10000n / supply) / 100, tx: out[out.length - 1]?.transactionHash };
}

async function recheck(ctx, key, due) {
  const { state, net } = ctx; const chain = CHAINS[key]; const rpc = new Rpc(net, chain); const evm = chain.family === 'evm';
  for (let i = 0; i < due.length && !ctx.expired(); i += 30) {
    const part = due.slice(i, i + 30); const ps = await S.dexTokens(net, key, part.map((t) => t.address));
    if (!ps) continue; // source down: keep the tokens due, try again next run
    for (const t of part) {
      if (ctx.expired()) return;
      const mine = ps.filter((p) => S.same(p.base.address, t.address)); const pool = mine.find((p) => S.same(p.address, t.pool)) || mine[0];
      const known = mine.filter((p) => p.liquidity !== null); // some v4 pools are listed without a value: that is unknown, not zero
      const now = known.length ? known.reduce((s, p) => s + p.liquidity, 0) : null;
      if (now !== null) t.last = now;
      t.peak = Math.max(t.peak, t.last); t.step++; ctx.stats.rechecked++;
      const dropped = t.peak >= 3000 && now !== null && now < t.peak * 0.2; const unsure = t.peak >= 3000 && now === null && mine.length > 0;
      if (!t.launcher) { if (dropped) t.outcome = 'drained'; continue; }
      const w = S.walletKey(key, t.launcher);
      if (!evm) {
        if (dropped) { const r = await S.rugcheck(net, t.address); if (r?.rugged) { t.outcome = 'rug'; if (addFlag(state, w, { type: 'CONFIRMED_RUG', token: t.address, symbol: t.symbol, source: 'RugCheck', detail: `${t.symbol}: recorded as rugged by RugCheck` })) ctx.stats.flags++; } }
        continue;
      }
      const tip = await rpc.blockNumber(); if (!tip || !t.block) continue;
      if ((dropped || unsure) && !t.outcome) {
        const r = await liquidityRemovals(rpc, chain, t.pool, t.launcher, t.block, tip);
        const proof = r && judgeRemoval({ peak: t.peak, now, removals: r.removals });
        if (proof) { t.outcome = 'rug'; if (addFlag(state, w, { type: 'CONFIRMED_RUG', token: t.address, symbol: t.symbol, tx: proof.tx, detail: `${t.symbol}: ${proof.share ? `${Math.round(proof.share * 100)}% of the pool withdrawn` : `liquidity withdrawn, pool down ${Math.round(proof.drop * 100)}%`}` })) ctx.stats.flags++; } else if (r && dropped) t.outcome = 'drained';
      }
      if (t.step <= 2 && !t.outcome) {
        const s = await soldByCreator(rpc, t, tip);
        if (s && s.ofOwn >= 50 && s.ofSupply >= 5 && dropped && addFlag(state, w, { type: 'DEV_DUMP', token: t.address, symbol: t.symbol, tx: s.tx, detail: `${t.symbol}: creator sold ${s.ofSupply.toFixed(0)}% of supply before the collapse` })) ctx.stats.flags++;
        const h24 = pool?.txns?.h24 || {};
        if ((h24.buys || 0) >= 10 && (h24.sells || 0) <= 1) {
          const sink = t.pool.length === 42 ? t.pool : chain.v4?.[0];
          const logs = sink && await rpc.logs({ address: t.address, topics: [T.transfer, topicAddr(sink)] }, t.block, Math.min(tip, t.block + 50_000), 2000); // real buyers only
          const wallets = [...new Set((logs || []).map((l) => '0x' + (l.topics[2] || '').slice(-40)))].filter((a) => !S.same(a, t.launcher) && !S.same(a, t.pool) && !/^0x0+$/.test(a)).slice(-12);
          const codes = await rpc.batch(wallets.map((a) => ['eth_getCode', [a, 'latest']]));
          const sim = sink && await simulateTrading(rpc, t.address, sink, wallets.filter((a, j) => codes[j] === '0x'));
          if (sim && sim.tested >= 2 && sim.failed === sim.tested && sim.buyOk) {
            t.outcome = 'honeypot'; const c = await inspectContract(rpc, t.address);
            if (c?.fingerprint && !c.proxy) (state.fingerprints[c.fingerprint] ||= { count: 0, token: t.address, chain: key }).count++;
            if (addFlag(state, w, { type: 'HONEYPOT_DEPLOYER', token: t.address, symbol: t.symbol, detail: `${t.symbol}: ${h24.buys} buys, ${h24.sells || 0} sells, ${sim.tested} simulated sells blocked` })) ctx.stats.flags++;
          }
        }
      }
    }
  }
}

/** Remove what is no longer needed so the published files stay small. */
export function prune(state, now = Date.now()) {
  for (const [id, t] of Object.entries(state.tokens)) if (t.step >= SCHEDULE.length || now - t.createdAt > 20 * 24 * H) delete state.tokens[id];
  const over = Object.entries(state.tokens).sort((a, b) => b[1].createdAt - a[1].createdAt).slice(LIMITS.maxTokens); for (const [id] of over) delete state.tokens[id];
  const ws = Object.entries(state.wallets).filter(([, w]) => !w.flags.length).sort((a, b) => b[1].seen - a[1].seen).slice(LIMITS.maxWallets); for (const [id] of ws) { delete state.wallets[id]; delete state.funders[id]; }
}

export function publish(state, manual = {}, appeals = []) {
  const wallets = {}; const cleared = new Set(appeals.map((a) => a.wallet.toLowerCase()));
  for (const [id, w] of Object.entries(state.wallets)) if ((w.flags.length || w.launches >= 3) && !cleared.has(id.toLowerCase())) wallets[id] = { launches: w.launches, flags: w.flags, tokens: w.tokens.slice(-20) };
  for (const [id, flags] of Object.entries(manual)) { if (cleared.has(id.toLowerCase())) continue; const w = (wallets[id] ||= { launches: 0, flags: [], tokens: [] }); w.flags = [...w.flags, ...flags]; }
  const count = (type) => Object.values(wallets).filter((w) => w.flags.some((f) => f.type === type)).length;
  return { schema: 1, engine: ENGINE_VERSION, generatedAt: Date.now(), totals: { watchedTokens: Object.keys(state.tokens).length, knownCreators: Object.keys(state.wallets).length, confirmedRuggers: count('CONFIRMED_RUG'), honeypotDeployers: count('HONEYPOT_DEPLOYER') }, wallets, fingerprints: state.fingerprints };
}

export async function run({ dir = 'data-branch', minutes = 12, chains = Object.keys(CHAINS).filter((k) => !CHAINS[k].extra) } = {}) {
  const read = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw new Error(`${f} is damaged, refusing to overwrite it: ${e.message}`); } };
  await mkdir(dir, { recursive: true });
  const state = { ...emptyState(), ...(await read(`${dir}/state.json`, {})) }; const end = Date.now() + minutes * 60_000;
  const ctx = { state, net: new Net({ log: { push() {} } }), stats: { discovered: 0, rechecked: 0, flags: 0 }, expired: () => Date.now() > end };
  const due = Object.values(state.tokens).filter((t) => Date.now() - t.createdAt > SCHEDULE[t.step]);
  // GeckoTerminal allows few calls per minute. Space them out and rotate the order, so the same chains are not always the ones left out.
  const turn = Math.floor(Date.now() / 1_800_000) % chains.length;
  await Promise.all([...chains.slice(turn), ...chains.slice(0, turn)].map(async (key, i) => {
    try { await sleep(i * 6500); await discover(ctx, key); } catch (e) { console.error(`${key} discover: ${e.message}`); }
    try { await recheck(ctx, key, due.filter((t) => t.chain === key)); } catch (e) { console.error(`${key} recheck: ${e.message}`); }
  }));
  applyLinks(state); prune(state);
  const out = publish(state, await read('data/manual-flags.json', {}), await read('data/appeals.json', []));
  await writeFile(`${dir}/state.json`, JSON.stringify(state)); await writeFile(`${dir}/flags.json`, JSON.stringify(out));
  console.log(JSON.stringify({ ...ctx.stats, ...out.totals }));
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await run({ dir: process.argv[2], minutes: Number(process.env.MAX_MINUTES) || 12 });

/** New-token feed: GeckoTerminal first, DexScreener profiles as the fallback. */
import { getChain } from '../core/chains.js';
import { Net } from '../core/net.js';
import { gtNewPools, dexTokens, dexSearch } from '../core/sources.js';
import { usd } from '../core/analyze.js';
import { $, h, ago, price } from './dom.js';

const EVERY = 60; let left = 0; let chain = 'solana'; let run = 0; let onPick = () => {};
const net = new Net();

async function load(key) {
  const c = getChain(key); const a = await gtNewPools(net, c, key); if (a?.length >= 10) return a;
  // v4's other routes: recent pairs from search, then promoted profiles and boosts.
  const found = ((await dexSearch(net, c.name)) || []).filter((p) => p.chain === key && Date.now() - (p.createdAt || 0) < 1728e5); const all = [...(a || []), ...found]; if (all.length >= 5) return all;
  const lists = await Promise.all(['token-profiles', 'token-boosts'].map((x) => net.json('DexScreener profiles', `https://api.dexscreener.com/${x}/latest/v1`)));
  const mine = [...new Set(lists.flat().filter((x) => x?.chainId === key).map((x) => x.tokenAddress))];
  const more = mine.length ? await dexTokens(net, key, mine) : null; return a || more || found.length ? [...all, ...(more || [])] : null;
}
/** Quick impression from pool figures only, with v4's rules. The real score needs a scan. */
function quick(p) {
  const t = p.txns.h1?.buyers ? p.txns.h1 : p.txns.h24 || {}; const ratio = t.buyers ? t.buys / t.buyers : 0; const liq = p.liquidity || 0; let s = 55;
  s -= ratio > 10 ? 25 : ratio > 5 ? 15 : ratio > 3 ? 8 : 0; s += liq < 500 ? -20 : liq < 2000 ? -10 : liq < 5000 ? -5 : liq > 50_000 ? 10 : 0;
  if (Number(p.volume.h24) > 10_000) s += 5; if (t.buys > 0 && !t.sells) s -= 10;
  return { score: Math.max(0, Math.min(100, s)), ratio };
}
async function refresh() {
  left = EVERY; const id = ++run; const key = chain; const pools = await load(key); if (id !== run) return;
  const body = $('feedBody'); const seen = new Set(); net.log.length = 0;
  const rows = (pools || []).filter((p) => p.base?.address && !seen.has(p.base.address) && seen.add(p.base.address)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 30);
  body.replaceChildren(...(rows.length ? rows.map((p) => [p, quick(p)]).map(([p, q]) => h('button', { class: 'feed-row', type: 'button', onclick: () => onPick(p.base.address, key) },
    h('span', { class: `tk-sc ${q.score >= 60 ? 'sg' : q.score >= 35 ? 'sw' : 'sr'}`, title: 'Quick estimate from pool figures. Scan for the real score.' }, q.score),
    h('span', { class: 'feed-main' }, h('b', {}, p.base.symbol || '?'), h('small', {}, `${p.createdAt ? ago(p.createdAt) : '?'} · ${p.price ? price(p.price) : p.dex || ''}`, q.ratio > 3 ? h('span', { class: 'cl-chip is-bad' }, `Bots ${q.ratio.toFixed(1)}:1`) : null)),
    h('span', { class: 'feed-num' }, usd(p.liquidity), h('small', {}, 'liquidity')))) : [h('p', { class: 'muted-p' }, pools === null ? 'The feed sources are not answering. Retrying shortly.' : `No new tokens on ${getChain(key).name} right now.`)]));
}
export function setFeedChain(key) { chain = key; $('feedBody').replaceChildren(h('p', { class: 'muted-p' }, 'Loading…')); refresh(); }
export function startFeed(key, pick) {
  onPick = pick; setFeedChain(key);
  setInterval(() => { if (document.hidden) return; left--; $('feedTimer').textContent = `${Math.max(0, left)}s`; if (left <= 0) refresh(); }, 1000);
}

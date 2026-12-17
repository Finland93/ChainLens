/** New-token feed: GeckoTerminal first, DexScreener profiles as the fallback. */
import { CHAINS } from '../core/chains.js';
import { Net } from '../core/net.js';
import { gtNewPools, dexTokens } from '../core/sources.js';
import { usd } from '../core/analyze.js';
import { $, h, ago } from './dom.js';

const EVERY = 60; let left = 0; let chain = 'solana'; let run = 0; let onPick = () => {};
const net = new Net();

async function load(key) {
  const a = await gtNewPools(net, CHAINS[key], key);
  if (a?.length) return a;
  const p = await net.json('DexScreener profiles', 'https://api.dexscreener.com/token-profiles/latest/v1');
  const mine = (p || []).filter((x) => x.chainId === key).map((x) => x.tokenAddress);
  return mine.length ? dexTokens(net, key, mine) : a;
}
async function refresh() {
  left = EVERY; const id = ++run; const key = chain; const pools = await load(key); if (id !== run) return;
  const body = $('feedBody'); const seen = new Set(); net.log.length = 0;
  const rows = (pools || []).filter((p) => p.base?.address && !seen.has(p.base.address) && seen.add(p.base.address)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 30);
  body.replaceChildren(...(rows.length ? rows.map((p) => h('button', { class: 'feed-row', type: 'button', onclick: () => onPick(p.base.address, key) },
    h('span', { class: 'feed-main' }, h('b', {}, p.base.symbol || '?'), h('small', {}, `${p.createdAt ? ago(p.createdAt) : '?'} · ${p.dex || ''}`)),
    h('span', { class: 'feed-num' }, usd(p.liquidity), h('small', {}, 'liquidity')))) : [h('p', { class: 'muted-p' }, pools === null ? 'The feed sources are not answering. Retrying shortly.' : `No new tokens on ${CHAINS[key].name} right now.`)]));
}
export function setFeedChain(key) { chain = key; $('feedBody').replaceChildren(h('p', { class: 'muted-p' }, 'Loading…')); refresh(); }
export function startFeed(key, pick) {
  onPick = pick; setFeedChain(key);
  setInterval(() => { if (document.hidden) return; left--; $('feedTimer').textContent = `${Math.max(0, left)}s`; if (left <= 0) refresh(); }, 1000);
}

/** Page controller: input, routing, progress, history. All analysis happens in core/. */
import { scan, CHAINS, getChain, ENGINE_VERSION } from '../core/scan.js';
import { report } from './render.js';
import { startFeed, setFeedChain } from './feed.js';
import * as store from './storage.js';
import { $, h, icon, short, ago } from './dom.js';

let busy = false; let last = 0; let chain = 'solana'; const tally = { n: 0, bad: 0 };
const scoreClass = (l) => ({ safe: 'sg', warn: 'sw', risk: 'sw' }[l] || 'sr');

function selectChain(key, feed = true) {
  chain = key; document.documentElement.style.setProperty('--chain-color', CHAINS[key].color);
  if (CHAINS[key].extra) $('chains').querySelector('details').open = true;
  for (const b of $('chains').querySelectorAll('.cp')) { b.classList.toggle('active', b.dataset.chain === key); b.setAttribute('aria-pressed', b.dataset.chain === key); }
  $('exChips').replaceChildren(...CHAINS[key].examples.map(([a, n]) => h('button', { class: 'ex-chip', type: 'button', onclick: () => run(a, key) }, n)));
  if (feed) setFeedChain(key);
}
async function copy(text, btn) { try { await navigator.clipboard.writeText(text); const old = [...btn.childNodes]; btn.replaceChildren('Copied'); setTimeout(() => btn.replaceChildren(...old), 1500); } catch { prompt('Copy:', text); } }
function fail(msg) { $('emptyState').hidden = true; $('results').style.display = 'block'; $('results').replaceChildren(h('div', { class: 'card-s cl-error', role: 'alert' }, icon('exclamation-octagon'), h('div', {}, h('h3', {}, 'Scan not completed'), h('p', {}, msg)))); }

async function run(input, hint, push = true) {
  if (busy) return;
  if (!navigator.onLine) return fail('You appear to be offline. Check your connection and try again.');
  busy = true; $('inp').value = input; $('scanBtn').disabled = true; $('overlay').classList.add('on');
  try {
    // Five seconds between scans, so that the free data sources keep answering.
    const wait = 5000 - (Date.now() - last); if (wait > 0) { $('ovSub').textContent = 'Short pause between scans'; await new Promise((res) => setTimeout(res, wait)); }
    const r = await scan(input, { chain: hint, onProgress: (s) => { $('ovSub').textContent = s; } });
    if (r.chain !== chain && CHAINS[r.chain]) selectChain(r.chain);
    if (push) { const u = new URL(location.href); u.search = new URLSearchParams({ token: r.address, chain: r.chain }); history.pushState({}, '', u); }
    document.title = `${r.token.symbol}: ${r.score}/100 ${r.verdict} | ChainLens`;
    const entry = { address: r.address, chain: r.chain, name: r.token.name, symbol: r.token.symbol, score: r.score, verdict: r.verdict, cls: r.level, ts: Date.now() };
    store.put('history', entry); if (store.has('watchlist', r.address)) store.put('watchlist', entry);
    $('emptyState').hidden = true; $('results').style.display = 'block';
    report(r, { copy, scan: run, saved: store.has('watchlist', r.address), toggleSave: () => { const on = !store.has('watchlist', r.address); if (on) store.put('watchlist', entry); else store.drop('watchlist', r.address); return on; } });
    tally.n++; if (r.score < 35) tally.bad++; $('hScanned').textContent = tally.n; $('hThreats').textContent = tally.bad;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (e) { if (!e.code) console.error(e); fail(e.code ? e.message : 'Something went wrong while analysing this token. Please try again.'); } finally { busy = false; last = Date.now(); $('scanBtn').disabled = false; $('overlay').classList.remove('on'); }
}

let panel = 'history';
function drawPanel(which = panel) {
  panel = which; const items = store.list(which).slice().reverse();
  for (const b of document.querySelectorAll('.pm-tab')) b.classList.toggle('active', b.dataset.p === which);
  $('panelBody').replaceChildren(...(items.length ? items.map((e) => h('div', { class: 'cl-saved' }, h('button', { type: 'button', class: 'cl-saved-main', onclick: () => { closePanel(); run(e.address, e.chain); } }, h('span', { class: `tk-sc ${scoreClass(e.cls)}` }, e.score ?? '?'), h('span', {}, h('b', {}, e.name || e.symbol || '?'), h('small', {}, `${e.chain ? getChain(e.chain).name : ''} · ${short(e.address)} · ${e.ts ? ago(e.ts) : ''}`))), h('button', { type: 'button', class: 'pm-remove', 'aria-label': 'Remove', onclick: () => { store.drop(which, e.address); drawPanel(); } }, icon('x')))) : [h('p', { class: 'muted-p' }, which === 'history' ? 'No scans yet.' : 'Nothing saved yet.')]));
}
const openPanel = (w) => { drawPanel(w); $('panelOverlay').style.display = 'grid'; $('panelClose').focus(); };
const closePanel = () => { $('panelOverlay').style.display = 'none'; };

const pill = ([k, c]) => h('button', { class: 'cp', type: 'button', 'data-chain': k, onclick: () => selectChain(k) }, h('span', { class: 'cd', style: { '--c': c.color } }), c.name); const every = Object.entries(CHAINS); const more = every.filter(([, c]) => c.extra);
$('chains').replaceChildren(...every.filter(([, c]) => !c.extra).map(pill), h('details', { class: 'cl-more' }, h('summary', { class: 'cp' }, `${more.length} more chains`), h('div', {}, more.map(pill))));
$('version').textContent = ENGINE_VERSION;
$('form').addEventListener('submit', (e) => { e.preventDefault(); run($('inp').value); });
$('btnHistory').addEventListener('click', () => openPanel('history')); $('btnWatch').addEventListener('click', () => openPanel('watchlist'));
for (const b of document.querySelectorAll('.pm-tab')) b.addEventListener('click', () => drawPanel(b.dataset.p));
$('panelClose').addEventListener('click', closePanel); $('panelOverlay').addEventListener('click', (e) => { if (e.target === e.currentTarget) closePanel(); });
$('panelClear').addEventListener('click', () => { if (confirm(`Clear all ${panel} entries?`)) { store.clear(panel); drawPanel(); } });
$('menuToggle').addEventListener('click', () => $('hdrNav').classList.toggle('open'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); $('inp').select(); } });

function route() {
  const q = new URLSearchParams(location.search); const key = /^[a-z0-9-]{2,30}$/.test(q.get('chain') || '') ? q.get('chain') : undefined;
  if (CHAINS[key] && key !== chain) selectChain(key);
  if (q.get('token')) run(q.get('token'), key, false); else { $('results').style.display = 'none'; $('emptyState').hidden = false; document.title = 'ChainLens | Free token safety scanner'; }
}
selectChain(chain, false); startFeed(chain, run); window.addEventListener('popstate', route); route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

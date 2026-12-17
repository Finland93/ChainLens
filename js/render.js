/** Turns a scan result (plain data from core/scan.js) into the report. */
import { CHAINS } from '../core/chains.js';
import { usd } from '../core/analyze.js';
import { h, icon, ext, short, ago, price, $ } from './dom.js';

const COLOR = { safe: '#10b981', warn: '#f5b23d', risk: '#f97b3d', danger: '#ef4444', scam: '#e11d48', unknown: '#8083a0' };
const MARK = { pass: ['check-circle-fill', 'Passed'], warn: ['exclamation-circle-fill', 'Caution'], fail: ['x-circle-fill', 'Problem'], critical: ['x-octagon-fill', 'Critical'], unknown: ['question-circle', 'Unknown'], info: ['info-circle', 'Info'] };
const FLAG = { CONFIRMED_RUG: 'Pulled liquidity', HONEYPOT_DEPLOYER: 'Made a honeypot', DEV_DUMP: 'Dumped on holders', LINKED_TO_RUGGER: 'Linked to a flagged wallet' };
const card = (title, ic, ...kids) => h('section', { class: 'card-s cl-card' }, h('h3', { class: 'tab-h' }, icon(ic), title), ...kids);
const kv = (k, v) => (v === null || v === undefined || v === '' ? null : h('div', { class: 'cl-kv' }, h('span', {}, k), h('b', {}, v)));
const when = (x, f) => (x ? f(x) : null);

function checkRow(c, ex) {
  const [ic, label] = MARK[c.status];
  return h('li', { class: `cl-check is-${c.status}` }, h('span', { class: 'cl-ico', title: label }, icon(ic), h('span', { class: 'sr-only' }, label)),
    h('div', {}, h('b', {}, c.title), c.detail ? h('p', {}, c.detail) : null, c.source || c.tx ? h('small', {}, c.source, c.tx ? [c.source ? ' · ' : '', ext(ex.tx + c.tx, 'View transaction')] : null) : null));
}

function hero(r, a) {
  const t = r.token; const letter = h('span', { class: 'cl-logo' }, (t.symbol || '?').slice(0, 1).toUpperCase());
  if (t.image) { const img = h('img', { src: t.image, alt: '', loading: 'lazy', class: 'cl-logo' }); img.onerror = () => img.replaceWith(letter); a.logo = img; }
  const C = 2 * Math.PI * 52; const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ring.setAttribute('viewBox', '0 0 120 120');
  for (const [cls, dash] of [['bg', C], ['fg', (C * r.score) / 100]]) { const c = document.createElementNS(ring.namespaceURI, 'circle'); for (const [k, v] of Object.entries({ cx: 60, cy: 60, r: 52, class: cls, 'stroke-dasharray': `${dash} ${C}` })) c.setAttribute(k, v); ring.append(c); }
  return h('section', { class: 'card-s cl-hero', style: { '--lv': COLOR[r.level] } },
    h('div', { class: 'cl-id' }, a.logo || letter, h('div', {}, h('h2', {}, t.name || t.symbol || 'Unknown token', ' ', h('span', {}, `$${t.symbol || '?'}`)),
      h('p', {}, h('span', { class: 'cl-chip' }, r.chainName), h('button', { class: 'cl-addr', type: 'button', title: 'Copy address', onclick: (e) => a.copy(r.address, e.currentTarget) }, short(r.address), ' ', icon('copy'))),
      h('div', { class: 'cl-nums' }, kv('Price', price(t.price)), kv('Liquidity', usd(r.stats.liq)), kv('Market cap', usd(t.mcap ?? t.fdv)), kv('24 h volume', usd(t.volume24)), kv('Holders', r.stats.holderCount?.toLocaleString('en-US')), kv('Age', t.createdAt ? ago(t.createdAt) : null)))),
    h('div', { class: 'cl-score' }, h('div', { class: 'cl-ring', role: 'img', 'aria-label': `Safety score ${r.score} of 100` }, ring, h('strong', {}, r.score), h('small', {}, 'of 100')), h('div', { class: 'cl-verdict' }, r.verdict), h('div', { class: 'cl-cov' }, `${r.coverage}% of checks answered`)),
    h('p', { class: 'cl-sum' }, r.summary, r.limitedBy && r.score === r.limitedBy.cap ? h('span', {}, ` Score is limited to ${r.limitedBy.cap} because of: ${r.limitedBy.title}.`) : null));
}

const table = (head, rows) => h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, head.map((x) => h('th', {}, x)))), h('tbody', {}, rows.map((c) => h('tr', {}, c.map((x) => (x instanceof Node && x.tagName === 'TD' ? x : h('td', {}, x ?? '?'))))))));
const signed = (n) => (n === null || n === undefined || n === '' || !Number.isFinite(Number(n)) ? h('td', {}, '?') : h('td', { class: Number(n) >= 0 ? 'is-buy' : 'is-sell' }, `${Number(n) >= 0 ? '+' : ''}${Number(n).toFixed(1)}%`));
const SPAN = { m5: '5 min', m15: '15 min', m30: '30 min', h1: '1 h', h6: '6 h', h24: '24 h' };
const PATTERN = { detected: ['x-octagon-fill', 'Detected'], signs: ['exclamation-circle-fill', 'Some signs'], clear: ['check-circle-fill', 'Not found'], unknown: ['question-circle', 'Not enough data'] };
const patternCard = (r) => card('Scam patterns', 'shield-exclamation', h('div', { class: 'cl-patterns' }, r.patterns.map((p) => h('div', { class: `cl-pattern is-${p.status}` }, h('b', {}, icon(PATTERN[p.status][0]), ' ', p.name), h('span', {}, PATTERN[p.status][1]), h('p', {}, p.evidence.length ? p.evidence.slice(0, 3).join('. ') + '.' : p.about)))));

const BOT_LEVEL = { low: ['safe', 'Low'], some: ['warn', 'Some'], elevated: ['risk', 'Elevated'], high: ['danger', 'High'], unknown: ['unknown', 'Unknown'] };
function botsTab(r, ex) {
  const b = r.stats.bot; const [lv, label] = BOT_LEVEL[b.level]; const pct = b.share === null ? null : Math.round(b.share * 100);
  return [card('Bot activity', 'robot',
    h('div', { class: 'cl-botmeter', style: { '--lv': COLOR[lv] } }, h('strong', {}, pct === null ? '?' : `${pct}%`), h('div', {}, h('b', {}, `${label} bot activity`), h('span', { class: 'cl-track' }, h('i', { style: { width: `${pct ?? 0}%`, background: COLOR[lv] } })), h('small', {}, pct === null ? 'Individual trades or wallets are unavailable.' : `Estimated from the last ${b.count} trades by ${b.wallets} wallets in the main pool, read from ${r.tradeSource}.`))),
    h('div', { class: 'cl-grid' }, kv('Most trades per wallet', b.worst ? `${b.worst.toFixed(1)}:1` : null), kv('Longest buy streak', b.count >= 10 ? b.streak : null), kv('Average buy', b.avgBuy === null ? null : usd(b.avgBuy)), kv('Average sell', b.avgSell === null ? null : usd(b.avgSell)), kv('Whale trades', b.count >= 10 ? b.whales : null), kv('Trades under $1', b.count >= 10 ? b.micro : null), kv('Sandwich attacks', b.sandwich?.count))),
  card('Bot checks', 'list-check', h('ul', { class: 'cl-checks' }, r.checks.filter((c) => c.cat === 'bots').map((c) => checkRow(c, ex)))),
  card('Unique wallets by time', 'clock-history', b.windows.length ? table(['Period', 'Buys', 'Buyers', 'Per buyer', 'Sells', 'Sellers', 'Per seller'], b.windows.map((w) => [SPAN[w.w], w.buys, w.buyers, w.buyRatio?.toFixed(1), w.sells, w.sellers, w.sellRatio?.toFixed(1)])) : h('p', { class: 'muted-p' }, 'No data.'), h('p', { class: 'muted-p' }, 'More than 3 trades per wallet is unusual, more than 10 is almost always automated.')),
  card('Most active wallets', 'wallet2', b.top.length && b.wallets !== null ? table(['Wallet', 'Trades', 'Bought', 'Sold', 'Looks like'], b.top.map((w) => [ext(ex.address + w.wallet, short(w.wallet)), w.trades, usd(w.buy), usd(w.sell), w.why.length ? h('span', { class: 'cl-chip is-bad' }, `Bot: ${w.why.join(', ')}`) : 'Normal trader'])) : h('p', { class: 'muted-p' }, 'Trader wallets are unavailable.')),
  h('div', { class: 'cl-two' },
    card('Identical trade sizes', 'files', b.identical.length ? table(['Size', 'Trades', 'Wallets'], b.identical.map((x) => [`$${x.usd.toFixed(2)}`, x.n, x.wallets])) : h('p', { class: 'muted-p' }, b.count >= 10 ? 'None repeated three times or more.' : 'No data.')),
    card('Same-second trades', 'lightning', b.clusters.length ? table(['Time', 'Trades', 'Wallets'], b.clusters.map((x) => [`${ago(x.at)} ago`, x.n, x.wallets])) : h('p', { class: 'muted-p' }, b.count >= 10 ? 'None with three trades or more.' : 'No data.')))];
}

function overview(r, ex) {
  const bars = r.breakdown.map((b) => h('div', { class: 'cl-bar' }, h('span', {}, b.label), h('span', { class: 'cl-track' }, h('i', { style: { width: `${b.pct ?? 0}%`, background: b.pct === null ? 'transparent' : COLOR[b.pct >= 80 ? 'safe' : b.pct >= 55 ? 'warn' : b.pct >= 30 ? 'risk' : 'danger'] } })), h('b', {}, b.pct === null ? '?' : b.pct)));
  return [h('div', { class: 'cl-two' },
    card('What we found', 'flag', r.reasons.length ? h('ul', { class: 'cl-checks' }, r.reasons.map((c) => checkRow(c, ex))) : h('p', { class: 'muted-p' }, 'No warnings. That is not a guarantee of safety.')),
    card('Score by area', 'bar-chart-steps', bars, h('p', { class: 'muted-p' }, 'A question mark means no source could answer. Missing data never adds points.'))), patternCard(r)];
}

function checksTab(r, ex) {
  return r.breakdown.map((b) => { const l = r.checks.filter((c) => c.cat === b.key); return l.length ? card(b.label, { trading: 'cart-check', contract: 'file-earmark-code', creator: 'person-badge', liquidity: 'droplet-half', holders: 'people', bots: 'robot', market: 'activity', social: 'globe' }[b.key], h('ul', { class: 'cl-checks' }, l.map((c) => checkRow(c, ex)))) : null; });
}

function creatorTab(r, ex) {
  const c = r.creator; const l = r.launcher;
  if (!c) return [card('Creator', 'person-badge', h('p', { class: 'muted-p' }, l?.factory ? ['This token came from a shared factory (', ext(ex.address + l.factory, short(l.factory)), '), and the wallet that used it could not be resolved.'] : 'The launching wallet could not be found.'))];
  return [card('Creator wallet', 'person-badge',
    h('div', { class: 'cl-grid' }, kv('Wallet', ext(ex.address + c.wallet, short(c.wallet))), kv('Found by', l?.method), kv('Confidence', l?.confidence), when(l?.factory, (f) => kv('Through factory', ext(ex.address + f, short(f)))), when(l?.tx, (t) => kv('Launch transaction', ext(ex.tx + t, short(t)))), kv('Still holds', r.stats.heldByCreator === null ? 'unknown' : `${r.stats.heldByCreator.toFixed(1)}%`), kv('Known launches', `${c.launches}${c.historyKnown ? '' : '+'}`)),
    h('h4', { class: 'cl-h4' }, 'Evidence against this wallet'),
    c.flags.length || c.reports?.length ? h('ul', { class: 'cl-flags' }, c.flags.map((f) => h('li', {}, h('b', {}, FLAG[f.type] || f.type), ' ', f.detail, f.tx ? [' · ', ext(ex.tx + f.tx, 'proof')] : null, f.at ? h('small', {}, ` ${ago(f.at)} ago`) : null)), (c.reports || []).map((x) => h('li', {}, h('b', {}, 'Reported'), ` ${x} (GoPlus)`))) : h('p', { class: 'muted-p' }, c.reports === null ? 'The report database did not answer.' : 'None in the ChainLens registry or the GoPlus address database.'),
    h('p', { class: 'muted-p' }, 'Flags describe transactions, not people. ', ext('https://github.com/Finland93/ChainLens/issues/new?template=creator_report.md', 'Report a wallet'), ' or ', ext('https://github.com/Finland93/ChainLens/issues/new?template=flag_appeal.md', 'appeal a flag'), '.')),
  card('Other tokens by this wallet', 'collection', c.others.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, 'Token'), h('th', {}, 'Address'), h('th', {}, 'Liquidity now'))), h('tbody', {}, c.others.slice().sort((a, b) => (b.liquidity || 0) - (a.liquidity || 0)).map((t) => h('tr', {}, h('td', {}, t.symbol || '?'), h('td', {}, ext(ex.token + t.address, short(t.address))), h('td', {}, !c.priced ? '?' : t.traded ? usd(t.liquidity) : 'never traded')))))) : h('p', { class: 'muted-p' }, c.historyKnown ? 'No other tokens found.' : 'None found so far. Launchpad tokens are only visible from the moment ChainLens started watching.'))];
}

function holdersTab(r, ex) {
  const name = { wallet: 'Wallet', contract: 'Contract', pool: 'Pool', burned: 'Burned', locked: 'Locked', exchange: 'Exchange' }; const hs = r.stats.holders;
  return [card('Largest holders', 'people', hs.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Address'), h('th', {}, 'Type'), h('th', {}, 'Share'))), h('tbody', {}, hs.slice(0, 20).map((x, i) => h('tr', {}, h('td', {}, i + 1), h('td', {}, ext(ex.address + x.address, short(x.address)), r.creator && x.address.toLowerCase() === r.creator.wallet.toLowerCase() ? h('span', { class: 'cl-chip is-bad' }, 'Creator') : null, x.insider ? h('span', { class: 'cl-chip is-bad' }, 'Insider') : null), h('td', {}, x.tag || name[x.type]), h('td', {}, `${x.pct.toFixed(2)}%`)))))) : h('p', { class: 'muted-p' }, 'No source returned a holder list.')),
    card('Supply', 'coin', h('div', { class: 'cl-grid' }, kv('Total supply', when(r.supply.total, (n) => n.toLocaleString('en-US', { maximumFractionDigits: 0, notation: n >= 1e9 ? 'compact' : 'standard' }))), kv('Burned', hs.length ? `${r.supply.burnedPct.toFixed(1)}%` : null), kv('In pools', hs.length ? `${r.stats.inPools.toFixed(1)}%` : null), kv('Market cap', usd(r.token.mcap)), kv('Fully diluted value', usd(r.token.fdv)))),
    r.lpHolders.length ? card('Who owns the liquidity', 'safe2', table(['Address', 'Type', 'Share', 'Lock ends'], r.lpHolders.map((x) => [ext(ex.address + x.address, short(x.address)), x.tag || (/^0x0+(dead)?$/i.test(x.address) ? 'Burned' : x.locked ? 'Locked' : x.contract ? 'Contract' : 'Wallet'), `${x.pct.toFixed(1)}%`, x.lockEnds.length ? new Date(Math.min(...x.lockEnds)).toISOString().slice(0, 10) : '-']))) : r.markets?.length ? card('Liquidity locks', 'safe2', table(['Market', 'Locked', 'Value'], r.markets.slice().sort((a, b) => b.usd - a.usd).slice(0, 8).map((m) => [m.type || '?', m.lockedPct === null ? '?' : `${m.lockedPct.toFixed(0)}%`, usd(m.usd)]))) : null,
    card('Liquidity', 'droplet-half', h('ul', { class: 'cl-checks' }, r.checks.filter((c) => c.cat === 'liquidity').map((c) => checkRow(c, ex))), h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, 'Pool'), h('th', {}, 'Pair'), h('th', {}, 'Liquidity'), h('th', {}, 'Age'))), h('tbody', {}, r.pools.slice(0, 10).map((p) => h('tr', {}, h('td', {}, `${p.dex} ${p.labels.join(' ')}`), h('td', {}, `${p.base.symbol}/${p.quote?.symbol || '?'}`), h('td', {}, usd(p.liquidity)), h('td', {}, p.createdAt ? ago(p.createdAt) : '?')))))))];
}

function tradingTab(r) {
  const s = r.sim; const chain = CHAINS[r.chain]; const spans = Object.keys(SPAN).filter((k) => r.stats.bot.windows.some((w) => w.w === k) || r.token.change[k] !== undefined);
  return [card('Sell simulation', 'cpu', s ? [h('div', { class: 'cl-grid' }, kv('Holders tested', s.tested), kv('Blocked', s.failed), kv('Measured sell tax', s.sellTax === null ? '?' : `${s.sellTax.toFixed(1)}%`), kv('Measured buy tax', s.buyTax === null ? '?' : `${s.buyTax.toFixed(1)}%`)), h('p', { class: 'muted-p' }, 'Real holders were used in a read-only simulation of moving tokens into the pool. Nothing was signed or sent. Restrictions inside a router or a v4 hook are not covered.')] : h('p', { class: 'muted-p' }, chain.family === 'evm' ? 'The simulation could not run for this token.' : 'Not needed on Solana: sell restrictions are visible in the token settings.')),
    card('Trading by time', 'clock-history', spans.length ? table(['Period', 'Price', 'Volume', 'Buys', 'Sells', 'Buy share'], spans.map((k) => { const w = r.stats.bot.windows.find((x) => x.w === k); const n = w ? w.buys + w.sells : 0; return [SPAN[k], signed(r.token.change[k]), r.token.volume?.[k] === undefined ? '?' : usd(Number(r.token.volume[k])), w?.buys, w?.sells, n ? `${Math.round((w.buys / n) * 100)}%` : '-']; })) : h('p', { class: 'muted-p' }, 'No data.'), h('p', { class: 'muted-p' }, 'Figures are for the largest pool.')),
    card('Price chart', 'graph-up', h('iframe', { class: 'cl-chart', loading: 'lazy', title: 'Price chart', src: `https://www.geckoterminal.com/${chain.gecko}/pools/${r.pools[0].address}?embed=1&info=0&swaps=0` })),
    card('Latest trades', 'arrow-left-right', r.trades?.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, 'Age'), h('th', {}, 'Side'), h('th', {}, 'Value'), h('th', {}, 'Wallet'))), h('tbody', {}, r.trades.slice(0, 30).map((t) => h('tr', {}, h('td', {}, ago(t.t)), h('td', { class: t.kind === 'sell' ? 'is-sell' : 'is-buy' }, t.kind), h('td', {}, usd(t.usd)), h('td', {}, t.wallet ? ext(chain.explorer.address + t.wallet, short(t.wallet)) : '?')))))) : h('p', { class: 'muted-p' }, 'Individual trades are unavailable.'), r.tradeSource === 'the blockchain' ? h('p', { class: 'muted-p' }, 'Read from the blockchain. Values use the current price and times are estimates.') : null)];
}

function linksTab(r, ex, a) {
  const t = r.token; const c = CHAINS[r.chain]; const uniq = [...new Map(r.sources.map((s) => [s.source, s])).values()].map((s) => r.sources.find((x) => x.source === s.source && x.ok) || s);
  const links = [['Explorer', ex.token + r.address], ['DexScreener', `https://dexscreener.com/${r.chain}/${r.address}`], ['GeckoTerminal', `https://www.geckoterminal.com/${c.gecko}/pools/${r.pools[0].address}`], ...t.websites.map((w) => [w.label || 'Website', w.url]), ...t.socials.map((s) => [s.type || s.platform || 'Social', s.url])];
  return [card('Links', 'link-45deg', h('div', { class: 'cl-links' }, links.filter((l) => /^https?:/.test(l[1] || '')).map(([n, u]) => ext(u, n))), h('p', { class: 'muted-p' }, 'Website and social links are supplied by the token itself. Treat them with care.')),
    card('Tokens with the same symbol', 'copy', r.copycats.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' }, h('tbody', {}, r.copycats.map((p) => h('tr', {}, h('td', {}, p.base.name), h('td', {}, CHAINS[p.chain]?.name || p.chain), h('td', {}, usd(p.liquidity)), h('td', {}, p.createdAt ? ago(p.createdAt) : '?', p.createdAt && r.token.createdAt && p.createdAt < r.token.createdAt ? h('span', { class: 'cl-chip is-tag' }, 'Older') : null, p.liquidity > (r.stats.liq || 0) ? h('span', { class: 'cl-chip is-tag' }, 'More liquidity') : null), h('td', {}, CHAINS[p.chain] ? h('button', { class: 'sh-btn', type: 'button', onclick: () => a.scan(p.base.address, p.chain) }, 'Scan') : null)))))) : h('p', { class: 'muted-p' }, 'None with meaningful liquidity.')),
    card('Data sources for this scan', 'broadcast', h('ul', { class: 'cl-src' }, uniq.map((s) => h('li', { class: s.ok ? 'ok' : 'no' }, icon(s.ok ? 'check2' : 'x'), ` ${s.source}`, h('small', {}, s.ok ? (s.ms ? ` ${s.ms} ms` : '') : ` ${s.note}`)))), h('p', { class: 'muted-p' }, `Engine ${r.engine} · finished in ${(r.ms / 1000).toFixed(1)} s${r.registryAt ? ` · creator registry updated ${ago(r.registryAt)} ago` : ' · creator registry not available'}`))];
}

export function report(r, actions) {
  const ex = CHAINS[r.chain].explorer; const a = { ...actions };
  const tabs = [['Overview', 'speedometer2', () => overview(r, ex)], [`All checks (${r.counts.total})`, 'list-check', () => checksTab(r, ex)], ['Bots', 'robot', () => botsTab(r, ex)], ['Creator', 'person-badge', () => creatorTab(r, ex)], ['Holders & liquidity', 'people', () => holdersTab(r, ex)], ['Trading', 'graph-up', () => tradingTab(r)], ['Links & sources', 'link-45deg', () => linksTab(r, ex, a)]];
  const panel = h('div', { class: 'cl-panel', role: 'tabpanel' });
  const buttons = tabs.map(([name, ic, make], i) => h('button', { class: 'tab', role: 'tab', type: 'button', onclick: () => show(i) }, icon(ic), h('span', {}, name)));
  const show = (i) => { buttons.forEach((b, j) => { b.classList.toggle('active', i === j); b.setAttribute('aria-selected', i === j); }); panel.replaceChildren(...tabs[i][2]().flat().filter(Boolean)); };
  const fav = h('button', { class: 'sh-btn', type: 'button', onclick: () => { fav.replaceChildren(...favText(a.toggleSave())); } }); const favText = (on) => [icon(on ? 'star-fill' : 'star'), on ? ' Saved' : ' Save']; fav.append(...favText(a.saved));
  const text = encodeURIComponent(`$${r.token.symbol} scored ${r.score}/100 on ChainLens: ${r.verdict}`); const url = encodeURIComponent(location.href);
  $('results').replaceChildren(hero(r, a), h('div', { class: 'share-bar' }, h('button', { class: 'sh-btn', type: 'button', onclick: (e) => a.copy(location.href, e.currentTarget) }, icon('link-45deg'), ' Copy link'), ext(`https://x.com/intent/tweet?text=${text}&url=${url}`, icon('twitter-x'), ' X'), ext(`https://t.me/share/url?url=${url}&text=${text}`, icon('telegram'), ' Telegram'), fav, h('button', { class: 'sh-btn', type: 'button', onclick: () => shareCard(r) }, icon('image'), ' Image'), h('button', { class: 'sh-btn', type: 'button', onclick: () => a.scan(r.address, r.chain) }, icon('arrow-clockwise'), ' Rescan')), h('div', { class: 'tabs', role: 'tablist' }, buttons), panel);
  for (const l of document.querySelectorAll('.share-bar a')) l.className = 'sh-btn';
  show(0);
}

function shareCard(r) {
  const c = h('canvas', { width: 1200, height: 630 }); const x = c.getContext('2d'); const col = COLOR[r.level];
  x.fillStyle = '#090a12'; x.fillRect(0, 0, 1200, 630); x.fillStyle = col; x.fillRect(0, 0, 14, 630);
  const put = (s, px, y, size, color, w = 700, max = 1060) => { x.font = `${w} ${size}px Outfit, sans-serif`; x.fillStyle = color; let t = s; while (t.length > 3 && x.measureText(t).width > max) t = t.slice(0, -2); x.fillText(t === s ? s : t + '…', px, y); };
  put(`${r.token.name || ''} ($${r.token.symbol})`, 70, 110, 52, '#f3f5fb', 700, 780); put(`${r.chainName} · ${short(r.address)}`, 70, 160, 28, '#b0b3d0', 400);
  put(String(r.score), 70, 330, 150, col, 800); put('/ 100', 70 + (String(r.score).length * 88) + 20, 330, 40, '#8083a0'); put(r.verdict, 480, 320, 56, col, 800, 660);
  r.reasons.slice(0, 4).forEach((q, i) => put('• ' + q.title, 70, 410 + i * 46, 30, '#d6d8ea', 500)); if (!r.reasons.length) put('No known risk pattern found. Not a guarantee.', 70, 410, 30, '#d6d8ea', 500);
  put('ChainLens · automated analysis, not financial advice', 70, 598, 22, '#8083a0', 400);
  const link = h('a', { download: `chainlens-${(r.token.symbol || 'token').replace(/\W/g, '')}.png` }); link.href = c.toDataURL('image/png'); link.click();
}

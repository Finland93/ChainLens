/** Tiny DOM builder. All text goes through textContent, so token names can never inject markup. */
export const $ = (id) => document.getElementById(id);
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'href' || k === 'src') { if (/^(https?:|data:image\/|\.|#|[a-z0-9/_-]+\.)/i.test(v)) el.setAttribute(k, v); } else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false).map((x) => (x instanceof Node ? x : document.createTextNode(String(x)))));
  return el;
}
/** The same for SVG. Attribute values are numbers or fixed strings from our own code. */
export function svg(tag, props = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  el.append(...kids.filter((x) => x !== null && x !== undefined)); return el;
}
export const icon = (n) => h('i', { class: `bi bi-${n}`, 'aria-hidden': 'true' });
export const ext = (href, ...kids) => h('a', { href, target: '_blank', rel: 'noopener nofollow' }, ...kids);
export const short = (a) => (a && a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a || '');
export function ago(ms) {
  const m = Math.max(0, Date.now() - ms) / 60_000;
  return m < 1 ? 'now' : m < 60 ? `${Math.floor(m)}m` : m < 1440 ? `${Math.floor(m / 60)}h` : m < 43_200 ? `${Math.floor(m / 1440)}d` : m < 525_600 ? `${Math.floor(m / 43_200)}mo` : `${(m / 525_600).toFixed(1)}y`;
}
export function price(n) {
  if (!n) return '?';
  if (n >= 1) return '$' + n.toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 0 : 2 });
  return '$' + n.toFixed(Math.min(18, 3 - Math.floor(Math.log10(n)))).replace(/0+$/, '');
}

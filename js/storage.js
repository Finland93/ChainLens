/** History and watchlist. Stored only in this browser. Keys are the same as in v4, so existing data is kept. */
const KEY = { history: 'cl_history', watchlist: 'cl_favorites' };
export const list = (k) => { try { const v = JSON.parse(localStorage.getItem(KEY[k])); return Array.isArray(v) ? v : []; } catch { return []; } };
const save = (k, v) => { try { localStorage.setItem(KEY[k], JSON.stringify(v.slice(-50))); } catch { /* private mode or full: the app works without it */ } };
export const put = (k, e) => save(k, [...list(k).filter((x) => x.address !== e.address), e]);
export const drop = (k, address) => save(k, list(k).filter((x) => x.address !== address));
export const clear = (k) => save(k, []);
export const has = (k, address) => list(k).some((x) => x.address === address);

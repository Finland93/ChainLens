/** Command line scan: npm run scan -- <address> [chain] */
import { scan } from '../core/scan.js';
const [address, chain] = process.argv.slice(2);
if (!address) { console.error('Usage: npm run scan -- <address> [chain]'); process.exit(1); }
try {
  const r = await scan(address, { chain });
  console.log(`${r.token.symbol} on ${r.chainName}: ${r.score}/100 ${r.verdict} (data coverage ${r.coverage}%, ${r.ms} ms)\n${r.summary}\n`);
  for (const c of r.checks) console.log(`${c.status.padEnd(8)} ${c.cat.padEnd(9)} ${c.title}${c.detail ? ' - ' + c.detail : ''}`);
  console.log('\nSources: ' + r.sources.map((s) => `${s.source}${s.ok ? '' : ' [' + s.note + ']'}`).join(', '));
} catch (e) { console.error(e.message); process.exit(1); }

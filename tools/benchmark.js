/**
 * npm run benchmark [file.json] - scores real tokens live and checks that known-good and known-bad ones land on the right side.
 * The list is in tests/benchmark.json. Live data changes, so this is a manual quality check, not a CI test.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scan } from '../core/scan.js';
import { sleep } from '../core/net.js';
const set = JSON.parse(await readFile(process.argv[2] || join(import.meta.dirname, '../tests/benchmark.json'), 'utf8')); const times = []; let wrong = 0;
for (const [group, { min = 0, max = 100, onlyBots = false, tokens }] of Object.entries(set)) {
  let hit = 0;
  for (const [chain, address, symbol] of tokens) {
    try { const r = await scan(address, { chain }); // Bots may pull a well-known token down, but nothing else may call it dangerous.
      const other = onlyBots ? r.reasons.filter((c) => c.status === 'critical' && !['bots', 'trades'].includes(c.cat)) : []; const ok = r.score >= min && r.score <= max && !other.length; ok ? hit++ : wrong++; times.push(r.ms); console.log(`${ok ? 'ok   ' : 'WRONG'} ${group} ${chain} ${symbol}: ${r.score} ${r.verdict}, coverage ${r.coverage}%${r.sim ? `, simulated ${r.sim.tested - r.sim.failed}/${r.sim.tested} sells` : ''} - ${r.summary}`); } catch (e) { wrong++; console.log(`WRONG ${group} ${chain} ${symbol}: ${e.message}`); }
    await sleep(3000);
  }
  console.log(`== ${group}: ${hit}/${tokens.length} as expected\n`);
}
console.log(`median scan ${times.sort((a, b) => a - b)[times.length >> 1]} ms`); process.exit(wrong ? 1 : 0);

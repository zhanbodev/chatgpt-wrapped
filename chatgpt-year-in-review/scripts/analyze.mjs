import { homedir } from 'node:os';
import { join } from 'node:path';
import { writeFile, readFile, rename } from 'node:fs/promises';
import { readLanguage } from './language.mjs';
import { scan } from './scan.mjs';
import { percent } from './statistics.mjs';

const original = await readFile('report.json','utf8');
const report = await readLanguage();
const { year } = report;
if (report.statistics !== null) throw new Error('This report is already analyzed. Use its statistics or prepare a new directory.');
const data = await scan({
  language: report,
  home: process.env.CODEX_HOME || join(homedir(), '.codex'),
  timeZone: process.env.CODEX_YEAR_TZ || undefined, year,
});
data.locale = report.locale;
const { days, dailyPrompts, models, ...digest } = data;
if (!data.sessions) {
  console.error(JSON.stringify(data.diagnostics));
  throw new Error('No main sessions found. Check the local history, year and CODEX_HOME.');
}
// Never replace a draft that was edited while the archive scan was running.
if (await readFile('report.json','utf8') !== original) throw new Error('report.json changed during analysis. Run analysis again.');
report.statistics = data;
const temp = 'report.'+process.pid+'.tmp';
await writeFile(temp, JSON.stringify(report,null,2)+'\n', { flag: 'wx', mode: 0o600 });
await rename(temp,'report.json');
console.log(JSON.stringify({
  ...digest, peakTokens: Math.max(...days), topModels: models.slice(0, 5).map(m => ({
    name: m.name, tokens: m.total, share: percent(m.total, data.usage.total),
  })),
  leadingModelByMonth: data.months.map((v, i) => v ? models.reduce((a, b) => a.months[i] >= b.months[i] ? a : b).name : null),
}, null, 2));

import { writeFile } from 'node:fs/promises';
import { newReport } from './language.mjs';

const [locale, year] = process.argv.slice(2);
const report = newReport(locale, Number(year || process.env.CODEX_YEAR || new Date().getFullYear()));
await writeFile('report.json', JSON.stringify(report,null,2)+'\n', {flag:'wx',mode:0o600});
console.log('Created report.json for '+report.year+' ('+report.locale+').');
if (new Intl.Locale(report.locale).language !== 'en') {
  console.log('Translate strings and keywords into the user’s usual language before running analyze.mjs.');
}

import { homedir } from 'node:os';
import { join } from 'node:path';
import { writeFile, readFile, rename } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { readLanguage } from './language.mjs';
import { scan } from './scan.mjs';
import { percent } from './statistics.mjs';
import { createRecall, chatHistory } from './recall.mjs';

const {values:args} = parseArgs({options:{
  'with-context':{type:'boolean'}, 'context-only':{type:'boolean'},
  month:{type:'string'}, find:{type:'string'}, history:{type:'string',multiple:true}
}});
const contextOnly = args['context-only'];
if ((args.month!==undefined || args.find!==undefined) && !contextOnly) throw new Error('Use --context-only to focus on one month or phrase.');
if (args.month!==undefined && !/^(?:[1-9]|1[012])$/.test(args.month)) throw new Error('Use --month 1 through 12.');
if (args.history && !args['with-context'] && !contextOnly) throw new Error('Select a context mode before including conversation files.');
const original = await readFile('report.json','utf8');
const report = await readLanguage();
const { year } = report;
if (report.statistics !== null && !contextOnly) throw new Error('This report is already analyzed. Use its statistics or prepare a new directory.');
const timeZone = report.statistics?.timeZone || process.env.CODEX_YEAR_TZ || undefined;
const scope = {year,timeZone,month:args.month && Number(args.month),find:args.find};
const recall = args['with-context'] || contextOnly ? createRecall(scope) : null;
const imported = args.history && await chatHistory(args.history,scope);
const data = await scan({
  language: report,
  home: process.env.CODEX_HOME || join(homedir(), '.codex'),
  timeZone, year, onPrompt:recall?.add,
});
// This separate channel is never part of the report or the data model.
const writingContext = recall ? {codex:recall.finish(),chatgpt:imported} : undefined;
if (contextOnly) {
  console.log(JSON.stringify({writingContext}));
} else {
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
    writingContext,
  }, null, 2));
}

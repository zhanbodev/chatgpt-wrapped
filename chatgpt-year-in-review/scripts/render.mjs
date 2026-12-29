import { readFile, writeFile } from 'node:fs/promises';
import { readLanguage } from './language.mjs';

const asset = name => readFile(new URL('../assets/' + name, import.meta.url), 'utf8');
// Only the data contract is editable. All markup, graphics, motion and styles
// come from the bundled template, even for a report rendered offline.
const { year, locale, strings, githubUrl, insights, letter: paragraphs, statistics: data } = await readLanguage();
if (!data) throw new Error('Run analyze.mjs before rendering report.json.');
if (Object.hasOwn(data,'writingContext')) throw new Error('Keep private writing context outside statistics.');
if (data.year !== year || data.locale !== locale) throw new Error('Year or locale changed. Prepare a new report and analyze again.');

const count = n => Number.isSafeInteger(n) && n>=0;
function series(name, values, length, expected) {
  if (!Array.isArray(values) || values.length!==length || !values.every(count) ||
      values.reduce((a,b)=>a+b,0)!==expected) throw new Error('Invalid statistics.'+name+' length or total.');
}
const dayCount = (Date.UTC(year+1,0)-Date.UTC(year,0))/86400000;
if (!count(data.usage?.total) || !count(data.prompts) || !data.sessions) throw new Error('Incomplete statistics. Run analysis in a fresh directory.');
series('months',data.months,12,data.usage.total);
series('days',data.days,dayCount,data.usage.total);
series('hours',data.hours,24,data.prompts);
series('dailyPrompts',data.dailyPrompts,dayCount,data.prompts);
if(!Array.isArray(data.models)||!Array.isArray(data.topics))throw new Error('Missing statistics.models or statistics.topics.');
series('models',data.models.map(m=>m.total),data.models.length,data.usage.total);
for(const m of data.models)series('models[].months',m.months,12,m.total);
for(const topic of data.topics)series('topics[].quarters',topic.quarters,4,topic.count);

if (!Array.isArray(paragraphs) || !paragraphs.length || paragraphs.some(p=>typeof p!=='string'||!p.trim())) {
  throw new Error('Fill report.json letter with a nonempty array of plain-text paragraphs.');
}
const letter=paragraphs.map(p=>p.trim()).join('\n\n');
if (letter.length>8000) throw new Error('Shorten letter to 8,000 characters.');
const notes={};
for (const [key,text] of Object.entries(insights)) {
  if(typeof text!=='string'||text.length>350)throw new Error('Use at most 350 characters for insights.'+key);
  if(text.trim())notes[key]=text.trim();
}
const [template, css, graphics, ui, story, scenes, letterView, wheel, motion, sharing] = await Promise.all(['report.html', 'style.css', 'art.js', 'report.js', 'story.js', 'scenes.js', 'letter.js', 'wheel.js', 'motion.js', 'sharing.js'].map(asset));
const payload = JSON.stringify({ ...data, notes, letter, locale, strings }).replaceAll('<', '\\u003c');
const direction = new Intl.Locale(locale).getTextInfo?.().direction || new Intl.Locale(locale).textInfo?.direction || 'ltr';
if (!/^https:\/\/github\.com\/[\w-]+(?:\/[\w.-]+)?\/?$/.test(githubUrl)) throw new Error('Use an HTTPS GitHub profile or repository URL in githubUrl.');
const replacements = { locale, direction, githubUrl, SHARING:sharing, CSS:css, PAYLOAD:payload, ART:graphics, UI:ui, SCENES:scenes, LETTER:letterView, WHEEL:wheel, MOTION:motion, STORY:story };
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const report = template.replace(/%%([A-Za-z][A-Za-z0-9]*)%%/g, (_,key)=>{
  if (Object.hasOwn(replacements,key)) return replacements[key];
  return escape(strings[key].replaceAll('{year}', String(data.year)));
});
await writeFile('index.html', report, { flag: 'wx', mode: 0o600 });
console.log('Created the ' + data.year + ' report in index.html');

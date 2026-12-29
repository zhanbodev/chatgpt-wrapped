import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zstdCompressSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scan, increment } from '../chatgpt-year-in-review/scripts/scan.mjs';
import { newReport, readLanguage } from '../chatgpt-year-in-review/scripts/language.mjs';
import { createStats } from '../chatgpt-year-in-review/scripts/statistics.mjs';

const jan='2026-01-01T00:30:00.000Z';
const feb='2026-02-01T10:20:00.000Z';
const line=(type,payload,timestamp=jan)=>JSON.stringify({type,timestamp,payload});
const meta=(id,extra={})=>line('session_meta',{id,timestamp:jan,source:'cli',...extra});
const usage=(total,last,timestamp)=>line('event_msg',{
  type:'token_count',info:{total_token_usage:{total_tokens:total},last_token_usage:{total_tokens:last}}
},timestamp);
const prompt=(text,timestamp)=>line('response_item',{type:'message',role:'user',content:[{type:'input_text',text}]},timestamp);

async function workspace(t){
  const dir=await mkdtemp(join(tmpdir(),'chatgpt-year-in-review-test-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await mkdir(join(dir,'sessions','old'),{recursive:true});
  await mkdir(join(dir,'archived_sessions'));
  return dir;
}
const scripts=new URL('../chatgpt-year-in-review/scripts/',import.meta.url);
function run(cwd,name,...args){
  return execFileSync(process.execPath,[fileURLToPath(new URL(name+'.mjs',scripts)),...args],{
    cwd, env:{...process.env,CODEX_HOME:cwd,CODEX_YEAR_TZ:'UTC'},stdio:'pipe',
  });
}
async function edit(cwd,change){
  const file=join(cwd,'report.json');
  const report=JSON.parse(await readFile(file,'utf8'));
  change(report);
  await writeFile(file,JSON.stringify(report));
}
const load=home=>scan({home,year:2026,timeZone:'UTC'});

test('counts compressed archives and original segment once, ignores background and mirrored messages',async t=>{
  const home=await workspace(t);
  const rows=[meta('one',{cwd:'/private-client'}),
    line('turn_context',{model:'first'}),
    prompt('# AGENTS.md instructions\nuse tools'),
    prompt('fix the UI, SECRET_A'),
    line('event_msg',{type:'user_message',message:'fix the UI, SECRET_A'}),
    usage(15,15),usage(15,15),line('turn_context',{model:'second'}),usage(23,8,feb),
  ].join('\n');
  await writeFile(join(home,'sessions','old','test.jsonl'),rows);
  await writeFile(join(home,'archived_sessions','copy.jsonl.zst'),zstdCompressSync(rows));
  await writeFile(join(home,'archived_sessions','next.jsonl.zst'),zstdCompressSync([
    meta('one',{history_base:{end_ordinal_exclusive:876}}),line('turn_context',{model:'second'}),usage(800,20,feb),
  ].join('\n')));
  await writeFile(join(home,'sessions','auto.jsonl'),[meta('auto',{source:{subagent:'review'}}),usage(999,999)].join('\n'));
  const s=await load(home);
  assert.equal(s.sessions,1);
  assert.equal(s.prompts,1);
  assert.equal(s.returning,0);
  assert.equal(s.usage.total,43);
  assert.deepEqual(s.models.map(m=>[m.name,m.total]),[['second',28],['first',15]]);
  assert.equal(s.diagnostics.background,1);
  assert.equal(s.diagnostics.duplicates,1);
  assert.equal(s.topics.length,2);
  assert.doesNotMatch(JSON.stringify(s),/private-client|SECRET_A/);
});

test('year boundary uses local event time and previous-year counter, not file name',async t=>{
  const home=await workspace(t);
  await writeFile(join(home,'sessions','old','rollout-2025.jsonl'),[
    meta('one',{timestamp:'2025-08-05T12:00:00Z'}),usage(100,100,'2025-12-31T15:55:00Z'),
    usage(140,40,'2025-12-31T16:00:01Z'),usage(143,3,'2026-12-31T16:00:01Z')
  ].join('\n'));
  const s=await scan({home,year:2026,timeZone:'Asia/Shanghai'});
  assert.equal(s.usage.total,40);
  assert.equal(s.first,'2026-01-01');
  assert.equal(s.last,s.first);
  assert.equal(s.models[0].name,'Unknown model');
  assert.equal(s.peakHour,null);
});

test('counter resets and embedded cache/reasoning are not extra usage',()=>{
  const state={};
  const totals={input_tokens:90,cached_input_tokens:40,output_tokens:10,reasoning_output_tokens:3};
  assert.deepEqual(increment({total_token_usage:totals},state),{total:100,input:90,cached:40,output:10,reasoning:3});
  assert.equal(increment({total_token_usage:totals},state),null);
  assert.equal(increment({total_token_usage:{total_tokens:8},last_token_usage:{total_tokens:8}},state).total,8);
  assert.equal(increment({last_token_usage:{total_tokens:9}},state).total,9);
});

test('retains fragments with the same session ID, skips old fork history and handles long images',async t=>{
  const home=await workspace(t);
  await writeFile(join(home,'sessions','a.jsonl'),[
    meta('test'),prompt('implement the UI'),usage(42,42),'not-json',
    line('response_item',{role:'user',content:[{type:'input_text',text:'test the design'},{type:'input_image',image_url:'x'.repeat(790000)}]}),
  ].join('\n'));
  await writeFile(join(home,'sessions','b.jsonl'),[
    meta('test',{timestamp:feb,forked_from_id:'parent'}),prompt('不会包含的旧消息'),usage(32,32),prompt('why?',feb),usage(81,49,feb)
  ].join('\n'));
  const s=await load(home);
  assert.equal(s.usage.total,91);
  assert.equal(s.prompts,3);
  assert.equal(s.returning,1);
  assert.equal(s.diagnostics.invalid,1);
  assert.equal(s.diagnostics.partial,1);
  assert.deepEqual(s.topics.find(x=>x.name==='Design').quarters,[2,0,0,0]);
});

test('active days include leap day, same-day requests do not extend a streak',()=>{
  const stats=createStats(2024,'UTC');
  for(const day of ['02-28','02-29','02-29','03-01','03-03'])stats.prompt('s','2024-'+day+'T12:00:00Z',[]);
  const s=stats.finish();
  assert.equal(s.days.length,366);
  assert.equal(s.active,4);
  assert.equal(s.streak,3);
  assert.equal(s.streakEnd,'2024-03-01');
  assert.equal(s.peakMonth,null);
  assert.equal(s.hours[12],5);
});

test('one JSON supports preparation, scan, writing and isolated offline rendering',async t=>{
  const cwd=await workspace(t);
  run(cwd,'prepare','en','2026');
  assert.throws(()=>run(cwd,'prepare','en','2026'),/EEXIST/);
  assert.throws(()=>run(cwd,'render'),/analyze.mjs/);
  assert.throws(()=>run(cwd,'analyze'),/No main sessions/);
  const secret='private prompt 0001';
  await writeFile(join(cwd,'sessions','test.jsonl'),[meta('one'),prompt(secret),usage(999,999)].join('\n'));
  const result=JSON.parse(run(cwd,'analyze'));
  assert.equal(result.usage.total,999);
  assert.throws(()=>run(cwd,'analyze'),/already analyzed/);
  const original=await readFile(join(cwd,'report.json'),'utf8');
  assert.ok(!original.includes(secret));
  assert.throws(()=>run(cwd,'render'),/letter/);
  const letter=['Hello,','</script><script>window.sideEffect=true</script>'];
  const second=await workspace(t);
  await writeFile(join(second,'report.json'),original);
  await edit(second,r=>{r.letter=letter;r.insights.models='One model carried the year.';});
  run(second,'render');
  const html=await readFile(join(second,'index.html'),'utf8');
  assert.ok(!html.includes(secret));
  assert.ok(!html.includes(letter[1]));
  assert.doesNotMatch(html,/%%[A-Za-z0-9]+%%|<script src|fetch\(|<link rel="stylesheet"|id="contents"|id="chapterName"|<footer/);
  assert.match(html,/id="pageRail"/);
  const payload=JSON.parse(html.match(/id="data">(.+?)<\/script>/s)[1]);
  assert.equal(payload.letter,letter.join('\n\n'));
  assert.deepEqual(payload.notes,{models:'One model carried the year.'});
  assert.equal(payload.usage.total,999);
  assert.throws(()=>run(second,'render'),/EEXIST/);
});

test('broken chart totals and invalid narrative keys fail before writing HTML',async t=>{
  const cwd=await workspace(t);
  run(cwd,'prepare','en','2026');
  await writeFile(join(cwd,'sessions','test.jsonl'),[meta('one'),prompt('Design'),usage(42,42)].join('\n'));
  run(cwd,'analyze');
  await edit(cwd,r=>{r.letter=['Hello'];r.statistics.months[0]++;});
  assert.throws(()=>run(cwd,'render'),/statistics.months/);
  await edit(cwd,r=>{r.statistics.months[0]--;r.insights.typo='note';});
  assert.throws(()=>run(cwd,'render'),/typo/);
  await assert.rejects(readFile(join(cwd,'index.html')),/ENOENT/);
});

test('private context follows the selected year and thread without changing statistics or the HTML',async t=>{
  const cwd=await workspace(t);
  run(cwd,'prepare','en','2026');
  const before=await readFile(join(cwd,'report.json'),'utf8');
  const start='Could we sketch a simple field notebook?';
  const follow='Leave space for sketches on the next page.';
  const mirror=text=>line('event_msg',{type:'user_message',message:text});
  await writeFile(join(cwd,'sessions','one.jsonl'),[
    meta('private-thread-id'),prompt('Old private details','2025-03-11T12:00:00Z'),
    prompt(start),mirror(start),usage(20,20),
    prompt(follow,'2026-01-05T10:00:00Z'),prompt('A new cover for the notebook',feb),
    line('response_item',{role:'assistant',content:[{text:'Private invented result'}]})
  ].join('\n'));
  await writeFile(join(cwd,'archived_sessions','skip.jsonl'),[
    meta('auto',{source:'subagent'}),prompt('Private background task')
  ].join('\n'));
  const ordinary=JSON.parse(run(cwd,'analyze'));
  assert.ok(!('writingContext' in ordinary));
  const standard=await readFile(join(cwd,'report.json'),'utf8');
  await writeFile(join(cwd,'report.json'),before);
  const {writingContext,...digest}=JSON.parse(run(cwd,'analyze','--with-context'));
  assert.deepEqual(digest,ordinary);
  assert.deepEqual(writingContext.codex[0],[{day:'2026-01-01',text:start},{day:'2026-01-05',text:follow}]);
  assert.equal(writingContext.codex.length,2);
  assert.doesNotMatch(JSON.stringify(writingContext),/private-thread-id|Private|Old private/);
  const focus=JSON.parse(run(cwd,'analyze','--context-only','--month','2','--find','COVER'));
  assert.deepEqual(focus.writingContext.codex,[[{day:'2026-02-01',text:'A new cover for the notebook'}]]);
  assert.equal(await readFile(join(cwd,'report.json'),'utf8'),standard);
  assert.doesNotMatch(standard,/notebook|sketches|private-thread-id|writingContext/);
  await edit(cwd,r=>{r.letter=['One observation.'];r.statistics.writingContext=writingContext;});
  assert.throws(()=>run(cwd,'render'),/private writing context/);
  await edit(cwd,r=>{delete r.statistics.writingContext;});
  run(cwd,'render');
  assert.doesNotMatch(await readFile(join(cwd,'index.html'),'utf8'),/notebook|sketches|private-thread-id|writingContext/);
});

test('selected exports contribute only visible user turns on the active branch and never inflate charts',async t=>{
  const cwd=await workspace(t);
  run(cwd,'prepare','en','2026');
  await writeFile(join(cwd,'sessions','a.jsonl'),[meta('a'),prompt('Draw a weekly plan'),usage(14,14)].join('\n'));
  const message=(parent,role,text,day,hidden=false)=>({
    parent,message:{author:{role},create_time:Date.parse(day)/1000,metadata:{is_visually_hidden_from_conversation:hidden},
      content:{content_type:'multimodal_text',parts:[text,{asset_pointer:'not visible'}]}}
  });
  const history=[{title:'Private title',current_node:'last',mapping:{
    first:message(null,'user','Yesterday I started keeping bees.',feb),
    old:message('first','user','Deleted alternative',feb),
    generated:message('first','assistant','Invented a success story',feb),
    hidden:message('generated','user','Hidden private context',feb,true),
    last:message('hidden','user','I switched to outdoor sketching.','2026-02-17T13:00:00Z')
  }}];
  await writeFile(join(cwd,'conversations.json'),JSON.stringify(history));
  assert.throws(()=>run(cwd,'analyze','--history','conversations.json'),/context mode/);
  const output=JSON.parse(run(cwd,'analyze','--with-context','--history','conversations.json'));
  assert.equal(output.prompts,1);
  assert.equal(output.usage.total,14);
  assert.deepEqual(output.writingContext.chatgpt,[[{day:'2026-02-01',text:'Yesterday I started keeping bees.'},
    {day:'2026-02-17',text:'I switched to outdoor sketching.'}]]);
  assert.doesNotMatch(await readFile(join(cwd,'report.json'),'utf8'),/bees|sketching|private context|alternative/);
});

test('language overrides work across classification and rendering, without leaking search terms',async t=>{
  const cwd=await workspace(t);
  run(cwd,'prepare','zh-CN','2026');
  assert.throws(()=>run(cwd,'analyze'),/Localize strings.intro/);
  const language=JSON.parse(await readFile(join(cwd,'report.json'),'utf8'));
  Object.assign(language.strings,{
    intro:'往下滚动，查看您的总结', range:'{start} 到 {end} · {zone}',
    peakMonth:'{share} · {prompts} 条消息，{active} 天',
    modelShare:'用量 {amount}，占比 {share}',page:'第 {page} 页，共 {pages} 页'
  });
  language.strings.design='界面设计';
  language.strings.testing='测试验证';
  language.strings.brand='{year} 年度回顾';
  language.strings.letterTitle='年末来信';
  language.strings.q2='第二季度';
  language.keywords.design=['交互样式'];
  language.keywords.testing=['回归检查'];
  await writeFile(join(cwd,'report.json'),JSON.stringify(language));
  await writeFile(join(cwd,'sessions','a.jsonl'),[meta('a'),prompt('针对交互样式做回归检查'),usage(600,600)].join('\n'));
  const result=JSON.parse(run(cwd,'analyze'));
  assert.deepEqual(new Set(result.topics.map(x=>x.name)),new Set(['测试验证','界面设计']));
  assert.equal(result.commonPair[2],1);
  await edit(cwd,r=>{r.letter=['写给你的一封信。'];});
  run(cwd,'render');
  const html=await readFile(join(cwd,'index.html'),'utf8');
  assert.match(html,/<html lang="zh-CN"/);
  assert.match(html,/2026 年度回顾/);
  assert.match(html,/第二季度/);
  assert.doesNotMatch(html,/%%q[1-4]%%/);
  assert.match(html,/<h2>年末来信<\/h2>/);
  assert.doesNotMatch(html,/交互样式|回归检查|%%[a-zA-Z0-9]+%%/);
});

test('original v1 reports can still be rendered, while partial new poster translations fail',async t=>{
  const cwd=await workspace(t);
  const file=join(cwd,'report.json');
  const data=JSON.parse(await readFile(new URL('../examples/synthetic-input.json',import.meta.url),'utf8'));
  for(const key of ['modelPrivacy','quarterLabel','portion','tiedModels'])delete data.strings[key];
  await writeFile(file,JSON.stringify(data));
  run(cwd,'render');
  const html=await readFile(join(cwd,'index.html'),'utf8');
  assert.ok(html.includes(newReport('en',2026).strings.modelPrivacy));
  data.strings.portion='%';
  await writeFile(file,JSON.stringify(data));
  await assert.rejects(readLanguage(file),/strings.modelPrivacy/);
});

test('incomplete localization reports the exact key, and supports reordered placeholders', async t=>{
  const cwd=await workspace(t);
  const file=join(cwd,'report.json');
  const language=newReport('en',2026);
  language.strings.page='{pages} / {page}';
  await writeFile(file,JSON.stringify(language));
  assert.equal((await readLanguage(file)).strings.page,language.strings.page);
  language.strings.page='{page}';
  await writeFile(file,JSON.stringify(language));
  await assert.rejects(readLanguage(file),/strings.page/);
});

test('session depth uses distinct user dates and conserves all messages, excluding token-only sessions',()=>{
  const stats=createStats(2026,'UTC');
  stats.tokens('autonomous',jan,'fake',{total:100});
  for (const n of [1,2,4,7]) {
    for(let d=1;d<=n;d++){
      for(let k=0;k<2;k++)stats.prompt(n,'2026-03-0'+d+'T19:20:00Z',['Writing']);
    }
  }
  const s=stats.finish();
  assert.equal(s.sessions,5);
  assert.equal(s.returning,3);
  assert.deepEqual(s.behavior.depth.map(r=>[r.sessions,r.messages]),[[1,2],[1,4],[1,8],[1,14]]);
  assert.equal(s.behavior.maxSpan,6);
  assert.equal(s.behavior.longest,7);
  assert.equal(s.behavior.maxPrompts,14);
  assert.equal(s.trends[0].active,1);
  assert.equal(s.trends[0].peakHour,null);
  assert.deepEqual(s.trends[2],{prompts:28,active:7,peakHour:19,evening:28,late:0,topics:[['Writing',28]]});
  assert.equal(s.behavior.depth.reduce((n,g)=>n+g.messages,0),s.prompts);
});

test('renderer expands numbered placeholders in the bundled template',async t=>{
  const cwd=await workspace(t);
  const root=new URL('../chatgpt-year-in-review/',import.meta.url);
  const data=newReport('en',2026);
  const assets=['report.html','art.js','report.js','story.js','letter.js','wheel.js','motion.js','sharing.js','scenes.js','style.css'];
  await mkdir(join(cwd,'assets'));
  await mkdir(join(cwd,'scripts'));
  for(const file of [...assets,'report.template.json']){
    let content=await readFile(new URL('assets/'+file,root),'utf8');
    if(file==='report.html')content=content.replace('<title>','<title>%%q2%% ');
    await writeFile(join(cwd,'assets',file),content);
  }
  for(const file of ['render.mjs','language.mjs'])
    await writeFile(join(cwd,'scripts',file),await readFile(new URL('scripts/'+file,root)));
  const stats=createStats(2026,'UTC');
  stats.prompt('s',jan,[]);
  data.statistics={...stats.finish(),locale:data.locale};
  data.letter=['One paragraph.','Another.'];
  data.insights.q2='Quarter two';
  await writeFile(join(cwd,'report.json'),JSON.stringify(data));
  execFileSync(process.execPath,['scripts/render.mjs'],{cwd,stdio:'pipe'});
  const html=await readFile(join(cwd,'index.html'),'utf8');
  assert.ok(html.includes('<title>'+data.strings.q2+' '));
  assert.ok(html.includes('Quarter two'));
  assert.ok(!html.includes('should-never-be-embedded'));
  assert.doesNotMatch(html,/%%\w+%%/);
});

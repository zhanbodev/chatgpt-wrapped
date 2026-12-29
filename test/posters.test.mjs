import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { newReport } from '../chatgpt-year-in-review/scripts/language.mjs';

const code=await readFile(new URL('../chatgpt-year-in-review/assets/sharing.js',import.meta.url),'utf8');
const L=newReport('en',2026).strings;
function poster(models,hours=Array(24).fill(0),months){
  const total=models.reduce((a,[,n])=>a+n,0);
  const D={
    year:2026,active:7,models:models.map(([name,total])=>({name,total})),
    months:months||[...Array(11).fill(0),total],hours,prompts:hours.reduce((a,b)=>a+b,0)
  };
  return runInNewContext(code+`
    ;({breakdown,available,formats,paintTerrainPoster,modelCenter,
       textFor(id){theme=id;return shareText();}})
  `,{
    $:()=>({}),D,L,U:{total},facts:[[D.active,L.days],[3,L.sessions],[D.prompts,L.messages]],
    compact:String,num:String,pad:n=>String(n).padStart(2,'0'),
    percent:(n,t)=>(100*n/t).toFixed(1)+'%',monthName:i=>'Month '+(i+1),
    tr:(key,fields)=>L[key].replace(/\{(\w+)\}/g,(_,k)=>fields[k]),
    bound:(n,min,max)=>Math.max(min,Math.min(n,max)),palette:['#fff'],
    createSurface:()=>({project:()=>({dots:[]})}),drawDots:()=>{}
  });
}
function recordingContext(){
  const labels=[];
  return {labels,save(){},restore(){},translate(){},measureText:s=>({width:s.length*5}),
    fillText(text){labels.push(text);}};
}

test('the ring and draft identify the leading model even if the combined remainder is bigger',()=>{
  const p=poster([['second',20],['fourth',12],['first',25],[L.unknown,14],['third',18],['fifth',11]]);
  const rows=p.breakdown.modelRows;
  assert.deepEqual(Array.from(rows,r=>r.total),[25,20,18,37]);
  assert.equal(rows[3].other,true);
  const ctx=recordingContext();
  p.modelCenter(ctx,200,200,400);
  assert.deepEqual(ctx.labels,['25.0%','first']);
  assert.match(p.textFor(1),/first · 25 Tokens · 25\.0%/);
  for(const id of [0,2,3])assert.doesNotMatch(p.textFor(id),/first|second|third/);
});

test('ties are explicit, unknown models and missing records cannot win',()=>{
  const p=poster([['a',12],['b',12],[L.unknown,40]]);
  assert.equal(p.breakdown.tied,true);
  assert.ok(p.breakdown.modelRows.slice(0,2).every(row=>row.tied));
  assert.ok(p.textFor(1).includes(L.tiedModels));
  assert.equal(poster([[L.unknown,40]]).available[1],false);
  assert.deepEqual([...poster([]).available],[false,false,false,false]);
});

test('the terrain has no peak callout in any size and the monthly breakdown keeps the peak',()=>{
  const p=poster([['example',95]]);
  for(const [,w,h] of p.formats){
    const ctx=recordingContext();
    p.paintTerrainPoster(ctx,w,h,false);
    assert.deepEqual(ctx.labels,['95',L.tokens,'7',L.days,'3',L.sessions,'0',L.messages]);
  }
  assert.doesNotMatch(p.textFor(0),/Month 12|100\.0%/);
  assert.match(p.textFor(3),/Month 12 · 95 Tokens · 100\.0%/);
});

test('the clock counts messages by six-hour periods and the monthly chart counts tokens by quarter',()=>{
  const hours=Array(24).fill(0);
  hours[5]=2;hours[6]=1;hours[17]=3;hours[23]=6;
  const p=poster([['example',10]],hours,[0,1,0,2,0,0,0,0,3,4,0,0]);
  assert.deepEqual(Array.from(p.breakdown.periods,r=>r.total),[2,1,3,6]);
  assert.deepEqual(Array.from(p.breakdown.quarters,r=>r.total),[1,2,3,4]);
  assert.match(p.textFor(2),/23:00–24:00 · 6 messages/);
  assert.doesNotMatch(p.textFor(2),/tokens/i);
  assert.match(p.textFor(3),/Month 10 · 4 Tokens · 40\.0%/);
});

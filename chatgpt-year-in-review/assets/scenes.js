// Shared timeline control. Keep gaps visible without sending a reader to an empty screen.
const NOTES=D.notes||{};
const totalOf=items=>items.reduce((sum,value)=>sum+value,0);
const monthsOfYear=D.months.map((_,i)=>i);
const quarterCounts=[0,0,0,0];
D.dailyPrompts.forEach((n,i)=>{quarterCounts[Math.floor((Number(dateAt(i).slice(5,7))-1)/3)]+=n;});
function note(id,key,fallback=''){
  const p=$(id);
  p.textContent=NOTES[key]||fallback;
  p.hidden=!p.textContent;
}
function clarify(element){
  if(!reduced())element.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],
    {duration:290,easing:'cubic-bezier(.2,.7,.2,1)'});
}
function timelineRail(id,values,labels,choose,disabled=[]){
  const container=$(id);
  const max=Math.max(...values,1);
  const buttons=values.map((value,i)=>{
    const b=make('button','',labels[i]);
    b.disabled=!!disabled[i];
    b.title=b.disabled?L.noData:values.length===12?monthName(i)+' · '+tokenCount(value):tr('messageCount',{count:num(value)});
    b.setAttribute('aria-label',labels[i]+' · '+b.title);
    if (b.disabled && values.length===5) b.append(make('span','gapLabel',L.noData));
    b.style.setProperty('--fill',Math.cbrt(value/max));
    b.onclick=()=>choose(i);
    container.append(b);
    return b;
  });
  return i=>buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
}
const selectOnRail=timelineRail('months',D.months,monthsOfYear.map(i=>pad(i+1)),selectMonth);
const quarterNames=[L.q1,L.q2,L.q3,L.q4];
const selectOnQuarters=timelineRail('quarters',[D.prompts,...quarterCounts],[L.allYear,...quarterNames],chooseQuarter,
  [false,...quarterCounts.map(n=>!n)]);
const firstQuarter=quarterCounts.findIndex(Boolean);
const lastQuarter=quarterCounts.findLastIndex(Boolean);
const leading=D.months.map((v,i)=>v?D.models.reduce((a,b)=>a.months[i]>=b.months[i]?a:b):null);
let mixIndex=Math.max(0,(D.peakMonth||1)-1);
const selectOnMix=timelineRail('mixMonths',D.months,monthsOfYear.map(i=>pad(i+1)),chooseMix,D.months.map(n=>!n));
const modelNames=[...new Set(leading.filter(Boolean).map(m=>m.name))];
for(const m of D.models)if(!modelNames.includes(m.name)&&modelNames.length<6)modelNames.push(m.name);
const modelColors=modelNames.map((_,i)=>palette[i%palette.length]);

function legendButton(id,label,color,run){
  const b=make('button');
  b.style.setProperty('--c',color);
  b.append(make('i','dot'),label);
  b.onclick=run;
  $(id).append(b);
  return b;
}
modelNames.forEach((name,i)=>legendButton('mixKey',name,modelColors[i],()=>{
  const row=D.models.find(m=>m.name===name);
  chooseMix(row.months.indexOf(Math.max(...row.months)));
}));
if(modelNames.length<D.models.length)legendButton('mixKey',L.rest,'#a7a7b7',showModels);
function chooseMix(index,animate=true){
  if(!leading[index])return;
  mixIndex=index;selectOnMix(index);
  const m=leading[index],share=percent(m.months[index],D.months[index]);
  $('mixTitle').textContent=tr('mixCount',{count:num(D.models.length)});
  $('mixCaption').textContent=tr('mixCaption',{name:m.name,month:monthName(index),share});
  const leaders=leading.filter(Boolean);
  const count=leaders.filter((m,i)=>i && leaders[i-1].name!==m.name).length;
  note('mixNote','timeline',tr('mixTransition',{count:num(count)}));
  [...$('mixKey').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(modelNames[i]===m.name)));
  if(animate)clarify($('mixCaption'));
  const canvas=$('flow'),ctx=chartInk(canvas);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  ctx.translate(0,0);
  // Each column is a month. Ribbon widths encode the share of that month's tokens.
  const bands=monthsOfYear.map(i=>{
    let y=0;
    const values=modelNames.map(name=>D.models.find(m=>m.name===name).months[i]/(D.months[i]||1));
    values.push(Math.max(0,1-totalOf(values)));
    return values.map(fraction=>{const start=y;y+=fraction;return [start,y];});
  });
  const step=w/12, dots=Math.max(4,Math.round(step/5.2)), dot=step/dots;
  for(let i=0;i<12;i++){
    const x=(i+.5)*step;
    ctx.fillStyle=i===index?'#78f7d4':leading[i]?'#e3e4ef':'#676973';
    ctx.font=Math.max(11,Math.min(15,w/34))+'px Menlo,monospace';
    ctx.fillText(pad(i+1),x,h-13);
    if(!D.months[i]){
      ctx.fillStyle='#393944';ctx.globalAlpha=.64;
      for(let j=0;j<dots;j++)ctx.fillRect(i*step+j*dot,h*.45+5*wave((i+j/dots)/4),dot*.52);
      continue;
    }
    for(let col=0;col<dots;col++){
      const t=col/dots-.5;
      const neighbor=leading[i+Math.sign(t)]?i+Math.sign(t):i;
      const f=.5-.5*Math.cos(t*PI);
      const center=.46+.056*wave((i+t)/6);
      const span=.49+.2*Math.cbrt(D.months[i]/Math.max(...D.months,1));
      for(let b=0;b<bands[i].length;b++){
        const [lo,hi]=bands[i][b].map((v,k)=>v+(bands[neighbor][b][k]-v)*f);
        ctx.fillStyle=modelColors[b]||'#a7a7b7';
        const start=h*(center+span*(lo-.5)),end=h*(center+span*(hi-.5));
        for(let y=start;y<end-dot*.45;y+=dot){
          ctx.globalAlpha=(i===index?1:.65)*(.75+.24*wave((y-start)/h*3+.1*i));
          ctx.fillRect(x+step*t,y,dot*(i===index?.84:.71));
        }
      }
    }
  }
}
function scrubChart(canvas,n,select){
  const pick=e=>{
    const r=canvas.getBoundingClientRect();
    const i=bound(Math.floor((e.clientX-r.left)/r.width*n),0,n-1);
    select(i);
  };
  canvas.onpointermove=e=>{if(e.pointerType==='mouse')pick(e);};
  canvas.onclick=pick;
}
scrubChart($('flow'),12,i=>{if(i!==mixIndex)chooseMix(i);});

// A dot is a conversation. The four bands group distinct days with a user message.
const groups=D.behavior?.depth||[];
const threadCount=totalOf(groups.map(g=>g.sessions));
const returningMessages=totalOf(groups.slice(1).map(g=>g.messages));
let groupIndex=-1;
const threadNames=[L.day1,L.day2,L.day3,L.day7];
groups.forEach((g,i)=>{
  const b=make('button','row');b.style.setProperty('--c',palette[i]);
  b.append(make('i','dot'),make('span','name',threadNames[i]),make('span','num',num(g.sessions)),make('span','pct',percent(g.sessions,threadCount)));
  b.disabled=!g.sessions;
  b.onclick=()=>chooseGroup(groupIndex===i?-1:i);
  $('returnGroups').append(b);
});
function chooseGroup(i,animate=true) {
  groupIndex=i;
  const g=groups[i],count=g?g.messages:returningMessages;
  const share=percent(count,D.prompts);
  $('returnTitle').textContent=g?threadNames[i]:tr('returnCount',{count:num(D.returning)});
  $('returnSummary').textContent=g?tr('threadDetail',{sessions:num(g.sessions),count:num(count),share}):
      tr('threadSummary',{sessions:num(D.returning),total:num(threadCount),share});
  $('echoText').replaceChildren(make('strong','',share),make('span','',tr('messageCount',{count:num(count)})));
  note('returnNote',g?'': 'returning',tr('longest',{days:D.behavior.longest}));
  [...$('returnGroups').children].forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)));
  if(animate)clarify($('returnSummary'));
  const canvas=$('echo'),ctx=chartInk(canvas),r=canvas.clientWidth/2;
  ctx.translate(r,r);
  let offset=.405;
  groups.forEach((g,j)=>{
    if(!g.sessions)return;
    const width=.045+.33*g.sessions/threadCount;
    // A faint curved guide makes even sparse outer bands traceable.
    ctx.fillStyle=palette[j];ctx.globalAlpha=.16;
    for(let k=0;k<480;k++){
      const a=k*PI/240,rad=r*(offset+width*.5+.029*wave(3*a/(2*PI)+.115));
      ctx.fillRect(Math.cos(a)*rad,Math.sin(a)*rad,1.3);
    }
    ctx.fillStyle=palette[j];
    const n=Math.min(6500,g.sessions);
    const size=bound(r/46,3,9)*Math.min(1.1,Math.sqrt(900/threadCount));
    for(let k=0;k<n;k++){
      const a=k*2.39996323+j*1.4;
      const t=(k+.5)/n;
      const rad=r*(offset+width*t+.029*wave(3*a/(2*PI)+t*.23));
      ctx.globalAlpha=(i===-1?(j===0?.3:1):j===i?1:.16)*(.7+.3*Math.sin(a*3+t*2));
      ctx.fillRect(Math.cos(a)*rad,Math.sin(a)*rad,size*(j===i?1.24:1));
    }
    offset+=width+.018;
  });
}
$('echo').onclick=()=>{
  const next=groups.findIndex((g,i)=>i>groupIndex&&g.sessions);
  chooseGroup(next);
};
let trendIndex=0;
const trendTopics=D.topics.filter(t=>t.count);
if(firstQuarter>=0 && firstQuarter!==lastQuarter){
  const biggest=trendTopics.slice().sort((a,b)=>b.quarters[firstQuarter]-a.quarters[firstQuarter])[0];
  trendIndex=Math.max(0,trendTopics.indexOf(biggest));
}
const defaultTrend=trendIndex;
trendTopics.forEach((topic,i)=>legendButton('changeChoices',topic.name,palette[i],()=>chooseTrend(i)));
function chooseTrend(i,animate=true) {
  trendIndex=i;
  const topic=trendTopics[i];
  if(!topic)return;
  const rate=q=>percent(topic.quarters[q],quarterCounts[q]);
  $('changeTitle').textContent=topic.name;
  $('changeText').textContent=tr('changeCompare',{first:quarterNames[firstQuarter],last:quarterNames[lastQuarter],start:rate(firstQuarter),end:rate(lastQuarter)});
  const strong=topic.quarters.reduce((j,_,q)=>topic.quarters[q]/(quarterCounts[q]||1)>topic.quarters[j]/(quarterCounts[j]||1)?q:j,0);
  note('changeNote',i===defaultTrend?'changes':'',tr('quarterShare',{quarter:quarterNames[strong],share:rate(strong),label:topic.name}));
  [...$('changeChoices').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  const canvas=$('trend'),ctx=chartInk(canvas),w=canvas.clientWidth,h=canvas.clientHeight;
  ctx.translate(0,0);
  const span=w/4;
  const normalized=topic.quarters.map((v,j)=>v/(quarterCounts[j]||1));
  const max=Math.max(.05,...normalized);
  const unit=Math.max(3,w/94);
  for(let q=0;q<4;q++){
    const x=(q+.5)*span;
    const end=h*.85;
    const height=normalized[q]/max*(end-48);
    ctx.fillStyle=quarterCounts[q]?'#f5f5fa':'#777881';
    ctx.font='500 '+bound(w*.036,14,23)+'px Helvetica,Arial';
    ctx.fillText(quarterCounts[q]?rate(q):'—',x,end-height-21);
    ctx.font=bound(w*.028,13,17)+'px Helvetica,Arial';
    ctx.fillText(quarterNames[q],x,end+23);
    for(let k=-7;k<=7;k++){
      ctx.fillStyle=quarterCounts[q]?palette[i]:'#50505e';
      for(let y=0;y<=height;y+=unit){
        ctx.globalAlpha=height ? (.32+.68*y/height)*(.78+.21*Math.sin(k*.4+y*.015)):1;
        ctx.fillRect(x+unit*k,end-y,unit*.78);
      }
    }
  }
  if(animate){clarify($('changeText'));clarify(canvas);}
}
$('trend').onclick=()=>chooseTrend((trendIndex+1)%trendTopics.length);

const $ = id => document.getElementById(id);
const D = JSON.parse($('data').textContent);
const U = D.usage;
const L = D.strings;
const english = new Intl.Locale(D.locale).language==='en';
function tr(key,params) {
  const value=L[key].replace(/\{(\w+)\}/g,(_,name)=>params[name]);
  if(!english || key==='topModel')return value;
  return value.replace(/\b1 (active days|days|messages|sessions|other models|conversations)\b/g,match=>match.slice(0,-1));
}
const num = n => n.toLocaleString(D.locale);
const dateFormat = opts=>new Intl.DateTimeFormat(D.locale,{timeZone:'UTC',...opts});
const shortDate = dateFormat({month:'short',day:'numeric'});
const longMonth = dateFormat({month:'long'});
const abbreviated = dateFormat({month:'short'});
const monthName = (i,short=false)=>(short?abbreviated:longMonth).format(Date.UTC(D.year,i,1));
const tokenCount = n=>num(n)+' '+L.tokens;
const pad = n => String(n).padStart(2,'0');
const percent = (n,t) => !t ? '—' : (n>0 && n/t<.001 ? '<0.1' : (n/t*100).toFixed(1))+'%';
function compact(n) {
  for(const [base,suffix] of [[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']]) {
    if(n>=base) return (n/base).toFixed(n>=base*100 ? 0 : 2)+suffix;
  }
  return num(n);
}
const dayName = s => s ? shortDate.format(new Date(s)) : '—';
const dateAt = i => new Date(Date.UTC(D.year,0,i+1)).toISOString().slice(0,10);
function make(tag,cls,text) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!=null) node.textContent=text;
  return node;
}
function row(label,value) {
  const node=make('div','row');
  node.append(make('span','name',label),make('span','num',value));
  return node;
}
const facts=[[D.active,L.days],[D.sessions,L.sessions],[D.prompts,L.messages]]
  .map(([n,unit])=>[n,english && n===1?unit.replace(/s$/,''):unit]);
$('total').textContent=U.total ? compact(U.total) : '—';
$('total').title=num(U.total);
for(const [n,title] of facts) {
  const f=make('span','fact');
  f.append(make('b','',num(n)),title);
  $('facts').append(f);
}
const media=matchMedia('(prefers-reduced-motion: reduce)');
const models = D.models.slice(0,6);
if (D.models.length>6) {
  models.splice(5,1,{name:tr('others',{count:num(D.models.length-5)}),total:D.models.slice(5).reduce((a,b)=>a+b.total,0),other:true});
}
const orbit=$('orbit');
const modelDetails=models.map((model,i)=>{
  const share=percent(model.total,U.total);
  const summary=i===0?tr('leadModel',{share}):tr('modelShare',{share,amount:num(model.total)});
  let detail;
  if(i===0)detail=D.notes?.models || (U.input?tr('cachedShare',{share:percent(U.cached,U.input)}):'');
  else if(model.other)detail=L.otherHint;
  else {
    const peak=Math.max(...model.months);
    detail=tr('modelPeak',{month:monthName(model.months.indexOf(peak)),amount:num(peak)});
  }
  return {share,summary,detail};
});

// Reserve the tallest localized text before hover so a row never moves
// out from under the pointer when its explanation changes.
function fitModelText(id,key){
  const el=$(id);
  const samples=modelDetails.map(entry=>make('span','',entry[key]));
  el.replaceChildren(...samples);
  el.style.minHeight=Math.max(...samples.map(s=>s.offsetHeight))+'px';
}
let selectedModel=0;
function highlightModel(index,refresh=false) {
  if(!models.length || (!refresh && index===selectedModel))return;
  if(refresh){
    fitModelText('modelSummary','summary');
    fitModelText('modelNote','detail');
  }
  selectedModel=index;
  [...$('modelList').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  const m=models[index],{share,summary,detail}=modelDetails[index];
  $('models').style.setProperty('--selected',palette[index]);
  $('leader').textContent=m.name;
  $('modelSummary').textContent=summary;
  $('modelNote').textContent=detail;
  $('modelReadout').replaceChildren(make('strong','',share),make('span','',m.name));
  rings(orbit,models,index);
}

function modelAt(e){
  const r=orbit.getBoundingClientRect();
  const x=2*(e.clientX-r.left)/r.width-1, y=2*(e.clientY-r.top)/r.height-1;
  const distance=Math.hypot(x,y);
  if(distance<.51 || distance>1)return -1;
  // The first sector starts at twelve o'clock and runs clockwise.
  const position=((Math.atan2(x,-y)/(2*PI)+1)%1)*U.total;
  let end=0;
  return models.findIndex(m=>(end+=m.total)>position);
}
function activateModel(i){
  highlightModel(i);
  if(models[i].other)showModels();
}
orbit.onpointermove=e=>{
  if(e.pointerType==='touch')return;
  const i=modelAt(e);
  orbit.style.cursor=i<0?'default':'pointer';
  if(i>=0)highlightModel(i);
};
orbit.onclick=e=>{
  const i=modelAt(e);
  if(i>=0)activateModel(i);
};
models.forEach((m,i)=>{
  const b=make('button','row');
  b.style.setProperty('--c',palette[i]);
  b.append(make('i','dot'),make('span','name',m.name),make('span','num',compact(m.total)),make('span','pct',percent(m.total,U.total)));
  b.title=tokenCount(m.total);
  b.onclick=()=>activateModel(i);
  b.onpointerenter=e=>{if(e.pointerType!=='touch')highlightModel(i);};
  b.onfocus=()=>highlightModel(i);
  $('modelList').append(b);
});

const firstWeekday=(new Date(Date.UTC(D.year,0)).getUTCDay()+6)%7;
const maxDay=Math.max(...D.days);
let selectedDate=-1;
const dayButtons=[];
function chooseDate(i,focus=false) {
  const b=dayButtons[i];
  if (!b) return;
  if(selectedDate!==-1) {
    dayButtons[selectedDate].tabIndex=-1;
    dayButtons[selectedDate].removeAttribute('aria-pressed');
  }
  selectedDate=i;
  b.setAttribute('aria-pressed','true'); b.tabIndex=0;
  const highlight=D.peakDay===dateAt(i) ? ' · '+L.peakDay : '';
  $('selectedDay').textContent=b.getAttribute('aria-label')+highlight;
  if(focus) b.focus();
}
for(let i=0;i<firstWeekday;i++) $('grid').append(make('span','blank'));
D.days.forEach((value,i)=>{
  const iso=dateAt(i);
  const b=make('button','day');
  const level=value ? Math.ceil(Math.pow(value/maxDay,.31)*5) : D.dailyPrompts[i] ? 1 : 0;
  b.style.setProperty('--c',heat[level]);
  b.tabIndex=-1;
  b.setAttribute('aria-label',dayName(iso)+' · '+tokenCount(value)+' · '+tr('messageCount',{count:num(D.dailyPrompts[i])}));
  b.onclick=b.onfocus=()=>chooseDate(i);
  b.onpointerenter=e=>{if(e.pointerType==='mouse')chooseDate(i);};
  b.onkeydown=e=>{
    const n={ArrowLeft:-1,ArrowRight:1,ArrowUp:-28,ArrowDown:28}[e.key];
    if(n){e.preventDefault();e.stopPropagation();chooseDate(bound(i+n,0,D.days.length-1),true);}
  };
  dayButtons.push(b); $('grid').append(b);
});
chooseDate(D.peakDay ? D.days.indexOf(maxDay) : D.dailyPrompts.indexOf(Math.max(...D.dailyPrompts)));
[...$('key').children].forEach((b,i)=>b.style.background=heat[i+1]);

let activeHour=D.peakHour||0, activePeriod=-1;
const clock=$('clock');
[L.night,L.morning,L.afternoon,L.evening].forEach((title,i)=>{
  const start=i*6;
  const n=D.hours.slice(start,start+6).reduce((a,b)=>a+b,0);
  const r=make('button','row');
  r.append(make('span','name',title+'  '+pad(start)+' – '+pad(start+6)),make('span','num',num(n)));
  r.onclick=()=>{
    activePeriod=i;
    [...$('periods').children].forEach((el,j)=>el.classList.toggle('periodActive',i===j));
    chooseHour(start+D.hours.slice(start,start+6).indexOf(Math.max(...D.hours.slice(start,start+6))));
    const range=pad(start)+':00 – '+pad(start+6)+':00';
    $('bestTime').textContent=range;
    $('timeSummary').textContent=tr('periodChoice',{count:num(n),share:percent(n,D.prompts)});
    note('hourNote','');
    clarify($('timeSummary'));
  };
  r.append(make('span','pct',percent(n,D.prompts)));
  $('periods').append(r);
});
function chooseHour(hour) {
  activeHour=(hour+24)%24;
  dial(clock,D.hours,activeHour,activePeriod);
  const label=pad(activeHour)+':00';
  const count=tr('messageCount',{count:num(D.hours[activeHour])});
  $('hourReadout').replaceChildren(make('strong','',label),make('span','',count));
  clock.setAttribute('aria-valuenow',activeHour);
  clock.setAttribute('aria-valuetext',label+' '+count);
}
clock.onpointermove=clock.onpointerdown=e=>{
  const r=clock.getBoundingClientRect();
  const x=e.clientX-r.x-r.width/2, y=e.clientY-r.y-r.height/2;
  const target=(Math.round(Math.atan2(x,-y)*12/PI)+24)%24;
  if(Math.hypot(x,y)>.17*r.width && target!==activeHour)chooseHour(target);
};
clock.onkeydown=e=>{
  const n={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1}[e.key];
  if(n){e.preventDefault();e.stopPropagation();chooseHour(activeHour+n);}
};

function chooseQuarter(q,animate=true) {
  selectOnQuarters(q);
  const sorted=D.topics.map(t=>({name:t.name,n:q?t.quarters[q-1]:t.count})).sort((a,b)=>b.n-a.n);
  const top=sorted[0];
  const matches=!!top?.n;
  const count=q?quarterCounts[q-1]:D.prompts;
  const series=matches?sorted:quarterCounts.map((n,j)=>({n,name:quarterNames[j]}));
  $('topicLead').textContent=matches?top.name:tr('messageCount',{count:num(count)});
  $('pair').textContent=!count ? L.noPeriod : !matches ? L.noMatch : q || !D.commonPair ?
    tr('mentions',{count:num(top.n),topic:top.name}) :
    tr('pair',{count:num(D.commonPair[2]),first:D.commonPair[0],second:D.commonPair[1]});
  note('topicNote',q?'q'+q:'topics',q && matches?tr('quarterShare',{label:top.name,share:percent(top.n,count),quarter:quarterNames[q-1]}):'');
  $('topics').querySelector('small').hidden=!matches;
  const largest=Math.max(1,...series.map(t=>t.n));
  const prior=new Map([...$('bars').children].map(el=>[el.dataset.label,el.offsetTop]));
  $('bars').replaceChildren();

  series.forEach((t,i)=>{
    const outer=make('div'),name=make('div','barName',t.name);
    outer.dataset.label=t.name;
    name.append(make('span','',num(t.n)));
    const bar=make('div','bar'), fill=make('i');
    fill.style.setProperty('--c',palette[matches?D.topics.findIndex(row=>row.name===t.name)%palette.length:i]);
    fill.style.width=(100*t.n/largest)+'%';
    bar.append(fill); outer.append(name,bar); $('bars').append(outer);
  });
  if(animate&&!reduced()){
    clarify($('topicLead'));clarify($('pair'));
    for(const el of $('bars').children){
      const dy=(prior.get(el.dataset.label)??el.offsetTop)-el.offsetTop;
      el.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],{duration:400,easing:'cubic-bezier(.15,.8,.24,1)'});
    }
    revealBars();
  }
}
function revealBars(){
  if(reduced())return;
  document.querySelectorAll('.bar i').forEach((b,i)=>b.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],
    {duration:440,delay:25*i,fill:'backwards',easing:'cubic-bezier(.16,.74,.26,1)'}));
}
const modal=$('modal'),body=$('modalBody');
function show(title) {
  $('modalTitle').textContent=title;
  body.replaceChildren();
  modal.showModal(); modal.scrollTop=0;
  play();
}
$('dismiss').onclick=()=>modal.close();
modal.onclose=play;
modal.onclick=e=>{
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.x || e.clientX>r.right || e.clientY<r.y || e.clientY>r.bottom) modal.close();
};
function showModels(){
  show(L.modelUsage);
  for(const m of D.models) body.append(row(m.name,num(m.total)));
}
function showMonths(){
  show(L.monthlyUsage);
  D.months.forEach((v,i)=>{
    const r=row(monthName(i,true),num(v));
    const meter=make('span','meter'),bar=make('i');
    bar.style.width=100*v/Math.max(1,...D.months)+'%';
    if (i+1===D.peakMonth) bar.style.background='#ffe3a3';
    r.firstChild.style.flex='none';
    meter.append(bar);r.firstChild.after(meter);body.append(r);
  });
}
$('showMonths').onclick=showMonths;
$('about').onclick=()=>{
  show(L.about);
  body.append(make('p','',tr('range',{start:D.first,end:D.last,zone:D.timeZone})));
  for (const key of ['total','input','cached','output','reasoning']) body.append(row(L[key],num(U[key])));
  const counters=Object.fromEntries(Object.entries(D.diagnostics).map(([k,n])=>[k,num(n)]));
  for(const text of [L.method,L.reading,L.sourceNotes,tr('diagnostics',counters)])body.append(make('p','',text));
  const monthly=make('button','primary',L.monthlyUsage);
  monthly.onclick=showMonths; body.append(monthly);
};

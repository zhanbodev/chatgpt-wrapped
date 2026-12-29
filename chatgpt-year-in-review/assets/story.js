// The report is one fixed stage. Each step advances a fact or a scene.
const stage=$('stage'), chapters=[...stage.querySelectorAll('section')];
const intro=document.querySelector('.intro'), monthly=document.querySelector('.monthly');
const terrain=$('terrain'), letterArt=$('letterArt');
const camera={zoom:1, yaw:0, tilt:0, selected:(D.peakMonth || 1)-1};
const peakButtons=[];
let current=0, steps=[], scene, context, time=0;
let frame, last=0, motion=!media.matches, morphing=false, transitionFrame;
const activeChapter=()=>steps[current]?.chapter ?? 0;
const reduced=()=>!motion || media.matches;

function refreshMonth(animate=false){
  const i=camera.selected, n=D.months[i];
  const dates=D.days.map((v,j)=>[v,j]).filter(([,j])=>Number(dateAt(j).slice(5,7))===i+1);
  const active=dates.filter(([v,j])=>v || D.dailyPrompts[j]).length;
  const prompts=dates.reduce((a,[,j])=>a+D.dailyPrompts[j],0);
  const top=D.models.slice().sort((a,b)=>b.months[i]-a.months[i])[0];
  selectOnRail(i);
  $('monthName').textContent=monthName(i);
  const value=make('div','monthValue',compact(n));
  value.append(make('span','',L.tokens));
  const summary=make('p','', n ? tr(D.peakMonth===i+1?'peakMonth':'month',
    {share:percent(n,U.total),active:num(active),prompts:num(prompts)}) :
    prompts?tr('missingTokens',{count:num(prompts)}):L.emptyMonth);
  $('monthDetails').replaceChildren(value,summary);
  if(n) $('monthDetails').append(make('p','monthModel',tr('topModel',{model:top.name})));
  const trend=D.trends?.[i], before=D.months[i-1];
  let observation=NOTES['month'+(i+1)];
  if(!observation && n && before){
    observation=tr('monthChange',{month:monthName(i-1),change:(n>=before?'+':'−')+percent(Math.abs(n-before),before)});
  }
  if(!observation && trend?.topics[0]){
    const [label,count]=trend.topics[0];
    observation=tr('monthLeading',{label,count:num(count)});
  }
  if(observation)$('monthDetails').append(make('p','note',observation));
  peakButtons.forEach((button,j)=>{
    button.setAttribute('aria-pressed',String(i===j));
    button.querySelector('b').textContent=i===j?compact(n):'';
  });
  if(animate && !reduced()) animateCopy($('monthDetails'),1);
}

function selectMonth(i,open=true) {
  camera.selected=(i+12)%12;
  refreshMonth(steps[current].key==='month');
  if(steps[current].key==='overview' && open) go(current+1);
  else paintTerrain();
}
for(let i=0;i<12;i++){
  const b=make('button','summit');
  b.setAttribute('aria-label',monthName(i)+' · '+tokenCount(D.months[i]));
  b.title=b.getAttribute('aria-label');
  const tag=make('span','monthTag',monthName(i,true));
  tag.append(make('b'));
  b.append(make('i'),tag);
  b.onclick=()=>selectMonth(i);
  peakButtons.push(b);
  $('peaks').append(b);

}

function layoutTerrain(){
  const w=terrain.clientWidth,h=terrain.clientHeight;
  if(!w || !h)return;
  const leftHigh=D.months.slice(0,8).some(n=>n>Math.max(...D.months)*.055);
  const textBottom=intro.offsetHeight;
  const allow=steps[current].key==='month' ? 0 : (w/h<1.16||leftHigh) ? textBottom+16 : 6;
  lastPose='';
  scene=createSurface(w,h,D,{detail:steps[current].key==='month',clearance:allow+(w<600?54:87)});
  context=canvasContext(terrain);
  paintTerrain();
}
function paintTerrain(){
  if(!scene || steps[current]?.id!=='overview')return;
  const w=terrain.clientWidth,h=terrain.clientHeight;
  const {dots,anchors}=scene.project(camera,time);
  terrain.marks=dots;
  context.clearRect(0,0,w,h); drawDots(context,dots);
  placeLabels(anchors,w,h);
}
// Mesh motion is decorative. Reposition labels only when the camera or
// selection changes, so the captions stay still while the particles move.
let lastPose='';
function placeLabels(anchors,w,h){
  const pose=[w,h,current,camera.yaw,camera.tilt,camera.zoom,camera.selected].join('/');
  if(lastPose===pose)return;
  lastPose=pose;
  const compact=w<600;
  const visible=anchors.filter(p=>p.x>=4 && p.y>=4 && p.x<=w-4 && p.y<=h-4);
  for(const [i,b] of peakButtons.entries())b.hidden=!visible.includes(anchors[i]);
  const boxes=[];
  if(!intro.hidden)boxes.push({left:0,top:0,right:intro.offsetWidth+5,bottom:intro.offsetHeight+5});
  const points=visible.map(p=>{
    const button=peakButtons[p.i],tag=button.lastElementChild;
    return {...p,button,halfW:tag.offsetWidth/2,halfH:tag.offsetHeight/2};
  });
  points.sort((a,b)=>Number(b.i===camera.selected)-Number(a.i===camera.selected)||a.y-b.y);
  const gap=compact?3:6;
  for(const {x,y,button,i,halfW,halfH} of points){
    let best,score=Infinity;
    const offset=i===camera.selected?(compact?37:58):(compact?26:36);
    // Prefer an upright leader. Stagger nearby labels and fan them out
    // horizontally when rotation projects several months onto the same spot.
    for(let ring=0;ring<=7;ring++){
      for(let k=0;k<12;k++){
        const angle=Math.PI*k/6;
        const d=offset+ring*17;
        const cx=bound(x+d*Math.sin(angle),halfW+4,w-halfW-4);
        const cy=bound(y-d*Math.cos(angle),halfH+4,h-halfH-4);
        const box={left:cx-halfW,right:cx+halfW,top:cy-halfH,bottom:cy+halfH};
        let cost=ring*17+Math.abs(cx-x)*.38+(cy>y?13:0);
        if(cost>=score)continue;
        for(const r of boxes){
          const dx=Math.min(box.right,r.right)-Math.max(box.left,r.left)+gap;
          const dy=Math.min(box.bottom,r.bottom)-Math.max(box.top,r.top)+gap;
          if(dx>0 && dy>0)cost+=1000+dx*dy;
        }
        for(const p of points){
          if(Math.abs(cx-p.x)<halfW+9 && Math.abs(cy-p.y)<halfH+9)cost+=350;
        }
        if(cost<score){best={...box,cx,cy};score=cost;}
      }
      if(score<(ring+1)*17)break;
    }
    boxes.push(best);
    const dx=best.cx-x,dy=best.cy-y;
    button.style.transform='translate3d('+x+'px,'+y+'px,0)';
    button.lastElementChild.style.transform='translate(-50%,-50%) translate('+dx+'px,'+dy+'px)';
    const line=button.firstElementChild;
    line.style.width=Math.hypot(dx,dy)+'px';
    line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
  }
}
function tick(now) {
  if(now-last>11){
    time+=Math.min(now-last,60)/1000;
    last=now;
    paintTerrain();
  }
  frame=requestAnimationFrame(tick);
}
function play() {
  cancelAnimationFrame(frame);
  if(motion && steps[current]?.id==='overview' && !morphing && !document.hidden && !modal.open && !sharing.open)frame=requestAnimationFrame(tick);
  document.body.classList.toggle('still',!motion);
}
document.addEventListener('visibilitychange',play);
media.addEventListener('change',()=>{motion=!media.matches;play();});
function zoom(factor){camera.zoom=bound(camera.zoom*factor,.65,2.45);paintTerrain();}
function resetView(){
  Object.assign(camera,{zoom:1,yaw:0,tilt:0,selected:(D.peakMonth||1)-1});
  refreshMonth(); paintTerrain();
}
terrain.ondblclick=()=>zoom(camera.zoom>1.2 ? 1/camera.zoom : 1.55);
terrain.onkeydown=e=>{
  const key=e.key;
  if(key==='+'||key==='=')zoom(1.2);
  else if(key==='-')zoom(1/1.2);
  else if(key==='0')resetView();
  else if(key==='ArrowLeft'||key==='ArrowRight')selectMonth(camera.selected+(key==='ArrowLeft'?-1:1),false);
  else return;
  e.preventDefault();e.stopPropagation();
};
const contacts=new Map();
let drag, pinch=0;
function distance(){
  const [a,b]=[...contacts.values()];
  return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
}
terrain.onpointerdown=e=>{
  if(e.button!==0)return;
  contacts.set(e.pointerId,e);terrain.setPointerCapture(e.pointerId);
  if(contacts.size===2){pinch=distance();drag=null;return;}
  drag={x:e.clientX,y:e.clientY, yaw:camera.yaw, tilt:camera.tilt, touch:e.pointerType==='touch'};
};
terrain.onpointermove=e=>{
  if(!contacts.has(e.pointerId))return;
  contacts.set(e.pointerId,e);
  if(contacts.size===2){
    const d=distance();
    if(pinch>1 && d>1)zoom(d/pinch);
    pinch=d;return;
  }
  if(!drag)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.abs(dx)+Math.abs(dy)<5)return;
  if(!drag.axis)drag.axis=drag.touch && Math.abs(dy)>Math.abs(dx)*1.2 ? 'page':'rotate';
  if(drag.axis==='rotate'){
    camera.yaw=drag.yaw+dx/terrain.clientWidth*3.9;
    camera.tilt=bound(drag.tilt+dy/terrain.clientHeight*.84,-.35,.35);
    paintTerrain();
  }
};
terrain.onpointerup=e=>{
  if(drag?.axis==='page' && Math.abs(e.clientY-drag.y)>48)go(current+Math.sign(drag.y-e.clientY));
  else if(drag && !drag.axis && steps[current].key==='month'){
    const rect=terrain.getBoundingClientRect();
    const x=e.clientX-rect.x,y=e.clientY-rect.y;
    const nearest=scene.project(camera,time).anchors.sort((a,b)=>Math.hypot(a.x-x,(a.y-y)*.42)-Math.hypot(b.x-x,(b.y-y)*.42))[0];
    selectMonth(nearest.i);
  }
  contacts.delete(e.pointerId); drag=null;
};
terrain.onpointercancel=e=>{contacts.delete(e.pointerId);drag=null;};
terrain.addEventListener('gesturechange',e=>{e.preventDefault();if(!contacts.size)zoom(e.scale/(pinch||1));pinch=e.scale;});
terrain.addEventListener('gestureend',()=>{pinch=0;});

function prepareSteps(){
  const list=[
    ['cover','cover'],['overview','overview'],['overview','month'],
    ['models','models',D.models.length>0],
    ['timeline','timeline',D.months.filter(Boolean).length>1],
    ['calendar','activity'],['calendar','streak',D.streak>1],
    ['threads','returning',!!threadCount],['hours','hour',D.prompts>0],['hours','period',D.prompts>0],
    ['topics','topics',D.prompts>0],
    ['change','changes',firstQuarter!==lastQuarter && !!D.topics.length],
    ['letter','read']
  ];
  steps=list.filter(([,key,include])=>include!==false).map(([id,key])=>({id,key,chapter:chapters.indexOf($(id))}));
  $('progress').max=steps.length;
  $('pageTicks').replaceChildren(...steps.map(()=>make('i')));
}
function showFacts(){
  const {id,key}=steps[current];
  intro.hidden=key!=='overview';monthly.hidden=key!=='month';
  $('overview').classList.toggle('detail',key==='month');
  if(id==='cover')drawCover();
  else if(id==='overview'){
    refreshMonth();
    layoutTerrain();
  }else if(id==='models'){
    highlightModel(selectedModel,true);
  }else if(id==='timeline'){
    chooseMix(mixIndex,false);
  }else if(id==='calendar'){
    const streak=key==='streak';
    $('active').textContent=tr(streak?'streak':'activity',{days:num(streak?D.streak:D.active)});
    const summary=streak ? tr('streakDates',{start:dayName(D.streakStart),end:dayName(D.streakEnd)}) :
      tr('firstDate',{date:dayName(D.first)})+(D.peakDay ? ' '+tr('peakDate',{date:dayName(D.peakDay),amount:compact(maxDay)}) : '');
    $('streak').textContent=summary;
    note('dayNote',key,streak?tr('returns',{count:num(D.returning)}):tr('followups',{sessions:num(D.sessions),count:num(D.dialogue)}));
    dayButtons.forEach((b,i)=>b.classList.toggle('dim',streak && (dateAt(i)<D.streakStart || dateAt(i)>D.streakEnd)));
    chooseDate(streak ? dayButtons.findIndex((_,i)=>dateAt(i)===D.streakEnd) : maxDay?D.days.indexOf(maxDay):D.dailyPrompts.indexOf(Math.max(...D.dailyPrompts)));
  }else if(id==='threads'){
    chooseGroup(groupIndex,false);
  }else if(id==='hours'){
    const byPeriod=key==='period';
    const counts=[0,6,12,18].map(i=>totalOf(D.hours.slice(i,i+6)));
    const slot=counts.indexOf(Math.max(...counts));
    activePeriod=byPeriod?slot:-1;
    const start=byPeriod?slot*6:D.peakHour;
    $('bestTime').textContent=pad(start)+':00 – '+pad(start+(byPeriod?6:1))+':00';
    const messages=byPeriod?counts[slot]:D.hours[start];
    $('timeSummary').textContent=tr(byPeriod?'period':'hour',{count:num(messages),share:percent(messages,D.prompts)});
    note('hourNote',key);
    [...$('periods').children].forEach((r,i)=>r.classList.toggle('periodActive',byPeriod && i===slot));
    chooseHour(byPeriod ? start+D.hours.slice(start,start+6).indexOf(Math.max(...D.hours.slice(start,start+6))) : start);
  }else if(id==='change'){
    chooseTrend(trendIndex,false);
  }else if(id==='letter'){
    drawLetter();
  }
}
function snapshot(j){
  const root=stage.getBoundingClientRect();
  const section=chapters[j],canvas=section.querySelector('canvas');
  if(canvas){
    const rect=canvas.getBoundingClientRect(),x=rect.x-root.x,y=rect.y-root.y;
    return (canvas.marks||[]).map(d=>({x:d.x+x,y:d.y+y,s:d.s,c:d.c,a:d.a}));
  }
  const points=[];
  const calendar=section.id==='calendar';
  for(const el of calendar?dayButtons:document.querySelectorAll('.bar i')){
    const rect=el.getBoundingClientRect();
    const style=getComputedStyle(el),c=style.backgroundColor,a=Number(style.opacity);
    const size=calendar?rect.width/3:5;
    if(!size)continue;
    for(let y=0;y<rect.height-.5;y+=size){
      for(let x=0;x<rect.width-.5;x+=calendar?size:8){
        points.push({x:rect.x-root.x+x,y:rect.y-root.y+y,s:size*.88,c,a});
      }
    }
  }
  return points;
}
function animateCopy(node,dir){
  if(reduced()||!node)return;
  [...node.children].forEach((el,i)=>{
    for(const a of el.getAnimations())if(!('transitionProperty' in a))a.cancel();
    el.animate([{opacity:0,transform:'translate3d(0,'+dir*36+'px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],
      {duration:330,delay:32+i*28,fill:'backwards',easing:'cubic-bezier(.16,.76,.16,1)'});
  });
}
function copyFor(index){
  if(steps[index].key==='overview')return intro;
  if(steps[index].key==='month')return monthly;
  if(steps[index]?.id==='letter')return null;
  return chapters[steps[index].chapter].querySelector('.copy');
}
function fadeOut(node,dir){
  if(!node||reduced())return;
  // Only the text leaves. The chart's own geometry travels in the particle layer.
  const box=node.getBoundingClientRect();
  const ghost=make('div');
  for(const el of node.querySelectorAll(':scope > h2,:scope > h1,:scope > p:not([hidden]),:scope > .facts')){
    const r=el.getBoundingClientRect(),style=getComputedStyle(el);
    const clone=el.cloneNode(true);
    clone.removeAttribute('id');
    for(const child of clone.querySelectorAll('[id]'))child.removeAttribute('id');
    Object.assign(clone.style,{position:'absolute',top:r.y-box.y+'px',left:r.x-box.x+'px',margin:0,width:r.width+'px',
      fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontSize:style.fontSize,letterSpacing:style.letterSpacing,lineHeight:style.lineHeight,color:style.color});
    ghost.append(clone);
  }
  if(!ghost.children.length)return;
  ghost.inert=true;ghost.setAttribute('aria-hidden','true');
  Object.assign(ghost.style,{position:'fixed',left:box.x+'px',top:box.y+'px',zIndex:1,pointerEvents:'none'});
  document.body.append(ghost);
  ghost.animate([{opacity:.92},{opacity:0,transform:'translate3d(0,'+-dir*34+'px,0)'}],
    {duration:165,easing:'ease-in',fill:'both'}).finished.then(()=>ghost.remove());
}
function go(i,instant=false){
  if(i<0||i>=steps.length||(!instant && i===current))return;
  const old=activeChapter(),{chapter,id}=steps[i],dir=Math.sign(i-current)||1;
  const shouldMorph=!instant&&!reduced()&&(old!==chapter||id==='overview');
  const from=shouldMorph?snapshot(old):[];
  finishMorph();
  if(!instant)fadeOut(copyFor(current),dir);
  current=i;
  chapters.forEach((s,j)=>{s.hidden=j!==chapter;});
  if(id==='overview'&&!instant){
    camera.yaw=steps[i].key==='month'?-.11:0;camera.zoom=1;camera.tilt=0;
  }
  if(old!==chapter && id==='letter'){
    reader.scrollTop=0;
    readerWheel=readerIntent();
    if(!instant && !reduced())reader.animate([{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'});
  }
  showFacts();
  if(shouldMorph)morph(from,snapshot(chapter),dir);
  if(!instant&&!reduced()){
    animateCopy(copyFor(i),dir);
    if(old===chapter && id==='calendar')$('grid').animate([{transform:'scale(.96)'},{transform:'scale(1)'}],{duration:430});
    if(old===chapter && id==='hours')clock.animate([{transform:'rotate('+dir*-24+'deg) scale(.88)'},{transform:'none'}],{duration:540,easing:'cubic-bezier(.16,.7,.16,1)'});
    if(old!==chapter && id==='topics')revealBars();
  }
  $('pageRail').hidden=id==='cover';
  const progress=$('progress');
  progress.value=i+1;
  [...$('pageTicks').children].forEach((tick,j)=>{
    tick.className=j===i?'current':j<i?'passed':'';
  });
  progress.setAttribute('aria-valuetext',tr('page',{page:i+1,pages:steps.length}));
  play();
}
$('openingLine').onclick=()=>go(1);
$('progress').oninput=e=>go(e.target.valueAsNumber-1,true);
window.addEventListener('keydown',e=>{
  if(modal.open||sharing.open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select,input'))return;
  if(e.key===' ' && e.target.closest('button,a'))return;
  if(!letterSection.hidden && ['ArrowUp','ArrowDown','Home','End','PageUp','PageDown',' '].includes(e.key)){
    e.preventDefault();
    const page=reader.clientHeight*.85;
    const amount={ArrowUp:-60,ArrowDown:60,Home:-reader.scrollHeight,End:reader.scrollHeight,
      PageUp:-page,PageDown:page,' ':e.shiftKey?-page:page}[e.key];
    if(amount<0 && e.key!=='Home' && reader.scrollTop<=0){
      if(!e.repeat)go(current-1);
    }else reader.scrollBy({top:amount,behavior:reduced()?'instant':'smooth'});
    return;
  }
  const d={ArrowRight:1,ArrowDown:1,PageDown:1,' ':1,ArrowLeft:-1,ArrowUp:-1,PageUp:-1,Home:-current,End:steps.length-current-1}[e.key];
  if(d!==undefined){e.preventDefault();if(!e.repeat)go(current+d);}
});
let wheelStep=wheelIntent(),readerWheel=readerIntent();
window.addEventListener('wheel',e=>{
  if(modal.open||sharing.open)return;
  if(e.ctrlKey||e.metaKey||e.altKey){
    if(e.target.closest('#mountain')){e.preventDefault();zoom(Math.exp(-e.deltaY*.012));}return;
  }
  if(Math.abs(e.deltaY)<Math.abs(e.deltaX))return;
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
  if(!letterSection.hidden){
    const action=readerWheel(delta,e.timeStamp,reader.scrollTop);
    if(action==='read'){
      if(!reader.contains(e.target)){
        e.preventDefault();
        reader.scrollTop+=delta;
      }
      return;
    }
    e.preventDefault();
    if(action==='back'){
      wheelStep=wheelIntent();
      wheelStep(-40,e.timeStamp);
      go(current-1);
    }
    return;
  }
  e.preventDefault();
  if(contacts.size)return;
  const dir=wheelStep(delta,e.timeStamp);
  if(dir){
    go(current+dir);
    if(!letterSection.hidden)readerWheel=readerIntent(e.timeStamp,delta);
  }
},{passive:false});
let touch,touchAtTop;
stage.addEventListener('touchstart',e=>{
  touchAtTop=reader.scrollTop<=0;
  touch=e.touches.length===1 && e.target!==terrain && !e.target.closest('button,select') ? e.touches[0]:null;
},{passive:true});
stage.addEventListener('touchend',e=>{
  if(!touch)return;
  const t=e.changedTouches[0],dx=touch.clientX-t.clientX,dy=touch.clientY-t.clientY;
  if(!letterSection.hidden){
    touch=null;
    if(touchAtTop && dy < -55 && -dy>Math.abs(dx) && reader.scrollTop<=0){
      if(e.cancelable)e.preventDefault();
      go(current-1);
    }
    return;
  }
  const delta=Math.abs(dy)>Math.abs(dx)?dy:dx;
  if(Math.abs(delta)>44){if(e.cancelable)e.preventDefault();go(current+Math.sign(delta));}
  touch=null;
},{passive:false});
let resize;
function layout(){go(current,true);}
window.addEventListener('resize',()=>{cancelAnimationFrame(resize);resize=requestAnimationFrame(layout);});
prepareSteps();
chooseQuarter(0,false);
const startPage=steps.findIndex(step=>step.id===location.hash.slice(1));
go(Math.max(0,startPage),true);

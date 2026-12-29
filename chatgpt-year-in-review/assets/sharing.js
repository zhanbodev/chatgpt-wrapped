// Each PNG stands on its own. Only the model design includes model names.
// Never use the private URL, prompts, project paths or letter as share copy.
const sharing=$('sharing');
const formats=[['16:9',1920,1080],['1:1',1440,1440],['4:5',1440,1800],['9:16',1080,1920]];
const styles=[L.aurora,L.modelRing,L.hourDial,L.monthWave];
let theme=0,format=0,posterFile,revision=0;
const posterCanvas=$('poster');
const displayFont='"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif';
const paper='#030304',white='#f9f9fb',muted='#b7bac4';

// Create the ring and the legend from the same rows, independently of which
// model the reader last hovered over. A combined remainder cannot win.
function posterBreakdown(data,labels){
  const ranked=data.models.filter(m=>m.total>0 && m.name!==labels.unknown).sort((a,b)=>b.total-a.total);
  const modelRows=ranked.slice(0,3).map(({name,total})=>({name,total}));
  for(const row of modelRows)row.tied=ranked.length>1 && ranked[1].total===ranked[0].total && row.total===ranked[0].total;
  const unknown=data.models.find(m=>m.name===labels.unknown)?.total||0;
  const rest=ranked.slice(3).reduce((n,m)=>n+m.total,0);
  if(rest||unknown){
    const name=[rest && labels.rest,unknown && labels.unknown].filter(Boolean).join(' + ');
    modelRows.push({name,total:rest+unknown,other:true});
  }
  const groups=(values,size,names)=>names.map((name,i)=>({
    name,total:values.slice(i*size,(i+1)*size).reduce((a,b)=>a+b,0)
  }));
  const times=[labels.night,labels.morning,labels.afternoon,labels.evening].map((period,i)=>
    period+'  '+String(6*i).padStart(2,'0')+'–'+String(6*i+6).padStart(2,'0'));
  const maximum=values=>{
    const peak=Math.max(...values);
    return peak?values.indexOf(peak):-1;
  };
  return {
    modelRows, periods:groups(data.hours,6,times),
    quarters:groups(data.months,3,[labels.q1,labels.q2,labels.q3,labels.q4]),
    peakHour:maximum(data.hours),peakMonth:maximum(data.months),
    tied:!!modelRows[0]?.tied
  };
}
const breakdown=posterBreakdown(D,L);
const available=[U.total>0,breakdown.modelRows.some(m=>!m.other),D.prompts>0,U.total>0];

function posterText(ctx,text,x,y,size,maxWidth,options={}){
  const {weight=500,color=white,align='left',tracking=0}=options;
  ctx.fillStyle=color;
  ctx.textAlign=align;
  ctx.textBaseline='middle';
  ctx.font=weight+' '+size+'px '+displayFont;
  ctx.letterSpacing=tracking*size+'px';
  const width=ctx.measureText(text).width;
  if(width>maxWidth)ctx.font=weight+' '+(size*maxWidth/width)+'px '+displayFont;
  ctx.fillText(text,x,y,maxWidth);
  const measured=Math.min(ctx.measureText(text).width,maxWidth);
  ctx.letterSpacing='0px';
  return measured;
}

function drawBrand(ctx,w,h){
  const unit=Math.min(w,h),wide=w>h;
  const mark=$('mark'),box=mark.viewBox.baseVal,s=unit*(wide?.054:.05);
  const x=w*.055,y=h*(wide?.092:.068);
  ctx.save();
  ctx.fillStyle=white;ctx.translate(x,y-s/2);
  ctx.scale(s/box.width,s/box.height);
  ctx.translate(-box.x,-box.y);
  ctx.fill(new Path2D(mark.querySelector('path').getAttribute('d')));
  ctx.restore();
  const label=x+s*1.27;
  const brandWidth=posterText(ctx,'ChatGPT',label,y,s*.8,w*.28,{weight:600,tracking:-.04});
  const next=label+brandWidth+s*.52;
  posterText(ctx,tr('brand',{year:D.year}),next,y,s*.6,w*(wide?.51:.95)-next,{color:'#e0e0e4'});
}

function posterTotal(ctx,w,y,maxWidth,font,value,unit){
  const x=w*.055;
  const textWidth=posterText(ctx,value,x-font*.033,y,font,maxWidth*.72,{tracking:-.04});
  const end=x+textWidth+font*.105;
  posterText(ctx,unit,end,y+font*.166,font*.316,x+maxWidth-end,{weight:400,tracking:-.022});
}

function paintTerrainPoster(ctx,w,h,thumb){
  const wide=w>h;
  const early=D.months.slice(0,8).some(n=>n>Math.max(...D.months)*.09);
  const height=wide||thumb?h:h*.77;
  const top=thumb?.08:wide?(early?.61:.145):.36;
  const terrain=createSurface(w,height,D,{poster:true,clearance:height*top}).project({},0);
  // Fade only behind the typography. Leave the entire crest unlabelled.
  if(!thumb){
    for(const point of terrain.dots){
      const t=(h-height+point.y)/h;
      const below=bound((t-(wide?.52:.40))/(wide?.16:.10));
      const beside=wide?bound((point.x/w-.417)/.15):0;
      point.a*=Math.max(below,beside);
    }
  }
  ctx.save();ctx.translate(0,h-height);
  drawDots(ctx,terrain.dots);
  ctx.restore();
  if(thumb)return;
  const unit=Math.min(w,h);
  posterTotal(ctx,w,wide?h*.322:h*.236,w*(wide?.48:.9),w*(wide?.111:.172),U.total?compact(U.total):'—',L.tokens);
  const block=w*(wide?.15:.303);
  const statY=wide?h*.476:h*.355;
  facts.forEach(([n,label],i)=>{
    const x=w*.055+i*block;
    posterText(ctx,num(n),x,statY,unit*.045,block*.9);
    posterText(ctx,label,x,statY+unit*.046,unit*.029,block*.88,{color:muted,weight:400});
  });
}

function modelCenter(ctx,x,y,size){
  const leader=breakdown.modelRows[0];
  const caption=breakdown.tied?L.tiedModels:leader.name;
  const highlight=percent(leader.total,U.total);
  const width=size*.445;
  const nameSize=size*.05;
  ctx.font='500 '+nameSize+'px '+displayFont;
  const count=bound(Math.ceil(ctx.measureText(caption).width/width),1,3);
  const step=Math.ceil(caption.length/count);
  const lines=Array.from({length:count},(_,i)=>caption.slice(i*step,(i+1)*step));
  const center=y-size*(.043+.018*(count-1));
  posterText(ctx,highlight,x,center,size*.115,width,{weight:600,color:palette[0],align:'center',tracking:-.045});
  lines.forEach((line,i)=>posterText(ctx,line,x,center+size*(.112+i*.052),nameSize,width,{align:'center'}));
}

function clockCenter(ctx,x,y,size){
  const hour=breakdown.peakHour,count=D.hours[hour];
  const mid={align:'center'};
  posterText(ctx,L.peakTime,x,y-size*.084,size*.032,size*.31,{...mid,color:muted});
  posterText(ctx,pad(hour)+':00',x,y,size*.094,size*.34,{...mid,weight:600,tracking:-.044});
  posterText(ctx,tr('messageCount',{count:num(count)})+' · '+percent(count,D.prompts),
    x,y+size*.083,size*.031,size*.335,{...mid,color:palette[0]});
}

function monthColumns(ctx,x,y,width,height,thumb){
  const max=Math.max(...D.months,1),step=width/12,cols=thumb?3:8;
  const pitch=step/(cols+1.7),bottom=y+height*.38;
  const rowCount=Math.floor(height*.72/pitch);
  const peak=breakdown.peakMonth;
  for(let i=0;i<12;i++){
    const rows=D.months[i]?Math.max(1,Math.round(rowCount*D.months[i]/max)):0;
    const center=x-width/2+(i+.5)*step;
    const color=palette[Math.floor(i/3)];
    for(let j=0;j<rows;j++){
      ctx.fillStyle=color;
      ctx.globalAlpha=(i===peak?1:.86)*(.55+.45*(j+1)/rows);
      for(let k=0;k<cols;k++)ctx.fillRect(center+(k-cols/2)*pitch,bottom-(j+1)*pitch,pitch*.76,pitch*.76);
    }
    ctx.globalAlpha=1;
    if(!thumb){
      const opts={align:'center',color:i===peak?white:muted};
      posterText(ctx,pad(i+1),center,bottom+step*.54,step*.38,step*.95,opts);
      if(i===peak){
        const label=compact(D.months[i]);
        const tx=bound(center,x-width/2+step*.75,x+width/2-step*.75);
        posterText(ctx,label,tx,bottom-rows*pitch-step*.43,step*.43,step*1.75,{align:'center',color:white,weight:600});
      }
    }
  }
}

function posterTable(ctx,w,h,rows,headers,total,emphasis){
  const wide=w>h,tall=h>w*1.5;
  const left=w*.055,right=w*(wide?.49:.945),width=right-left;
  const y=h*(wide?.47:tall?.694:.68);
  const spacing=h*(wide?.098:tall?.061:.063);
  const size=Math.min(width*.049,spacing*.56);
  const columns=[left,left+width*.74,right];
  const limits=[width*.466,width*.232,width*.214];
  headers.forEach((label,i)=>posterText(ctx,label,columns[i],y,size*.79,limits[i],{color:muted,align:i?'right':'left'}));
  rows.forEach((row,i)=>{
    const cy=y+spacing*(i+1);
    const active=emphasis.includes(i);
    const color=active?white:'#d7d9df';
    ctx.fillStyle='#29292e';
    ctx.fillRect(left,cy-spacing*.51,width,Math.max(1.5,size*.036));
    ctx.fillStyle=palette[i];ctx.fillRect(left,cy-size*.16,size*.32,size*.32);
    posterText(ctx,row.name,left+size*.68,cy,size,limits[0]-size*.65,{weight:active?600:400,color});
    posterText(ctx,row.value,columns[1],cy,size*.94,limits[1],{align:'right',color});
    posterText(ctx,percent(row.total,total),right,cy,size,limits[2],
      {align:'right',weight:active?600:400,color:active?palette[i]:color});
  });
}

function paintBreakdown(ctx,w,h,id,thumb){
  const wide=w>h&&!thumb,clock=id===2,model=id===1,tall=h>w*1.5;
  const x=thumb?w/2:wide?w*.747:w*.5;
  const y=thumb?h/2:wide?h*.51:h*(tall?.437:.431);
  const size=Math.round(thumb?h*.97:wide?h*.807:Math.min(h*(tall?.451:.432),w*.81));
  if(model||clock){
    const chart=make('canvas');
    if(model)rings(chart,breakdown.modelRows,0,size,1);
    else dial(chart,D.hours,breakdown.peakHour,-1,size,1,!thumb,palette);
    ctx.drawImage(chart,x-size/2,y-size/2);
    if(!thumb)(model?modelCenter:clockCenter)(ctx,x,y,size);
  }else{
    monthColumns(ctx,x,y+(thumb?0:size*.045),w*(wide?.396:.87),size*(thumb?1:.87),thumb);
  }
  if(thumb)return;
  const total=clock?D.prompts:U.total;
  const headline=clock?num(total):compact(total);
  posterTotal(ctx,w,h*(wide?.292:tall?.153:.158),w*(wide?.45:.89),
    w*(wide?.095:tall?.135:.107),headline,clock?L.messages:L.tokens);
  const source=model?breakdown.modelRows:clock?breakdown.periods:breakdown.quarters;
  const rows=source.map(row=>({...row,value:clock?num(row.total):compact(row.total)}));
  const headers=[model?L.models:clock?L.hours:L.quarterLabel,clock?L.messages:L.tokens,L.portion];
  const best=model?rows[0].total:Math.max(...rows.map(r=>r.total));
  const active=rows.flatMap((row,i)=>!row.other && row.total===best?[i]:[]);
  posterTable(ctx,w,h,rows,headers,total,active);
}

function drawPoster(canvas,id,w,h,thumb=false){
  canvas.getContext('2d',{willReadFrequently:true});
  const ctx=canvasContext(canvas,w,h,1);
  ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
  if(id===0 && available[id])paintTerrainPoster(ctx,w,h,thumb);
  else if(available[id])paintBreakdown(ctx,w,h,id,thumb);
  if(!thumb)drawBrand(ctx,w,h);
}

function shareStatus(text,link,label){
  $('shareStatus').textContent=text;
  const a=$('continueShare');
  a.hidden=!link;
  if(link){a.href=link;a.textContent=label;}else a.removeAttribute('href');
}
function updatePoster(){
  const [ratio,w,h]=formats[format];
  posterCanvas.setAttribute('aria-label',L.preview+' · '+styles[theme]+' · '+ratio);
  [...$('styles').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===theme)));
  [...$('formats').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===format)));
  $('dimensions').textContent=w+' × '+h+' · PNG';
  drawPoster(posterCanvas,theme,w,h);
  const name='chatgpt-'+D.year+'-'+(theme+1)+'-'+ratio.replace(':','x')+'.png';
  const generation=++revision;
  const exports=sharing.querySelectorAll('.social button,.exportActions button');
  for(const b of exports)b.disabled=true;
  const encode=async()=>{
    // Encoding the file separately keeps the preview responsive on browsers
    // that deprioritize HTMLCanvasElement.toBlob while the user is scrolling.
    if(typeof OffscreenCanvas==='function'&&OffscreenCanvas.prototype.convertToBlob){
      try{
        const target=new OffscreenCanvas(w,h);
        target.getContext('2d').drawImage(posterCanvas,0,0);
        return await target.convertToBlob({type:'image/png'});
      }catch{ /* Use the HTML canvas encoder below. */ }
    }
    return new Promise(resolve=>posterCanvas.toBlob(resolve,'image/png'));
  };
  encode().then(blob=>{
    if(generation!==revision)return;
    if(!blob){shareStatus(L.copyFallback);return;}
    posterFile=new File([blob],name,{type:'image/png'});
    for(const b of exports)b.disabled=false;
  });
  shareStatus(theme===1?L.modelPrivacy:L.sharePrivacy);
}
function setupStyles(){
  styles.forEach((name,i)=>{
    const button=make('button'),swatch=make('canvas');
    drawPoster(swatch,i,200,150,true);
    button.disabled=!available[i];
    if (button.disabled)button.title=L.noData;
    button.append(swatch,make('span','',name));button.onclick=()=>{if(theme!==i){theme=i;updatePoster();}};
    $('styles').append(button);
  });
  formats.forEach(([ratio],i)=>{
    const button=make('button','',ratio);
    button.onclick=()=>{if(format!==i){format=i;updatePoster();}};
    $('formats').append(button);
  });
}
function savePoster(){
  const link=make('a');
  link.download=posterFile.name;link.href=URL.createObjectURL(posterFile);
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
async function copyPoster(){
  if(!navigator.clipboard?.write||!window.ClipboardItem)return false;
  try{
    await navigator.clipboard.write([new ClipboardItem({'image/png':posterFile})]);
    return true;
  }catch{return false;}
}
async function nativeShare(){
  const data={files:[posterFile]};
  if(!navigator.share || !navigator.canShare?.(data))return false;
  try{await navigator.share(data);return true;}
  catch(e){return e.name==='AbortError';}
}
const presetByChapter={models:1,timeline:1,hours:2,change:3,calendar:3};
function shareText(){
  const header='ChatGPT · '+tr('brand',{year:D.year});
  const tokens=n=>compact(n)+' '+L.tokens;
  const {peakHour,peakMonth,modelRows,tied}=breakdown;
  if(theme===1){
    const lead=modelRows[0];
    const title=tied?L.tiedModels:tr('topModel',{model:lead.name});
    return header+' · '+tokens(U.total)+'\n'+title+' · '+tokens(lead.total)+' · '+percent(lead.total,U.total);
  }
  if(theme===2){
    const peak=L.peakTime+' · '+pad(peakHour)+':00–'+pad(peakHour+1)+':00 · '+tr('messageCount',{count:num(D.hours[peakHour])});
    return header+' · '+tr('messageCount',{count:num(D.prompts)})+'\n'+peak;
  }
  if(theme===3&&peakMonth>=0)return header+' · '+tokens(U.total)+'\n'+monthName(peakMonth)+' · '+tokens(D.months[peakMonth])+' · '+percent(D.months[peakMonth],U.total);
  return tr('socialText',{year:D.year,total:compact(U.total),days:num(D.active)});
}
function setupSharing(){
  setupStyles();
  $('share').disabled=!available.some(Boolean);
  $('share').onclick=()=>{
    const chapter=document.querySelector('main section:not([hidden])');
    const preferred=chapter.classList.contains('detail')?3:presetByChapter[chapter.id]||0;
    theme=available[preferred]?preferred:available.findIndex(Boolean);
    sharing.showModal();sharing.scrollTop=0;play();updatePoster();
  };
  function zoom(enabled){
    sharing.classList.toggle('enlarged',enabled);
    posterCanvas.setAttribute('aria-expanded',String(enabled));
    sharing.scrollTop=0;
  }
  posterCanvas.onclick=()=>zoom(!sharing.classList.contains('enlarged'));
  posterCanvas.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();posterCanvas.click();}
  };
  sharing.oncancel=e=>{
    if(sharing.classList.contains('enlarged')){e.preventDefault();zoom(false);}
  };
  $('closeShare').onclick=()=>sharing.classList.contains('enlarged')?zoom(false):sharing.close();
  sharing.onclose=()=>{revision++;zoom(false);play();};
  sharing.onclick=e=>{if(e.target===sharing)sharing.close();};
  $('save').onclick=()=>{savePoster();shareStatus(L.saved);};
  $('copyPoster').onclick=async()=>{
    const selected=revision;
    const copied=await copyPoster();
    if(selected===revision)shareStatus(copied?L.copied:L.copyFallback);
  };
  $('sendX').onclick=async()=>{
    const selected=revision;
    const text=shareText();
    const copied=await copyPoster();
    if(selected!==revision)return;
    if(!copied)savePoster();
    shareStatus(copied?L.pasteX:L.attachX,'https://twitter.com/intent/tweet?text='+encodeURIComponent(text),L.openX);
  };
  $('sendInstagram').onclick=async()=>{
    const selected=revision;
    shareStatus(L.chooseInstagram);
    if(await nativeShare() || selected!==revision)return;
    savePoster();
    shareStatus(L.uploadInstagram,'https://www.instagram.com/',L.openInstagram);
  };
  $('sendOther').onclick=async()=>{
    const selected=revision;
    if(await nativeShare() || selected!==revision)return;
    const copied=await copyPoster();
    if(selected!==revision)return;
    if(copied)shareStatus(L.copied);
    else {savePoster();shareStatus(L.saved);}
  };
}

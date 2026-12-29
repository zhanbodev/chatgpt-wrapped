// Public artwork uses selected totals and the relative shape of monthly usage.
// No private URL, conversations, dates, letter, or model identifiers leave this page.
const sharing=$('sharing');
const formats=[['16:9',1920,1080],['1:1',1440,1440],['4:5',1440,1800],['9:16',1080,1920]];
const styles=[L.aurora,L.modelRing,L.hourDial,L.monthWave];
let theme=0,format=0,posterFile,revision=0;
const posterCanvas=$('poster');
const displayFont='"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif';
const paper='#030304';

function paintMotif(ctx,w,h,id,thumb){
  const wide=w>h&&!thumb,unit=Math.min(w,h);
  const peak=Math.max(1,...D.months);
  const weights=D.months.map(n=>Math.cbrt(n/peak));
  if(id===0){
    const early=weights.slice(0,8).some(n=>n>.42);
    const height=wide||thumb?h:Math.min(h*.78,w*1.05);
    const clearance=thumb?.08:wide?(early?.56:.15):.35;
    const field=createSurface(w,height,D,{poster:true,clearance:height*clearance});
    ctx.save();ctx.translate(0,h-height);
    drawDots(ctx,field.project({},0).dots);ctx.restore();
    if(wide&&!thumb){
      ctx.save();
      ctx.translate(w*.235,h*.52);
      ctx.scale(w*.35,h*.235);
      const shade=ctx.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,paper);shade.addColorStop(.67,paper+'ed');shade.addColorStop(1,paper+'00');
      ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    return;
  }
  const x=wide?w*.739:w*.5, y=thumb?h*.5:wide?h*.5:h*.69;
  if(id===1||id===2){
    const size=Math.round(thumb?h*.96:wide?h*.804:Math.min(h*.543,w*.868));
    const graph=make('canvas');
    const model=id===1;
    if(model)rings(graph,models,0,size,1);
    else dial(graph,D.hours,D.peakHour??-1,-1,size,1,!thumb);
    ctx.drawImage(graph,x-size/2,y-size/2);
    if(thumb)return;
    const center=model?percent(models[0]?.total||0,U.total):D.peakHour==null?'—':pad(D.peakHour)+':00';
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=model?palette[0]:'#ffffff';
    ctx.font='600 '+size*(model?.104:.086)+'px '+displayFont;
    ctx.fillText(center,x,y-size*.022,size*(model?.445:.34));
    ctx.fillStyle='#bfc2cd';ctx.font=size*.031+'px '+displayFont;
    ctx.fillText(model?L.topShare:L.peakTime,x,y+size*.068,size*(model?.405:.326));
    ctx.restore();
    return;
  }
  // Twelve particle columns use the terrain's monthly data and color ramp.
  const span=thumb?w*.94:w*(wide?.417:.86);
  const step=span/12,cols=thumb?3:9;
  const pitch=step/(cols+1.6);
  const bottom=h*(thumb?.89:.86),amplitude=h*(thumb?.78:wide?.65:.4);
  for(let i=0;i<12;i++){
    const rows=Math.max(1,Math.round(amplitude*weights[i]/pitch));
    for(let j=0;j<rows;j++){
      ctx.fillStyle=spectrum[Math.round(238*bound(.09+.38*i/11+.54*j*pitch/amplitude))];
      ctx.globalAlpha=.56+.44*(j+1)/rows;
      for(let k=0;k<cols;k++)ctx.fillRect(x+(i-6)*step+(k+.85)*pitch,bottom-j*pitch,pitch*.76,pitch*.76);
    }
    if(!thumb){
      ctx.globalAlpha=1;ctx.fillStyle='#c5c6d0';ctx.font=step*.36+'px Menlo,monospace';ctx.textAlign='center';
      ctx.fillText(pad(i+1),x+(i-5.5)*step,bottom+step*.82);ctx.textAlign='left';
    }
  }
  ctx.globalAlpha=1;
}

function drawPoster(canvas,id,w,h,thumb=false){
  canvas.getContext('2d',{willReadFrequently:true});
  const ctx=canvasContext(canvas,w,h,1);
  const background=paper,ink="#f7f7f8";
  ctx.fillStyle=background;ctx.fillRect(0,0,w,h);
  paintMotif(ctx,w,h,id,thumb);
  if(thumb)return;
  const wide=w>h,unit=Math.min(w,h),margin=w*.059;
  ctx.save();ctx.fillStyle=ink;
  const logo=$('mark'),box=logo.viewBox.baseVal,markSize=unit*(wide?.048:.059);
  ctx.translate(margin,h*.069);ctx.scale(markSize/box.width,markSize/box.height);
  ctx.translate(-box.x,-box.y);ctx.fill(new Path2D(logo.querySelector('path').getAttribute('d')));ctx.restore();
  ctx.fillStyle=ink;ctx.textBaseline='middle';
  ctx.font='600 '+markSize*.77+'px '+displayFont;
  const labelX=margin+markSize*1.29,labelY=h*.069+markSize*.52;
  ctx.fillText('ChatGPT',labelX,labelY);
  const next=labelX+ctx.measureText('ChatGPT').width+markSize*.47;
  ctx.font='400 '+markSize*.59+'px '+displayFont;
  ctx.fillText(tr('brand',{year:D.year}),next,labelY,w*(wide?.52:.94)-next);
  const baseline=h*(wide?.397:.282);
  ctx.textBaseline='alphabetic';
  const maxWidth=w*(wide?.385:.635);
  const total=U.total?compact(U.total):'—';
  const font=w*(wide?.114:.163);
  ctx.font='500 '+font+'px '+displayFont;ctx.letterSpacing=-font*.042+'px';
  const tw=Math.min(maxWidth,ctx.measureText(total).width);
  ctx.fillText(total,margin-font*.035,baseline,maxWidth);
  ctx.letterSpacing='0px';ctx.font='400 '+font*.302+'px '+displayFont;
  ctx.fillText(L.tokens,margin+tw+font*.12,baseline,w*(wide?.146:.225));
  const statY=wide?h*.51:h*.35;
  const block=w*(wide?.152:.302);
  for(const [i,[value,label]] of facts.entries()){
    const x=margin+i*block;
    ctx.font='500 '+unit*(wide?.042:.04)+'px '+displayFont;
    ctx.fillText(num(value),x,statY,block*.88);
    ctx.font='400 '+unit*(wide?.026:.027)+'px '+displayFont;
    ctx.globalAlpha=.8;ctx.fillText(label,x,statY+unit*.041,block*.86);ctx.globalAlpha=1;
  }
}

function shareStatus(text,link,label){
  $('shareStatus').textContent=text;
  const a=$('continueShare');
  a.hidden=!link;
  if(link){a.href=link;a.textContent=label;}else a.removeAttribute('href');
}
function updatePoster(){
  const [ratio,w,h]=formats[format];
  sharing.dataset.format=String(format);
  [...$('styles').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===theme)));
  [...$('formats').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===format)));
  $('dimensions').textContent=w+' × '+h+' · PNG';
  sharing.style.setProperty('--aura','#396978');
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
  shareStatus(L.sharePrivacy);
}
styles.forEach((name,i)=>{
  const button=make('button'),swatch=make('canvas');
  drawPoster(swatch,i,200,150,true);
  button.append(swatch,make('span','',name));button.onclick=()=>{if(theme!==i){theme=i;updatePoster();}};
  $('styles').append(button);
});
formats.forEach(([ratio],i)=>{
  const button=make('button','',ratio);
  button.onclick=()=>{if(format!==i){format=i;updatePoster();}};
  $('formats').append(button);
});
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
$('share').onclick=()=>{
  sharing.showModal();sharing.scrollTop=0;play();updatePoster();
};
$('closeShare').onclick=()=>sharing.close();
sharing.onclose=play;
sharing.onclick=e=>{if(e.target===sharing)sharing.close();};
$('save').onclick=()=>{savePoster();shareStatus(L.saved);};
$('copyPoster').onclick=async()=>shareStatus(await copyPoster()?L.copied:L.copyFallback);
$('sendX').onclick=async()=>{
  const copied=await copyPoster();
  if(!copied)savePoster();
  const text=tr('socialText',{year:D.year,total:compact(U.total),days:D.active});
  shareStatus(copied?L.pasteX:L.attachX,'https://twitter.com/intent/tweet?text='+encodeURIComponent(text),L.openX);
};
$('sendInstagram').onclick=async()=>{
  shareStatus(L.chooseInstagram);
  if(await nativeShare())return;
  savePoster();
  shareStatus(L.uploadInstagram,'https://www.instagram.com/',L.openInstagram);
};
$('sendOther').onclick=async()=>{
  if(await nativeShare())return;
  if(await copyPoster())shareStatus(L.copied);
  else {savePoster();shareStatus(L.saved);}
};

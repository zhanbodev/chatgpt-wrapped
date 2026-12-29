const prose=$('prose');
const letterSection=$('letter');
const reader=$('letterReader');

// Sample the header's vector path at a regular pitch. The dots are also the
// destination for the preceding chart's particle transition.
function drawLetter(){
  const w=letterArt.clientWidth,h=letterArt.clientHeight;
  if(!w||!h)return;
  const ctx=canvasContext(letterArt);
  const mask=document.createElement('canvas'),res=900;
  const ink=canvasContext(mask,res,res,1);
  const mark=$('mark'),box=mark.viewBox.baseVal;
  ink.scale(res/box.width,res/box.height);
  ink.translate(-box.x,-box.y);
  ink.fill(new Path2D(mark.querySelector('path').getAttribute('d')));
  const pixels=ink.getImageData(0,0,res,res).data;
  const side=Math.min(w,h)*.84, count=bound(Math.round(side/4.5),56,122);
  const pitch=side/count, dots=[];
  for(let j=0;j<count;j++){
    for(let i=0;i<count;i++){
      const px=Math.floor((i+.5)*res/count),py=Math.floor((j+.5)*res/count);
      if(pixels[(py*res+px)*4+3]<128)continue;
      const glow=(Math.sin(i*.14+j*.19)+Math.cos(j*.15-i*.08)+2)/4;
      const size=pitch*(side<125?.85:.55+.21*glow);
      const x=(w-side)/2+(i+.5)*pitch-size/2;
      const y=(h-side)/2+(j+.5)*pitch-size/2;
      dots.push({x,y,s:size,c:'#ffffff',a:side<125?1:.71+.29*glow});
    }
  }
  letterArt.marks=dots;
  drawDots(ctx,dots);
}

// Older reports used standalone separators to force page breaks. Treat
// those as paragraph breaks and keep authored text in one native scroll area.
const paragraphs=D.letter.replace(/^\s*---\s*$/gm,'\n\n').split(/\r?\n\s*\r?\n/);
for(const paragraph of paragraphs){
  const text=paragraph.trim();
  if(text)prose.append(make('p','',text));
}
$('letterDate').dateTime=D.last||String(D.year);
$('letterDate').textContent=D.last?dateFormat({dateStyle:'long'}).format(new Date(D.last)):String(D.year);

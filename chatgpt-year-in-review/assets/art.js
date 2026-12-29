const palette = ['#54f2c2','#42caff','#607dff','#b18cff','#ff9dbd','#ffbd72','#ffe296','#a1f4ab'];
const heat = ['#24242b','#2658b8','#158ce6','#22d5d5','#67f2bd','#ffe4a1'];
const PI = Math.PI;
const bound = (x, min=0, max=1) => Math.min(max, Math.max(min,x));
const bell = a => Math.exp(-a*a);
const wave = a => Math.sin(2*PI*a);
function ramp(colors) {
  return Array.from({length:256}, (_,i) => {
    const f = i/255*(colors.length-1);
    const n = Math.min(Math.floor(f),colors.length-2);
    return 'rgb(' + [1,3,5].map(k=>{
      const a = parseInt(colors[n].slice(k,k+2),16), b = parseInt(colors[n+1].slice(k,k+2),16);
      return Math.round(a + (b-a)*(f-n));
    }).join(',') + ')';
  });
}
const spectrum = ramp(['#1639bc','#006afd','#04b6ff','#00d6c9','#1ce7a0','#97f3e7','#a49dfd','#ffacd0','#ffae80','#ffde8c','#fffbec']);
const glints = ramp(['#346dff','#82d6fe','#e49bfa','#ff9975','#fff1ab','#eefbff']);
function canvasContext(canvas,w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2)) {
  const width = Math.round(w*dpr), height = Math.round(h*dpr);
  if (canvas.width!==width || canvas.height!==height) { canvas.width=width; canvas.height=height; }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  return ctx;
}
// Twelve summits on one mesh. The cube root keeps quieter months visible.
// Use the same projection for the mesh, anchors, hit testing and PNG.
function createSurface(w,h,data,{poster=false,clearance=0,detail=false}={}) {
  const unit=bound(Math.min(w/1300,h/680),.62,1.65);
  const columns=Math.ceil(w/(8.2*unit));
  const rows=Math.round(bound(h/(8*unit),54,108));
  const peak=Math.max(...data.months,1);
  const left=detail?.112:.05, step=detail?.07:.066, center=detail?.5:.43;
  const top=Math.max(clearance/h,poster?.095:detail?.19:.17);
  const base=detail?.73:.80;
  const scale=Math.max(.11,base-top);
  const peaks=data.months.map((n,i)=>({
    x:left+step*i-center, z:.064*wave(i*.415+.075),
    lift:Math.cbrt(n/peak), i
  }));
  let seed=data.usage.total%2147483646+1;
  function random(){seed=seed*16807%2147483647;return seed/2147483647;}
  const mesh=[];
  for(let r=0;r<=rows;r++){
    const t=r/rows, z=(t-.415)*.91;
    const spacing=(.84+.33*t)/columns;
    for(let c=-Math.ceil(columns*.88);c<=Math.ceil(columns*.88);c++){
      const u=c*spacing+.014*wave(1.05*t+.3);
      const x=u+.013*wave(1.7*u+t*1.34)+.005*wave(3*u-1.5*t);
      let mountain=0,weight=0,near=0;
      for(const summit of peaks){
        const dx=(x-summit.x)/step,dz=(z-summit.z);
        if(Math.abs(dx)>4)continue;
        const radial=dx*dx+dz*dz*32;
        if(radial<.55)near=Math.max(near,1-radial/.55);
        const outside=(summit.i===11 && dx>0)||(summit.i===0 && dx<0);
        const d=dx/(.55+.47*summit.lift+(outside?.94:0)), trench=dz/(.118+.108*summit.lift);
        const body=summit.lift*Math.exp(-(d*d+trench*trench)*.74);
        if(body>mountain){mountain=body;weight=summit.i;}
      }
      const folds=(.062*wave(1.65*x-.92*t+.13)+.063*wave(1.21*t+2.72*x+.45)
        +.025*wave(2.42*t-3.7*x+.1)+.017*wave(4.82*x+1.2*t+.4));
      const bands=.08*bell((t-.78)/.19)*wave(2.2*x+.2)+.045*wave(.86*x+1.4*t);
      const lift=mountain+(folds+bands)*(1-near)*(.86-.38*mountain);
      const spread=bound(.2+.77*mountain+.35*bell((t-.97)/.13)+.24*wave(x*1.6+1.1*t));
      const scatter=random()<spread*.5?random()**2:0;
      const glow=scatter>.11 || random()<.03+mountain*.11;
      const sx=(random()-.5)*scatter*38*unit, sy=(random()-.53)*scatter*112*unit;
      const size=unit*(3.65+t*1.05+random()*1.35+scatter*1.8);
      const temp=.19+.122*wave(.86*x+t*1.1-.24)+.095*wave(2.8*x-t*.64+.13)+.055*wave(6*x+2.64*t)
        +.73*mountain+.26*Math.max(0,t-.72)*3.6+.052*random();
      const color=glow?glints[Math.floor(255*bound(temp+(random()-.25)*.92))]:spectrum[Math.floor(255*bound(temp))];
      const alpha=glow ? 1 : bound(.95-.45*t+.16*wave(x*1.1-t*2.12)+.25*random()+.38*mountain,.33,1);
      mesh.push({x,z,sx,sy,lift,color,alpha,size,phase:PI*(3.5*x+2.22*t),phase2:PI*(7*x-3.5*t),scatter,weight,mountain});
    }
  }
  // Fit all twelve projected summits before applying the user's zoom.
  // Use the same transform for the mesh and its interactive labels.
  function project(view,time) {
    const {yaw=0,tilt=0,zoom=1,selected=-1}=view;
    const cs=Math.cos(yaw),sn=Math.sin(yaw);
    const pitch=(.56+tilt)*Math.min(1,scale/.56);
    const focus=peaks[selected]||peaks[data.peakMonth-1]||peaks[5];
    const pull=Math.max(0,zoom-1);
    const height=p=>(p.z*cs-p.x*sn)*pitch-p.lift*scale;
    const levels=peaks.map(height),min=Math.min(...levels),max=Math.max(...levels);
    const ceiling=Math.min(.62,Math.max(.08,top-.025)),floor=.925;
    const fit=poster?1:Math.min(1,(floor-ceiling)/(max-min||1));
    const baseY=poster?base:bound(base,ceiling-min*fit,floor-max*fit);
    const focusX=focus.x*cs+focus.z*sn, focusY=height(focus)*fit;
    const ease=bound(pull*.96);
    const translateX=w*(center-pull*focusX+ease*(.5-center-focusX));
    const translateY=h*(baseY-pull*focusY+ease*(.43-baseY-focusY));
    const result=[];
    function point(p,anchor){
      const depth=p.z*cs-p.x*sn;
      const x=translateX+w*zoom*(p.x*cs+p.z*sn);
      const y=translateY+h*zoom*fit*(depth*pitch-p.lift*scale);
      if(anchor) return {x,y,i:p.i};
      if(x<-60||x>w+60||y<-90||y>h+90)return;
      const px=x+p.sx+unit*(4+11*p.scatter)*Math.sin(time*.52+p.phase);
      const py=y+p.sy*(.44+scale*.64)+scale*h*(.021*Math.sin(time*.68+p.phase)+.012*Math.sin(time*.49+p.phase2))
        +10*p.scatter*Math.cos(time*.68+p.phase2);
      if(px< -10||px>w||py<0||py>h)return;
      let opacity=p.alpha;
      if(!poster)opacity*=bound((h-py)/(h*.135));
      if(detail && p.weight!==selected && p.mountain>.12)opacity*=.72;
      result.push({x:px,y:py,s:p.size*Math.sqrt(zoom),c:p.color,a:opacity});
    }
    for(const p of mesh)point(p,false);
    return {dots:result,anchors:peaks.map(p=>point(p,true))};
  }
  return {project};
}

function drawDots(ctx,dots) {
  for(const p of dots) {
    ctx.globalAlpha=p.a;
    ctx.fillStyle=p.c;
    ctx.fillRect(p.x,p.y,p.s,p.s);
  }
  ctx.globalAlpha=1;
}

// Keep the chart particles for the next transition as they are painted.
function chartInk(canvas,side,dpr) {
  const ctx=canvasContext(canvas,side,side,dpr);
  canvas.marks=[];
  return {
    translate(x,y){this.cx=x;this.cy=y;ctx.translate(x,y);},
    fillRect(x,y,size){
      canvas.marks.push({x:x+this.cx,y:y+this.cy,s:size,c:this.fillStyle,a:this.globalAlpha});
      ctx.globalAlpha=this.globalAlpha;
      ctx.fillStyle=this.fillStyle;
      ctx.fillRect(x,y,size,size);
    },
    fillText(text,x,y){
      ctx.globalAlpha=1;
      ctx.fillStyle=this.fillStyle;
      ctx.font=this.font;
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(text,x,y);
    }
  };
}


function rings(canvas,rows,selected,side=canvas.clientWidth,dpr) {
  const ctx=chartInk(canvas,side,dpr), radius=side/2;
  const total=rows.reduce((v,r)=>v+r.total,0);
  if (!total) return;
  ctx.translate(radius,radius);
  let start=-PI/2;
  for(const [idx,row] of rows.entries()){
    const angle=row.total/total*2*PI;
    const active=idx===selected || row.tied;
    ctx.fillStyle=palette[idx%palette.length];
    for(let n=0;n<26;n++) {
      const r=radius*((active?.565:.54)+(active?.4:.34)*n/25);
      const dots=Math.max(1,Math.floor(angle*r/(side*.008)));
      const size=side*(active?.0066:.0052)*(1+.2*wave(n/29));
      for(let j=0;j<dots;j++){
        const a=start+angle*(j+.5)/dots;
        if((j===0||j===dots-1)&&dots>6&&rows.length>1) continue;
        const ripple=.016*Math.cos(5*a+n*.22);
        const rad=r+radius*ripple;
        ctx.globalAlpha=(active?.88:.34)+(active?.12:.09)*Math.cos(5*a-n*.14);
        ctx.fillRect(rad*Math.cos(a),rad*Math.sin(a),size,size);
      }
    }
    start+=angle;
  }
  ctx.globalAlpha=1;
}

function dial(canvas, values, selected, group=-1,side=canvas.clientWidth,dpr,labels=true,periodColors=null) {
  const ctx=chartInk(canvas,side,dpr), radius=side/2;
  const max=Math.max(1,...values);
  ctx.translate(radius,radius);
  for(let hr=0; hr<24; hr++) {
    const count=Math.round(values[hr]/max*28);
    const muted=group>=0&&Math.floor(hr/6)!==group;
    ctx.globalAlpha=muted?.35:1;
    const angle=hr/24*PI*2-PI/2;
    for(let level=0;level<=28;level++) {
      const r=radius*(.426+.408*level/28);
      const ink=periodColors?periodColors[Math.floor(hr/6)]:spectrum[Math.round((level/28)*220+14)];
      ctx.fillStyle=level>count?'#17181e':hr===selected?'#fff':ink;
      if(periodColors)ctx.globalAlpha=level>count||hr===selected?1:.6+.4*level/28;
      const span=2*PI/24;
      const dots=Math.floor(r*span/(radius*.016));
      for(let i=1;i<dots;i++){
        const a=angle+span*(i/dots-.5);
        ctx.fillRect(Math.cos(a)*r,Math.sin(a)*r,radius*.01,radius*.01);
      }
    }
    if(labels && (hr%3===0 || hr===selected)) {
      ctx.font=Math.max(12,side*.028)+'px Menlo, monospace';
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillStyle=hr===selected?'white':'#9fa1ae';
      ctx.fillText(String(hr).padStart(2,'0'),Math.cos(angle)*radius*.93,Math.sin(angle)*radius*.93);
    }
  }
}

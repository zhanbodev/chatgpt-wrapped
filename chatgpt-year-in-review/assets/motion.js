// Each scene supplies its actual plotted coordinates. The GPU interpolates them
// as a single batch. A compact canvas path covers browsers without WebGL.
const transition=$('transition');
function createRenderer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if(!gl)return null;
  const program=gl.createProgram();
  function attach(kind,code){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,code);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,`#version 300 es
  precision highp float;
  layout(location=0) in vec4 src;
  layout(location=1) in vec4 dst;
  layout(location=2) in vec4 rgb;
  layout(location=3) in vec4 rgbNext;
  uniform vec4 view;
  uniform vec4 flight;
  out vec4 ink;
  void main(){
    float t=flight.x, dir=flight.y, seed=float(gl_VertexID);
    float jitter=fract(sin(seed*.111)*4832.551);
    float f=smoothstep(.13*rgb.w,.83+.17*rgb.w,t);
    float arc=4.*f*(1.-f);
    vec2 p=mix(src.xy,dst.xy,f);
    vec2 center=view.xy*vec2(.5,.47);
    vec2 radial=p-center;
    float a=arc*(.38+.45*jitter)*dir;
    mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
    vec2 curl=turn*radial-radial;
    p+=arc*(vec2(view.x*.033*sin(seed*1.427),view.y*.072*cos(seed*1.333))*(.35+jitter)-vec2(0.,dir*.06*view.y))+curl;
    vec4 color=mix(vec4(rgb.xyz,src.w),vec4(rgbNext.xyz,dst.w),f);
    float size=mix(src.z,dst.z,f);
    color.rgb+=arc*(.08+.1*jitter);
    ink=color;
    gl_Position=vec4((p/view.xy*2.-1.)*vec2(1.,-1.),0.,1.);
    gl_PointSize=max(1.,size*view.z);
  }`);
  attach(gl.FRAGMENT_SHADER,`#version 300 es
  precision mediump float;
  in vec4 ink;
  out vec4 result;
  void main(){result=ink;}`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(let i=0;i<4;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,64,i*16);
  }
  const u=gl.getUniformLocation(program,'flight'),v=gl.getUniformLocation(program,'view');
  const cache=new Map();
  function color(c){
    if(!cache.has(c)){
      const a=c.startsWith('#')?[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)):c.match(/\d+/g)?.slice(0,3).map(Number);
      cache.set(c,(a||[255,255,255]).map(n=>n/255));
    }
    return cache.get(c);
  }
  return (from,to,w,h,dpr,dir)=>{
    const n=Math.min(24000,Math.max(from.length,to.length));
    const data=new Float32Array(16*n);
    for(let i=0;i<n;i++){
      const a=from[Math.floor(i*from.length/n)],b=to[Math.floor(i*to.length/n)];
      const j=i*16;
      data[j]=a.x+a.s/2; data[j+1]=a.y+a.s/2; data[j+2]=a.s; data[j+3]=a.a;
      data[j+4]=b.x+b.s/2;data[j+5]=b.y+b.s/2;data[j+6]=b.s;data[j+7]=b.a;
      data.set(color(a.c),j+8);data.set(color(b.c),j+12);data[j+11]=bound(a.x/w*.72+(i%31)/110);
    }
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform4f(v,w,h,dpr,0);
    return t=>{
      gl.uniform4f(u,t,dir,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS,0,n);
    };
  };
}
let renderer;
try {renderer=createRenderer(transition);} catch {renderer=null;}
function batch(from,to,dir){
  const w=stage.clientWidth,h=stage.clientHeight,dpr=Math.min(devicePixelRatio,1.75);
  const canvas=renderer?transition:$('software');
  if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr);
  if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr);
  if(renderer)return renderer(from,to,w,h,dpr,dir);
  const ctx=canvasContext(canvas,w,h,dpr);
  const n=Math.min(8500,Math.max(from.length,to.length));
  const paths=Array.from({length:n},(_,i)=>[from[Math.floor(i*from.length/n)],to[Math.floor(i*to.length/n)],Math.sin(i*1.8),Math.cos(i*.33)]);
  return t=>{
    ctx.clearRect(0,0,w,h);
    const f=t*t*(3-2*t),arc=4*f*(1-f);
    for(const [a,b,sx,sy] of paths){
      const x=a.x+f*(b.x-a.x)+arc*.12*w*sx;
      const y=a.y+f*(b.y-a.y)+arc*(sy*.1-.09*dir)*h;
      const size=a.s+f*(b.s-a.s);
      ctx.globalAlpha=a.a+f*(b.a-a.a);
      ctx.fillStyle=f<.5?a.c:b.c;
      ctx.fillRect(x,y,size,size);
    }
  };
}

// Paint the year as high-resolution type. Sample its mask separately for
// the transition so the resting glyphs never inherit particle jitter.
function drawCover(){
  const canvas=$('yearArt'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const ratio=Math.min(3,Math.max(2,devicePixelRatio,1));
  const ctx=canvasContext(canvas,w,h,ratio);
  const text=String(D.year);
  ctx.font='700 100px "Helvetica Neue", Arial, sans-serif';
  const size=Math.min(w*.85/ctx.measureText(text).width*100,h*.57);
  ctx.font='700 '+size+'px "Helvetica Neue", Arial, sans-serif';
  const m=ctx.measureText(text);
  const x=(w-m.width)/2,y=h*.44+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
  const colors=['#65f3ca','#52dcff','#78aaff','#bc98ff','#ffabc2','#ffdd8b'];
  const grad=ctx.createLinearGradient(x,y-size*.5,x+m.width,y);
  colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
  ctx.fillStyle=grad;
  ctx.fillText(text,x,y);
  const ink=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const pitch=Math.max(3,Math.round(size/65));
  const palette=ramp(colors),dots=[];
  ctx.globalCompositeOperation='source-atop';
  ctx.fillStyle='rgba(0,0,0,.18)';
  for(let i=0;i<w;i+=pitch)ctx.fillRect(i,0,1/ratio,h);
  for(let j=0;j<h;j+=pitch)ctx.fillRect(0,j,w,1/ratio);
  ctx.globalCompositeOperation='source-over';
  const colorAt=px=>palette[Math.round(255*bound((px-x)/m.width))];
  for(let j=0;j<h;j+=pitch)for(let i=0;i<w;i+=pitch){
    if(ink[4*(Math.floor(j*ratio)*canvas.width+Math.floor(i*ratio))+3]>127)
      dots.push({x:i,y:j,s:pitch*.95,c:colorAt(i),a:1});
  }
  let seed=D.year+D.active;
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
  const dust=[];
  for(let i=0;i<1100;i++){
    const t=random()*PI*2,r=.42+random()*.42;
    const px=w*(.5+r*Math.cos(t)),py=h*(.44+r*.87*Math.sin(t));
    if(px<0||px>=w||py<0||py>=h||Math.abs(py-.44*h)<size*.395)continue;
    dust.push({x:px,y:py,s:.6+random()**3*2.1,c:colorAt(px),a:.12+random()*.52});
  }
  drawDots(ctx,dust);
  canvas.marks=dots.concat(dust);
  $('openingLine').style.top=(y+m.actualBoundingBoxDescent+Math.min(h*.082,72))+'px';
}
function morph(from,to,direction){
  if(!from.length || !to.length || reduced())return;
  const draw=batch(from,to,direction);
  const start=performance.now();
  stage.classList.add('moving');morphing=true;play();
  function run(now){
    const t=bound((now-start)/465);
    draw(t);
    if(t<1)transitionFrame=requestAnimationFrame(run);
    else finishMorph();
  }
  run(start);
}
function finishMorph(){
  cancelAnimationFrame(transitionFrame);
  stage.classList.remove('moving');
  morphing=false;play();
}

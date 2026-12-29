// A trackpad can accelerate again while momentum events from the first
// flick are still arriving. Track the low point after each peak instead
// of requiring silence or waiting for the current animation to finish.
function wheelIntent(){
  let last=-Infinity, committed=0, travel=0;
  let peak=0, peakTime=0, valley=0, previous=0;
  return (delta,now)=>{
    if(!Number.isFinite(delta)||!Number.isFinite(now)||!delta)return 0;
    const dir=Math.sign(delta),size=Math.abs(delta),gap=now-last;
    last=now;
    const same=committed===dir;
    const weakTail=same && size<=peak*.4 && gap<180;
    const newTick=gap>=80 && !weakTail;
    const rising=same && size>previous && size>=Math.max(valley*1.8,valley+7);
    const newFlick=rising && now-peakTime>=55 && valley<=peak*.5;
    if(newTick||newFlick){
      committed=0;
      travel=0;
    }
    if(dir===committed){
      if(size>=peak){peak=valley=size;peakTime=now;}
      else valley=Math.min(valley,size);
      previous=size;
      travel=0;
      return 0;
    }
    // A brief reverse wobble in a tail should not flip the page back.
    if(Math.sign(travel)!==dir)travel=0;
    travel+=delta;
    if(Math.abs(travel)<(committed?26:7))return 0;
    committed=dir;
    peak=valley=previous=size;
    peakTime=now;
    travel=0;
    return dir;
  };
}

// Let the browser handle the whole letter. Discard only the incoming
// gesture's momentum and require a fresh upward gesture to exit at the top.
function readerIntent(entered=-Infinity,entryDelta=0){
  const incoming=wheelIntent();
  let last=entered,entryTail=Number.isFinite(entered),canExit=false,up=0;
  if(entryTail)incoming(Math.max(7,entryDelta),entered);
  return (delta,now,scrollTop)=>{
    const gap=now-last;
    last=now;
    if(entryTail){
      if(!incoming(delta,now))return 'hold';
      entryTail=false;
      canExit=delta<0 && scrollTop<=0;
    }else if(gap>=180){
      // Reaching the top of a long letter must not also turn the page.
      canExit=scrollTop<=0 && delta<0;
      up=0;
    }
    if(scrollTop>0 || delta>=0){
      canExit=false;
      return 'read';
    }
    if(!canExit)return 'hold';
    up-=delta;
    if(up<10)return 'hold';
    canExit=false;
    return 'back';
  };
}

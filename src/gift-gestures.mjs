// Tip motion relative to the index knuckle separates flexion from aiming.
// The MediaPipe depth scale matches input width, like the corrected x axis.
export function createIndexTap(){
  let history=[];
  const reset=()=>{history=[]};
  function update(h,gift,t){
    const last=history.at(-1);
    const gap=Math.max(.21,Math.min(.68,(h.cadence||0)*1.6));
    if(last&&(last.id!==h.id||t-last.t>gap||t<=last.t))reset();
    if(h.steady||h.open||!h.visible(h.tip)){reset();return null}
    const {x,y,z}=h.tip,base=h.p[5],len=h.len;
    const now={x,y,dy:y-base.y,dz:z-base.z,len,t,id:h.id,gift};
    history=history.filter(s=>t-s.t<=Math.max(.32,gap*2));
    // A pronounced bend can land on the next frame. Smaller movements need
    // two nearby anchor samples. Always address the box under the anchor.
    let ready=false;
    for(let i=history.length-1;i>=0;i--){
      const a=history[i],b=history[i-1],scale=(len+a.len)/2;
      if(t-a.t>gap||Math.abs(len-a.len)>.24*scale)continue;
      if(t-a.t>.21&&gift!==a.gift)continue;
      const settled=b&&a.gift===b.gift&&Math.hypot(a.x-b.x,a.y-b.y)<.105*scale;
      if(!settled&&(i!==history.length-1||gift!==a.gift))continue;
      const dx=Math.abs(x-a.x)/scale,down=(y-a.y)/scale;
      if(dx>.16||down<-.10||down>.42)continue;
      const bend=(now.dy-a.dy)/scale,forward=(a.dz-now.dz)/scale;
      const method=bend>=(settled?.044:.066)&&down>=.024?'bend':
        forward>=(settled?.062:.09)&&dx<.115?'poke':
        settled&&down>=.12&&dx<.08&&t-a.t<.15&&i>=2&&
        Math.hypot(a.x-history[i-2].x,a.y-history[i-2].y)<.085*scale?'down':null;
      if(method){
        reset();
        return {gift:a.gift,ready:true,method,bend,forward,down};
      }
      if(a.gift===gift)ready=true;
    }
    if(gift<0||!h.trace||h.aiming===false||base.y-y<.20*len)return null;
    if(history.at(-1)?.gift!==gift)reset();
    history.push(now);
    return {gift,ready,method:null};
  }
  return {reset,update};
}

export function createWristTurn(turn){
  let state=null;
  const reset=()=>{state=null};
  function update(h,t){
    if(h&&(h.treeOpen||h.treeFist||h.turnPalm===false)){
      reset();return false;
    }
    if(!h?.steady){
      if(state&&t-state.last>.32)reset();
      return;
    }
    const a=Math.atan2(h.palm.x-h.p[0].x,h.p[0].y-h.palm.y);
    const gap=Math.max(.22,Math.min(.68,(h.cadence||0)*1.6));
    if(!state||state.id!==h.id||t-state.last>Math.max(.42,gap)){
      state={base:a,id:h.id,last:t,locked:false,previous:0};
      return;
    }
    const d=Math.atan2(Math.sin(a-state.base),Math.cos(a-state.base));
    // Small twists need two agreeing samples. A held tilt cannot auto-repeat.
    const confirmed=t-state.last<=gap&&state.previous*Math.sign(d)>.05;
    state.last=t;state.previous=d;
    if(state.locked){
      if(Math.abs(d)<.10){
        state.neutral??=t;
        if(t-state.neutral>=.09){state.locked=false;state.base=a;state.previous=0}
      }else state.neutral=null;
    }else if(Math.abs(d)>.24||(Math.abs(d)>.16&&confirmed)){
      if(turn(Math.sign(d),d)){state.locked=true;state.neutral=null}
    }
    return state.locked||Math.abs(d)>.11;
  }
  return {update,reset};
}

// Keep the palm used to close a letter from reopening the gift constellation.
export function createTreeHold(){
  let pose=null,guardUntil=0,releasePalm=false;
  const reset=()=>{pose=null;guardUntil=0;releasePalm=false};
  const guard=(t,seconds=.26,usedPalm=false)=>{
    pose=null;guardUntil=Math.max(guardUntil,t+seconds);releasePalm=usedPalm;
  };
  function update(hand,spread,t){
    if(releasePalm&&hand?.open)return 0;
    releasePalm=false;
    if(!hand||t<guardUntil||!(spread?hand.treeFist:hand.treeOpen)){pose=null;return 0}
    const angle=Math.atan2(hand.palm.x-hand.p[0].x,hand.p[0].y-hand.palm.y);
    if(!pose||pose.spread!==spread||pose.id!==hand.id||t-pose.last>.76||
       Math.abs(angle-pose.angle)>.32||Math.hypot(hand.palm.x-pose.x,hand.palm.y-pose.y)>.32*hand.len){
      pose={spread,id:hand.id,since:t,x:hand.palm.x,y:hand.palm.y,angle,samples:0};
    }
    pose.last=t;pose.samples++;
    return Math.min(1,pose.samples/3,(t-pose.since+.001)/.46);
  }
  return {guard,reset,update};
}

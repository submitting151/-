// Tip motion relative to the index knuckle separates flexion from aiming.
// The MediaPipe depth scale matches input width, like the corrected x axis.
export function createIndexTap(){
  let history=[];
  const reset=()=>{history=[]};
  function update(h,gift,t){
    const last=history.at(-1);
    if(last&&(last.id!==h.id||t-last.t>.21||t<=last.t))reset();
    if(h.steady||h.open||!h.visible(h.tip)){reset();return null}
    const {x,y,z}=h.tip,base=h.p[5],len=h.len;
    const now={x,y,dy:y-base.y,dz:z-base.z,len,t,id:h.id,gift};
    history=history.filter(s=>t-s.t<=.32);
    // Anchor on two close samples over the same box. Test the stroke before
    // switching targets so a small movement past its edge still counts.
    let ready=false;
    for(let i=history.length-1;i>0;i--){
      const a=history[i],b=history[i-1],scale=(len+a.len)/2;
      if(a.gift!==b.gift||Math.hypot(a.x-b.x,a.y-b.y)>.08*scale)continue;
      if(t-b.t<.055||t-a.t>.24)continue;
      const dx=Math.abs(x-a.x)/scale,down=(y-a.y)/scale;
      if(dx>.18||down<-.14||down>.42)continue;
      const bend=(now.dy-a.dy)/scale,forward=(a.dz-now.dz)/scale;
      const method=bend>=.075&&down>=.035?'bend':
        forward>=.105&&dx<.13?'poke':
        down>=.145&&dx<.075&&t-a.t<.17&&i>=2&&
        Math.hypot(a.x-history[i-2].x,a.y-history[i-2].y)<.085*scale?'down':null;
      if(method){
        reset();
        return {gift:a.gift,ready:true,method,bend,forward,down};
      }
      if(a.gift===gift)ready=true;
    }
    if(gift<0||!h.trace||base.y-y<.20*len)return null;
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
    if(!h?.steady){
      if(state&&t-state.last>.32)reset();
      return;
    }
    const a=Math.atan2(h.palm.x-h.p[0].x,h.p[0].y-h.palm.y);
    if(!state||state.id!==h.id||t-state.last>.42){
      state={base:a,id:h.id,last:t,locked:false,previous:0};
      return;
    }
    const d=Math.atan2(Math.sin(a-state.base),Math.cos(a-state.base));
    // Small twists need two agreeing samples. A held tilt cannot auto-repeat.
    const confirmed=t-state.last<.20&&state.previous*Math.sign(d)>.17;
    state.last=t;state.previous=d;
    if(state.locked){
      if(Math.abs(d)<.115){
        state.neutral??=t;
        if(t-state.neutral>=.16){state.locked=false;state.base=a}
      }else state.neutral=null;
    }else if(Math.abs(d)>.28||(Math.abs(d)>.19&&confirmed)){
      if(turn(Math.sign(d),d)){state.locked=true;state.neutral=null}
    }
  }
  return {update,reset};
}

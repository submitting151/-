const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const easyCircle={angle:165,seconds:3.2,radius:.14,coverage:.60,drift:.95};
export function readHands(results,w,h,full=false){
  const aspect=w/h,half=Math.min(1,aspect)/2;
  const visible=full?p=>p.x>=0&&p.x<=aspect&&p.y>=0&&p.y<=1:
    p=>Math.abs(p.x-aspect/2)<=half&&Math.abs(p.y-.5)<=half;
  return (results.multiHandLandmarks||[]).flatMap((raw,inputIndex)=>{
    if(raw.length!==21)return [];
    const p=raw.map(v=>({x:v.x*aspect,y:v.y,z:(v.z??0)*aspect})), palm=p[9], len=dist(p[0],palm);
    if(!visible(palm)||len<1e-5)return [];
    const extended=[8,12,16,20].map(i=>dist(p[i],p[0])>dist(p[i-2],p[0])+.17*len);
    const count=extended.filter(Boolean).length;
    const raised=[8,12,16,20].filter((i,j)=>extended[j]&&visible(p[i])).length;
    const open=raised>=(full?3:4)&&p[0].y-palm.y>(full?.32:.48)*len;
    const point=visible(p[8])&&p[5].y-p[8].y>.45*len&&extended[0]&&count<=2;
    const steady=count>=3&&p[0].y-palm.y>.2*len;
    const trace=visible(p[8])&&dist(p[5],p[8])>.38*len&&count<=3;
    const fist=count===0||full&&count===1&&!extended[0]&&p[8].y>p[5].y-.23*len;
    // Keep the forgiving story cues separate from commands that move all gifts.
    const tips=[8,12,16,20];
    const along=i=>((p[i].x-p[i-3].x)*(palm.x-p[0].x)+(p[i].y-p[i-3].y)*(palm.y-p[0].y))/(len*len);
    const complete=visible(p[0])&&tips.every(i=>visible(p[i]))&&p[0].y-palm.y>.60*len;
    const treeFist=complete&&count===0&&tips.every(i=>along(i)<.16&&dist(p[i],p[0])<1.22*len);
    const span=dist(p[8],p[20]),knuckles=dist(p[5],p[17]);
    const treeOpen=complete&&raised===4&&tips.every(i=>along(i)>.46)&&
      span>Math.max(.68*len,1.04*knuckles);
    // Fold/spread wins. Leave a gap so a noisy fingertip can't switch modes.
    const turnPalm=raised===4&&steady&&span<=Math.max(.60*len,knuckles);
    const aiming=trace&&count<=2&&p[5].y-p[8].y>.26*len;
    return [{p,palm,len,open,steady,trace,point,inputIndex,fist,treeFist,treeOpen,turnPalm,aiming,tip:p[8],visible}];
  });
}
// Nearest-palm association is independent of the ordering of MediaPipe's result list.
export function identify(hands,old,t=performance.now()/1000){
  const pairs=[];
  for(const h of hands)for(const prev of old)pairs.push({h,prev,d:dist(h.palm,prev.palm)/Math.max(h.len,prev.len)});
  const assigned=new Set();
  for(const {h,prev,d} of pairs.sort((a,b)=>a.d-b.d)){
    if(d<1.9&&!assigned.has(prev.id)&&h.id===undefined){h.id=prev.id;assigned.add(prev.id)}
  }
  for(const h of hands){
    if(h.id===undefined)h.id=++identify.serial;
    h.lastSeen=t;
  }
  return hands;
}
identify.serial=0;
export function handHistory(hands,old,t){
  // A brief empty detection shouldn't turn the same fingertip into a different hand.
  const missing=old.filter(prev=>t-prev.lastSeen<.28&&!hands.some(h=>h.id===prev.id));
  return [...hands,...missing].slice(0,2);
}
export function createHandCircle({onCircle,requireAnchor=true,settings=easyCircle,report=()=>{}}){
  let frames=[],anchor=null,pen=null,locked=false,rest=null,last=0,old=[];
  function reset(lock=false){frames=[];anchor=null;pen=null;locked=lock;rest=null;old=[];last=0}
  function feed(hands,t){
    if(last&&t-last>.55){frames=[];anchor=null;rest=null;locked=false}
    last=t;
    const hand=hands.find(h=>h.id===pen&&h.trace)||hands.find(h=>h.point)||hands.find(h=>h.trace&&!h.steady)||hands.find(h=>h.trace);
    if(locked){
      const tracked=hands.find(h=>h.id===pen);
      if(!tracked){if(!frames.length)frames.push({t});if(t-frames[0].t>.26)reset();return 0}
      frames=[];
      if(!rest||dist(rest.p,tracked.tip)>.10*tracked.len)rest={p:tracked.tip,t};
      if(t-rest.t>=.4){reset();return 0}
      return 0;
    }
    if(hand&&pen!==null&&hand.id!==pen){frames=[];anchor=null}
    if(hand)pen=hand.id;
    const other=requireAnchor&&hands.find(h=>h!==hand&&h.steady&&hand&&dist(h.palm,hand.palm)>=.80*(h.len+hand.len)/2);
    if(other&&(!anchor||dist(anchor.p,other.palm)>settings.drift*other.len)){
      anchor={id:other.id,p:other.palm};frames=[];
    }
    frames.push({t,p:hand?.tip,L:hand?.len,ok:!!hand&&(!requireAnchor||!!other)});
    frames=frames.filter(f=>t-f.t<=settings.seconds);
    if(!hand||requireAnchor&&!other){
      const reason=!hands.length?'请把手移到预览框中央':!hand?'伸出食指，其他手指放松':'另一只手张开，停在镜头内';
      report({reason,progress:0});return 0;
    }
    const easy=settings.angle<200;
    const minSamples=easy?6:7;
    let progress=0,reason='用指尖画一段小弧线',coverage=0,maxRadius=0,bestTurn=0;
    for(let s=0;s<=frames.length-minSamples;s++){
      const window=frames.slice(s);if(!window[0].ok)continue;
      const good=window.filter(f=>f.ok);
      if(good.length<minSamples||good.length/window.length<settings.coverage)continue;
      coverage=Math.max(coverage,good.length/window.length);
      const xs=good.map(f=>f.p.x),ys=good.map(f=>f.p.y);
      const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
      const L=good.reduce((sum,f)=>sum+f.L,0)/good.length;
      const w=x1-x0,h=y1-y0;
      maxRadius=Math.max(maxRadius,Math.min(w,h)/(2*L));
      if(Math.min(w,h)<2*L*settings.radius){if(!progress)reason='圆弧再大一点';continue}
      if(Math.min(w,h)<(easy?.26:.40)*Math.max(w,h)){if(!progress)reason='弧线稍微拐个弯';continue}
      const cx=(x0+x1)/2,cy=(y0+y1)/2;
      // Compensate for shallow elliptical arcs, but keep the original palm-sized distance floor.
      const dx=easy?w:1,dy=easy?h:1;
      let net=0,total=0,previous=null,previousTime=0,broken=false;
      let area=0,prevPoint=null;
      for(const f of good){
        const a=Math.atan2((f.p.y-cy)/dy,(f.p.x-cx)/dx);
        if(prevPoint)area+=(prevPoint.x-cx)*(f.p.y-cy)-(prevPoint.y-cy)*(f.p.x-cx);
        prevPoint=f.p;
        if(previous!==null){
          const d=Math.atan2(Math.sin(a-previous),Math.cos(a-previous));
          if(Math.abs(d)>(easy?2.55:1.95)||f.t-previousTime>.48){broken=true;break}
          net+=d;total+=Math.abs(d);
        }previous=a;previousTime=f.t;
      }
      if(broken||!total||Math.abs(net)/total<(easy?.62:.72)){if(!progress)reason='放慢速度，沿同一方向';continue}
      if(easy&&Math.abs(area)<.28*w*h)continue;
      const radii=good.map(f=>Math.hypot((f.p.x-cx)/dx,(f.p.y-cy)/dy));
      if(Math.min(...radii)<(easy?.12:.25)*Math.max(...radii))continue;
      bestTurn=Math.max(bestTurn,Math.abs(net)*180/Math.PI);reason='继续沿同一方向画弧';
      progress=Math.max(progress,Math.min(1,Math.abs(net)/(settings.angle*Math.PI/180)));
      if(progress>=1){locked=true;rest={p:hand.tip,t};frames=[];report({reason:"画圈成功",progress:1,coverage});onCircle();return 1}
    }
    report({reason,progress,coverage,radiusPalm:maxRadius,turnDegrees:bestTurn});return progress;
  }
  return {feed,reset,update(results,w,h,t=performance.now()/1000){
    const hands=identify(readHands(results,w,h),old,t);
    old=handHistory(hands,old,t);return feed(hands,t);
  }};
}

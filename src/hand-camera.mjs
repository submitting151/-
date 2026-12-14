// Use the whole phone sensor frame. The desktop crop is kept for mouse-like aiming.
export const phoneCamera=typeof navigator!=='undefined'&&(
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>1 && typeof matchMedia==='function' && matchMedia('(pointer:coarse)').matches)
);

export function previewPoint(p,aspect,full){
  if(full)return {x:1-p.x/aspect,y:p.y};
  const side=Math.min(aspect,1);
  return {x:.5-(p.x-aspect/2)/side,y:.5+(p.y-.5)/side};
}

// Padding gives the detector room for the wrist box when the hand fills the frame.
// Normalize all coordinates back to the original video, including z in width units.
export function sensorFrame(w,h,padded=true){
  const scale=Math.min(1,480/Math.max(w,h));
  const width=Math.round(w*scale),height=Math.round(h*scale);
  const pad=padded?Math.round(Math.max(width,height)*.11):0;
  const W=width+2*pad,H=height+2*pad;
  return {width,height,pad,W,H,restore(results){
    if(!pad)return results;
    return {...results,multiHandLandmarks:(results.multiHandLandmarks||[]).map(hand=>
      hand.map(p=>({...p,x:(p.x*W-pad)/width,y:(p.y*H-pad)/height,z:(p.z??0)*W/width})))};
  }};
}
export function createPhoneInput(){
  const surface=document.createElement('canvas');
  const ctx=surface.getContext('2d',{alpha:false});
  let frame,key;
  return (video,padded)=>{
    const w=video.videoWidth,h=video.videoHeight;
    const next=w+'x'+h+'/'+padded;
    if(next!==key){
      frame=sensorFrame(w,h,padded);key=next;
      surface.width=frame.W;surface.height=frame.H;
      ctx.fillStyle='#777';ctx.fillRect(0,0,frame.W,frame.H);
    }
    ctx.drawImage(video,frame.pad,frame.pad,frame.width,frame.height);
    return {image:surface,restore:frame.restore,w,h};
  };
}

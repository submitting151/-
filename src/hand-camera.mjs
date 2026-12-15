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
export function sensorFrame(w,h,padded=true,short=false){
  const scale=Math.min(1,(short?352:480)/Math.max(w,h));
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
  const ctx=surface.getContext('2d',{alpha:false,willReadFrequently:true});
  let frame,key;
  return (video,padded,short)=>{
    const w=video.videoWidth,h=video.videoHeight;
    const next=w+'x'+h+'/'+padded+'/'+short;
    if(next!==key){
      frame=sensorFrame(w,h,padded,short);key=next;
      surface.width=frame.W;surface.height=frame.H;
      ctx.fillStyle='#777';ctx.fillRect(0,0,frame.W,frame.H);
    }
    ctx.drawImage(video,frame.pad,frame.pad,frame.width,frame.height);
    return {image:surface,restore:frame.restore,w,h};
  };
}

export const handLinks=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17]];

export function checkLandmarks(result){
  const raw=result.multiHandLandmarks??[],hands=[],labels=[];
  const inside=p=>p.x>=-.04&&p.x<=1.04&&p.y>=-.04&&p.y<=1.04;
  // If the tracker reports more hands than configured the entire result is suspect.
  if(raw.length<=2)raw.forEach((p,i)=>{
    if(p.length!==21||p.some(q=>!Number.isFinite(q.x)||!Number.isFinite(q.y)||
      !Number.isFinite(q.z??0)||Math.abs(q.z??0)>2||q.x<-.35||q.x>1.35||q.y<-.35||q.y>1.35))return;
    if(!inside(p[9])||p.filter(inside).length<15)return;
    const palm=Math.hypot(p[0].x-p[9].x,p[0].y-p[9].y);
    if(palm<.012||palm>.8)return;
    hands.push(p);labels.push(result.multiHandedness?.[i]);
  });
  return {multiHandLandmarks:hands,multiHandedness:labels,rejected:raw.length-hands.length};
}

export function cpuTracker(locateFile){
  const files=Object.fromEntries(['vision_wasm_internal.js','vision_wasm_internal.wasm',
    'vision_wasm_nosimd_internal.js','vision_wasm_nosimd_internal.wasm','hand_landmarker.task']
    .map(name=>[name,locateFile(name)]));
  const src=locateFile('hand-cpu.js');
  let worker,detector,receive;
  // Only one frame is in flight. Transfer the captured pixels rather than a
  // live video texture. The worker has no camera or network upload code.
  function request(data,transfer=[]){
    return new Promise((resolve,reject)=>{
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
      worker.onerror=e=>{e.preventDefault();reject(Error(e.message))};
      worker.postMessage(data,transfer);
    });
  }
  return {
    get engine(){return worker?'cpu-worker':'cpu-main'},
    onResults(fn){receive=fn},
    async initialize(){
      if(typeof OffscreenCanvas!=='undefined'&&typeof Worker!=='undefined'){
        try{
          worker=new Worker(src);
          await request({files});return;
        }catch{worker?.terminate();worker=null}
      }
      if(!window.startWinterHands)await new Promise((yes,no)=>{
        const script=document.createElement('script');
        script.onload=yes;script.onerror=no;script.src=src;document.head.append(script);
      });
      detector=await window.startWinterHands(files);
    },
    async send({image}){
      const frame=image.getContext('2d').getImageData(0,0,image.width,image.height);
      receive(worker?await request({frame},[frame.data.buffer]):detector.detect(frame));
    },
    reset(){}, // IMAGE mode retains no previous hand rectangles.
    close(){worker?.terminate();detector?.close()}
  };
}

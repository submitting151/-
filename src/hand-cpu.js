import {FilesetResolver,HandLandmarker} from '@mediapipe/tasks-vision';

// Run each image from scratch. A corrupt video tracking ROI must never be
// fed back into the next camera frame on phones with unstable GPU tracking.
async function start(files){
  const name=await FilesetResolver.isSimdSupported()?'vision_wasm_internal':'vision_wasm_nosimd_internal';
  const model=await HandLandmarker.createFromOptions({
    wasmLoaderPath:files[name+'.js'],wasmBinaryPath:files[name+'.wasm']
  },{
    baseOptions:{delegate:'CPU',modelAssetPath:files['hand_landmarker.task']},
    runningMode:'IMAGE',numHands:2,minHandDetectionConfidence:.42,minHandPresenceConfidence:.43
  });
  return {
    close:()=>model.close(),
    detect(frame){
      const r=model.detect(frame);
      return {multiHandLandmarks:r.landmarks,multiHandedness:r.handedness.map(([h])=>({
        index:h.index,label:h.categoryName,score:h.score
      }))};
    }
  };
}
if(typeof document==='undefined'){
  let detector;
  self.onmessage=async({data})=>{
    try{
      if(data.files){detector=await start(data.files);self.postMessage({ready:true})}
      else self.postMessage(detector.detect(data.frame));
    }catch(e){self.postMessage({error:String(e)})}
  };
}else window.startWinterHands=start;

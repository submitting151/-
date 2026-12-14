import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFileSync as read,writeFileSync as write,mkdirSync,readdirSync,copyFileSync,rmSync} from 'node:fs';
mkdirSync('public',{recursive:true});
const hands='node_modules/@mediapipe/hands/';
const vision='node_modules/@mediapipe/tasks-vision/wasm/';
// Let MediaPipe request just the selected WASM variant. Avoid expanding two
// builds and the model together in JS memory on a phone.
mkdirSync('public/hands',{recursive:true});
rmSync('public/hands.json',{force:true});
for(const name of readdirSync(hands)){
  if(!/\.(js|wasm|binarypb|data|tflite)$/.test(name)||name.endsWith('full.tflite'))continue;
  copyFileSync(hands+name,'public/hands/'+name);
}
for(const name of readdirSync(vision)){
  if(/^vision_wasm_(nosimd_)?internal\.(js|wasm)$/.test(name))copyFileSync(vision+name,'public/hands/'+name);
}
const model='public/hands/hand_landmarker.task';
const source='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const valid=b=>createHash('sha256').update(b).digest('hex')==='fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1';
let cached=false;
try{cached=valid(read(model))}catch(e){if(e.code!=='ENOENT')throw e}
if(!cached){
  for(let i=0;i<3;i++){
    try{
      const response=await fetch(source,{signal:AbortSignal.timeout(60000)});
      if(!response.ok)throw Error('Hand model download failed '+response.status);
      const bytes=Buffer.from(await response.arrayBuffer());
      if(!valid(bytes))throw Error('Unexpected hand model checksum');
      write(model,bytes);break;
    }catch(e){if(i===2)throw e}
  }
}
await build({entryPoints:['src/hand-cpu.js'],outfile:'public/hands/hand-cpu.js',bundle:true,minify:true,target:'es2022'});
write('public/index.html',read('src/template.html','utf8').replace('MODEL_DATA',read('winter-fir.glb.gz').toString('base64')));
write('public/credits.txt','three.js\n'+read('node_modules/three/LICENSE','utf8')+'\nMediaPipe Hands and MediaPipe Tasks Vision by Google, Apache-2.0\nhttps://github.com/google-ai-edge/mediapipe/blob/master/LICENSE\n');
await build({entryPoints:['src/winter-view.js'],outfile:'public/winter.js',bundle:true,minify:true,target:'es2022'});

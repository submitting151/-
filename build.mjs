import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,mkdirSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
mkdirSync('public',{recursive:true});
const hands='node_modules/@mediapipe/hands/';
const data={};
for(const name of readdirSync(hands)){
  if(!/\.(js|wasm|binarypb|data|tflite)$/.test(name)||name.endsWith('full.tflite'))continue;
  data[name]=gzipSync(read(hands+name)).toString('base64');
}
write('public/hands.json',JSON.stringify(data));
write('public/index.html',read('src/template.html','utf8').replace('MODEL_DATA',read('winter-fir.glb.gz').toString('base64')));
write('public/credits.txt','three.js\n'+read('node_modules/three/LICENSE','utf8')+'\nMediaPipe Hands by Google, Apache-2.0\nhttps://github.com/google-ai-edge/mediapipe/blob/master/LICENSE\n');
await build({entryPoints:['src/winter-view.js'],outfile:'public/winter.js',bundle:true,minify:true,target:'es2022'});

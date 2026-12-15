import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {polarNight} from './aurora.js';
import {sound,unlock,toggleSound} from './winter-sound.js';
import {giftStudio} from './gift-studio.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {createGuide} from './winter-guide.js';
import {phoneCamera} from './hand-camera.mjs';
import {createEffects} from './winter-effects.js';

const cfg=window.WINTER,host=document.querySelector('main'),note=document.querySelector('#note');
async function openForest(){
  document.addEventListener('pointerdown',unlock,{capture:true,once:true});
  document.addEventListener('keydown',unlock,{capture:true,once:true});
  document.querySelector('#audio-toggle').onclick=e=>{const on=toggleSound();e.target.textContent=on?'音效：开':'音效：关';e.target.setAttribute('aria-pressed',String(on))};
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  const nativeRatio=Math.min(devicePixelRatio,phoneCamera?1.25:1.65);
  renderer.setPixelRatio(nativeRatio);host.prepend(renderer.domElement);
  renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=.94; renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),fog=new T.Color(cfg.fog);
  scene.fog=new T.Fog(fog,9,35);
  const camera=new T.PerspectiveCamera(40,1,.08,130);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
  const env=pmrem.fromScene(room,.04);scene.environment=env.texture;scene.environmentIntensity=.25;
  room.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe5edff,0x8398a9,.68));
  function light(color,power,x,y,z){
    const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);return l;
  }
  const key=light(0xffdaaa,2.25,-5,7,6);key.castShadow=true;key.shadow.mapSize.setScalar(phoneCamera?512:1024);Object.assign(key.shadow.camera,{left:-4,right:4,top:5,bottom:-3,near:.1,far:25});key.shadow.normalBias=.015;key.shadow.bias=-.0003;light(0xa7ccff,2.5,4,6,-4);
  const night=polarNight(scene,cfg);
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
  const bloom=new UnrealBloomPass(new T.Vector2(1,1),cfg.bloom,.45,.95);composer.addPass(bloom);composer.addPass(new OutputPass());
  const antialias=new ShaderPass(FXAAShader);composer.addPass(antialias);
  const loader=new GLTFLoader();let model;
  async function show(buffer){
    const gltf=await loader.parseAsync(buffer,'');
    if(model){scene.remove(model);model.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose()})}
    model=gltf.scene;model.traverse(o=>{if(o.isMesh){if(/^(Snowfield|Snowcaps|Woodland)/.test(o.name))o.visible=false;o.receiveShadow=!/^Spruce/.test(o.name);o.castShadow=!/Snowfield|Woodland|Snowcaps/.test(o.name)}});scene.add(model);
  }
  const bytes=Uint8Array.from(atob(document.querySelector('#model').textContent.trim()),s=>s.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  await show(await new Response(stream).arrayBuffer());
  document.querySelector('#file').onchange=async e=>{
    if(!e.target.files.length)return;
    try{
      guide.exit();await show(await e.target.files[0].arrayBuffer());effects?.dispose();
      const compatible=model.children.some(o=>o.name.startsWith('Boughs'));
      effects=compatible?createEffects(scene,model):null;
      document.querySelector('#launch').hidden=!compatible;document.querySelector('#demo').hidden=!compatible;
      note.textContent='';
    }catch{note.textContent='这个文件无法作为 GLB 模型打开。'}
  };
  let seedFocus=0,angle=0,last=performance.now(),moving=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let twistDirection=1,snowUntil=0;
  let effects=createEffects(scene,model);
  let viewWidth,viewHeight;
  const pick=(x,y,gesture=false,marker)=>effects?.pick(x,y,camera,viewWidth,viewHeight,gesture,marker)??-1;
  const studio=giftStudio({pick,unhover:()=>effects?.unhover(),jump:n=>{if(effects)guide.preview(n)},beginTracking:()=>{if(effects)guide.startLive()},
    adjust:(key,v)=>{if(key==='bloom')bloom.strength=v;else if(effects)effects.prefs[key]=v}});
  const guide=createGuide({begin:t=>effects?.begin(t),exit:()=>effects?.exit(),stage:(n,t)=>effects?.stage(n,t),spread:(on,t)=>effects?.spread(on,t),frame:(t,p)=>effects?.frame(t,p)},{
    studio,twist(v){if(!effects?.twist(twistDirection*v))return false;sound("flip");return true},reverse(){twistDirection*=-1},snow(){snowUntil=performance.now()+700}
  });
  const toggle=document.querySelector('#orbit');
  function label(){toggle.textContent=moving?'暂停环绕':'继续环绕';toggle.setAttribute('aria-pressed',String(moving))}
  toggle.onclick=()=>{moving=!moving;label()};label();
  let grab=null,down=null;const canvas=renderer.domElement;
  canvas.onpointerdown=e=>{down=[e.clientX,e.clientY];grab=e.clientX;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(grab===null&&e.pointerType==='mouse'){const b=canvas.getBoundingClientRect();pick((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height)}if(grab!==null){angle-=(e.clientX-grab)*.007;grab=e.clientX}};
  canvas.onpointerleave=()=>effects?.unhover();
  canvas.onpointercancel=()=>{grab=down=null};
  canvas.onpointerup=e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<8){const b=canvas.getBoundingClientRect();studio.open(pick((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height))}grab=down=null};
  let needsPaint=true;
  function resize(){
    const w=viewWidth=host.clientWidth,h=viewHeight=host.clientHeight;
    needsPaint=true;renderer.setSize(w,h);composer.setSize(w,h);
    antialias.uniforms.resolution.value.set(1/renderer.domElement.width,1/renderer.domElement.height);
    camera.aspect=w/h;camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(.364,.252/camera.aspect)));camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);resize();note.textContent='';
  let slowFrames=0,limited=false,lastPaint=0;
  function adaptQuality(ms){
    if(!phoneCamera)return;
    const tracking=guide.tracking(),current=renderer.getPixelRatio();
    slowFrames=tracking&&ms>55?slowFrames+1:Math.max(0,slowFrames-1);
    limited=tracking&&(limited||slowFrames>=4);
    const ratio=!tracking?nativeRatio:slowFrames>=6?Math.min(current,.86):current;
    if(current===ratio)return;
    renderer.setPixelRatio(ratio);composer.setPixelRatio(ratio);resize();
  }
  renderer.setAnimationLoop(now=>{
    if(!studio.modal())adaptQuality(now-last);
    last=now;
    // Keep the camera and DOM pointer live even when the 3D scene is still.
    const aiming=phoneCamera&&guide.selecting();
    const skip=!needsPaint&&(studio.modal()||(aiming&&(limited||now-lastPaint<32)));
    const pixels=renderer.domElement.height;
    guide.frame(now,pixels,skip);
    if(skip)return;
    const dt=Math.min(.06,(now-lastPaint)/1000);lastPaint=now;needsPaint=false;
    if(moving&&grab===null&&!guide.isPaused()&&!effects?.isAimed())angle+=dt*2*Math.PI/cfg.orbitSeconds;
    const focus=effects?.nearSeed()||0;seedFocus+=(focus-seedFocus)*(1-Math.exp(-dt*4.8));
    const distance=T.MathUtils.lerp(cfg.distance,3.35,seedFocus);
    camera.position.set(Math.sin(angle)*distance,T.MathUtils.lerp(cfg.eye,.56,seedFocus),Math.cos(angle)*distance);
    camera.lookAt(0,T.MathUtils.lerp(cfg.target,.53,seedFocus),0);
    effects?.orbit(now/1000,dt,camera,guide.isPaused());
    studio.photos.update(effects?.gifts,camera);
    night(guide.isPaused()||still.matches?0:dt,pixels,now<snowUntil,effects?.surface,studio.params);
    composer.render();document.body.dataset.ready='true';
  });
}
openForest().catch(err=>{console.error(err);note.textContent='当前浏览器未能启动 3D 画面。可查看同目录的 render.png，或用支持 WebGL 2 的浏览器打开。'});



import {sound} from './winter-sound.js';
import {phoneCamera,createPhoneInput,previewPoint,checkLandmarks,cpuTracker,handLinks} from './hand-camera.mjs';
import {createWristTurn,createTreeHold} from './gift-gestures.mjs';
import {createHandCircle,readHands,identify,handHistory} from './hand-circle.mjs';
const $=s=>document.querySelector(s);
const instructions=[
  ['唤醒树苗','握起一只拳头，在一秒内张开手掌。'],
  ['让树生长','一手自然张开，另一手用食指轻画半圈，方向随意。'],
  ['点亮树顶星','两只手同时张开，掌心朝向镜头，保持约半秒。'],
  ['点亮串灯','用一只手伸出食指，再画一个小弧，点亮串灯。'],
  ['散开礼物','用一只手，五指分开，掌心朝向镜头，停留片刻让树化成星河。'],
  ['唤来雪橇','双手比心唤来雪橇。握拳收树，五指分开散礼物。四指并拢再转腕，翻转半圈。']
];
const durations=[2.45,4.15,5.61,7.94,2.86,1.2];
const pack=new Map();let assetsReady;
function locateFile(name){
  if(!$('#mp-data'))return new URL('/hands/'+name,location.href).href;
  if(!pack.has(name))throw Error('缺少识别资源 '+name);
  return pack.get(name);
}
function trackingAssets(){
  if(assetsReady)return assetsReady;
  assetsReady=(async()=>{
    if($('#mp-data')){
      const files=JSON.parse($(phoneCamera?'#mp-phone':'#mp-data').textContent);
      await Promise.all(Object.entries(files).map(async([name,str])=>{
        const bytes=Uint8Array.from(atob(str),s=>s.charCodeAt(0));
        const data=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        const type=name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':'application/octet-stream';
        pack.set(name,URL.createObjectURL(new Blob([data],{type})));
      }));
    }
    if(!phoneCamera)await new Promise((yes,no)=>{const s=document.createElement('script');s.src=locateFile('hands.js');s.onload=yes;s.onerror=no;document.head.append(s)});
  })().catch(e=>{assetsReady=null;throw e});
  return assetsReady;
}
export function createGuide(fx,extra){
  const guide=$('#guide'),video=$('#camera'),status=$('#cam-status'),bar=$('#hold');
  const box=$('#preview-box'),meter=$('#hand-count'),retry=$('#retry-camera');
  const phoneInput=phoneCamera?createPhoneInput():null;
  let input=null,padded=true,framingAt=0,lastSize='';
  if(phoneCamera){
    document.body.classList.add('phone-camera');
    instructions[0][1]='先让手腕和指尖入镜，再握拳、张开。';
  }
  const dots=Array.from({length:6},(_,i)=>{const e=document.createElement('i');$('#dots').append(e);return e});
  let active=false,auto=false,paused=false,step=0,clock=0,gate=0,lastWall=null;
  let cameraState='off',stream=null,tracker=null,epoch=0,pending=null,previous=[],lastVideo=-1;
  let videoCallback=null,lastVideoCallback=-Infinity,cadence=1/30,newFrame=false,capturedAt=0;
  let holdAt=null,fist=null,lastResult=0,firstFrame=false,showingTransition=false;
  let emptySince=null,resetDue=false,reacquired=false;
  const setStatus=s=>{if(status.textContent!==s)status.textContent=s};
  const confidence=v=>{bar.style.transform='scaleX('+Math.max(0,Math.min(1,v))+')'};
  function fireCircle(){
    if(!active||paused||clock<gate||![1,3].includes(step))return;
    studio.event('onCircle',{stage:step+1});window.dispatchEvent(new CustomEvent('onCircle',{detail:{stage:step+1}}));
  }
  const studio=extra.studio, circleOptions={onCircle:fireCircle,settings:studio.settings,report:d=>{
    studio.diagnose(d);setStatus(d.reason);
  }};
  const two=createHandCircle(circleOptions),one=createHandCircle({...circleOptions,requireAnchor:false});
  const wrist=createWristTurn((direction,angle)=>{
    if(!extra.twist(direction))return false;
    studio.event('half-turn',{degrees:180,wristDegrees:Math.round(angle*180/Math.PI)});
    return true;
  });
  window.addEventListener('onCircle',()=>{if(step===1||step===3)advance()});
  function clearRecognition(){
    previous=[];treeHold.reset();holdAt=null;fist=null;two.reset();one.reset();confidence(0);wrist.reset();
    studio.diagnose({});studio.clearAim();emptySince=null;reacquired=false;
  }
  const treeHold=createTreeHold();
  let isSpread=true,blockedUntil=0;
  const gather=$('#gather'),hints=$('#show-hints');
  function showGather(){
    gather.hidden=step<5;
    gather.textContent=isSpread?'握拳收树':'张掌散开';
    gather.disabled=paused||clock<blockedUntil;
  }
  function toggleTree(){
    if(!active||paused||studio.modal()||step<5||clock<blockedUntil)return;
    isSpread=!isSpread;treeHold.reset();blockedUntil=clock+2.86;
    fx.spread(isSpread,clock);studio.event(isSpread?'tree-scatter':'tree-gather');
    studio.clearAim();wrist.reset();sound(isSpread?'spread':'gather');
    setStatus(isSpread?'星河正在展开':'星光正在汇成圣诞树');showGather();
  }
  gather.onclick=toggleTree;
  function compact(on){
    guide.classList.toggle('compact',on);
    hints.textContent=on?'手势提示':'收起提示';
    hints.setAttribute('aria-expanded',String(!on));
  }
  hints.onclick=()=>compact(!guide.classList.contains('compact'));
  function ui(){
    if(step===6&&hints.hidden)compact(true);
    if(step!==6)compact(false);
    hints.hidden=step!==6;showGather();
    guide.hidden=!active;$('#launch').hidden=active;
    document.body.classList.toggle('guided',active);
    showingTransition=step>0&&step<6&&clock<gate;
    const i=showingTransition?step-1:step;
    $('#gesture-step').textContent=i===6?'冬夜已点亮':('第 '+(i+1)+' 幕 / 6');
    $('#gesture-title').textContent=i===6?'圣诞快乐':instructions[i][0];
    $('#instruction').textContent=showingTransition?['流星落入冰湖，涟漪中长出一株树苗。','星尘凝成树冠，礼物在冰面上等着你。','树顶星亮了，小鸟从天边飞来，两两结伴送礼。','灯带一圈圈亮起，小鸟正把礼物送上树梢。','小鸟展翅，树化成星河。食指对准一份礼物，光标亮起后轻点一下。'][i]:
      i===6?'握拳收树，五指分开散礼物，各停半秒。四指并拢再转腕翻转半圈。食指轻弯拆信。':instructions[i][1];
    $('#cue-icon').textContent=['✊ → 🖐','🖐　☝ ↻','🖐　🖐','☝ ↻','🖐','🫶','✧'][i];
    dots.forEach((d,n)=>{d.className=n<i?'done':n===i?'current':''});
    $('#next').hidden=step===6;$('#next').disabled=paused||clock<gate;
    $('#pause-guide').textContent=paused?'继续':'暂停';$('#pause-guide').hidden=step===6;
    $('#guide-mode').textContent=step===6?'已完成':auto?'自动演示':cameraState==='live'?'手势模式':cameraState==='loading'?'准备镜头':'手动体验';
    box.hidden=cameraState!=='live'&&!(phoneCamera&&cameraState==='loading'&&stream);
    retry.hidden=!phoneCamera||cameraState==='loading'||auto;
  }
  let landAt=null;
  function cue(n){if(n<=5){isSpread=true;blockedUntil=n===5?clock+2.86:0}landAt=n===1?clock+.65:null;sound([null,"fall","grow","star","lamps","spread","deer"][n])}
  function advance(){
    if(!active||paused||step>=6||clock<gate)return;
    ++step;cue(step);studio.event("scene",{stage:step});fx.stage(step,clock);gate=clock+durations[step-1];setStatus('已触发 · 正在展开');
    clearRecognition();ui();
    if(step===6){setStatus('可以继续选礼物，退出时关闭镜头。');ui()}
  }
  function stopCamera(){
    ++epoch;
    if(videoCallback!==null)video.cancelVideoFrameCallback?.(videoCallback);
    videoCallback=null;lastVideoCallback=-Infinity;cadence=1/30;newFrame=false;
    stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
    const oldTracker=tracker,job=pending;tracker=null;pending=null;
    if(oldTracker)Promise.resolve(job).catch(()=>{}).then(()=>oldTracker.close()).catch(()=>{});
    cameraState='off';studio.camera('off');firstFrame=false;lastVideo=-1;resetDue=false;
    input=null;lastSize='';padded=true;framingAt=0;meter.textContent='准备中';
    pen.clearRect(0,0,overlay.width,overlay.height);
  }
  function fallback(id,reason){
    if(id!==epoch||!active)return;
    stopCamera();auto=!phoneCamera;gate=Math.max(gate,clock+.55);
    setStatus(reason+(phoneCamera?'。可重试镜头或手动触发。':' · 已转为自动演示'));ui();
    if(phoneCamera)compact(false);
  }
  retry.onclick=()=>{
    if(!active||cameraState==='loading')return;
    stopCamera();clearRecognition();paused=false;auto=false;
    setStatus('正在重新开启前置镜头…');enableCamera();
  };
  function start(demo=false){
    const reuse=!demo&&cameraState==='live'&&stream?.active&&tracker;
    if(reuse){resetDue=true;studio.event('restart')}else stopCamera();
    landAt=null;active=true;auto=demo;paused=false;step=0;clock=0;gate=0;lastWall=null;
    clearRecognition();fx.begin(0);
    setStatus(demo?'自动播放中，可用按钮或数字键提前触发。':reuse?'握拳后张开，重新开始。':'请允许使用摄像头，画面只在此设备处理。');ui();
    if(!demo&&!reuse)enableCamera();
  }
  function exit(){studio.close();stopCamera();active=false;auto=false;paused=false;fx.exit();clearRecognition();ui()}
  async function enableCamera(){
    const id=epoch;cameraState='loading';studio.camera('loading');ui();
    const timeout=setTimeout(()=>fallback(id,stream?'手势模型加载超时':'镜头准备超时'),phoneCamera?50000:25000);
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('此浏览器无法访问镜头');
      const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:phoneCamera?480:360},frameRate:{ideal:30}},audio:false});
      if(epoch!==id){media.getTracks().forEach(t=>t.stop());return}
      stream=media;video.muted=true;video.playsInline=true;video.srcObject=stream;ui();
      await video.play();if(epoch!==id)return;
      configurePreview();setStatus('正在加载手势模型，首次开启请稍等…');await trackingAssets();
      if(epoch!==id)return;
      tracker=phoneCamera?cpuTracker(locateFile):new window.Hands({locateFile});
      if(!phoneCamera)tracker.setOptions({maxNumHands:2,modelComplexity:0,selfieMode:false,minDetectionConfidence:.42,minTrackingConfidence:.45});
      tracker.onResults(r=>{
        if(id!==epoch||resetDue)return;
        const now=performance.now()/1000;
        if(firstFrame&&now>lastResult&&now-lastResult<.8)cadence=.65*cadence+.35*(now-lastResult);
        firstFrame=true;lastResult=now;
        if(input&&(input.w!==video.videoWidth||input.h!==video.videoHeight))return;
        const checked=checkLandmarks(input?input.restore(r):r);
        checked.engine=tracker.engine||'hands';
        checked.processingMs=Math.round(now*1000-capturedAt);
        process(checked,lastResult);
      });
      pending=tracker.initialize();await pending;if(epoch!==id)return;
      pending=null;cameraState='live';studio.camera('live');lastResult=performance.now()/1000;
      if(video.requestVideoFrameCallback)videoCallback=video.requestVideoFrameCallback(function track(now){
        if(id!==epoch)return;
        lastVideoCallback=now/1000;
        videoCallback=video.requestVideoFrameCallback(track);
        trackLatest(true);
      });
      stream.getVideoTracks()[0].onended=()=>fallback(id,'镜头已断开');
      setStatus('请将手放入右上方预览框。');ui();
    }catch(e){fallback(id,e.name==='NotAllowedError'?'请在浏览器中允许摄像头':stream?'手势模型未能启动':'无法打开摄像头')}
    finally{clearTimeout(timeout)}
  }
  const overlay=$('#bones'),pen=overlay.getContext('2d');
  function configurePreview(){
    if(!phoneCamera||!video.videoWidth||!video.videoHeight)return;
    const w=video.videoWidth,h=video.videoHeight,size=w+'x'+h;
    if(size===lastSize)return;
    if(lastSize){clearRecognition();resetDue=true}
    lastSize=size;
    box.style.aspectRatio=w+' / '+h;
    box.style.width='min(30vw, 144px, '+(w/h*38)+'svh)';
    overlay.width=Math.round(300*w/Math.max(w,h));
    overlay.height=Math.round(300*h/Math.max(w,h));
  }
  function skeleton(hands,ar){
    const {width,height}=overlay;
    pen.clearRect(0,0,width,height);
    const xy=p=>{const q=previewPoint(p,ar,phoneCamera);return [q.x*width,q.y*height]};
    meter.textContent=hands.length?('识别到 '+hands.length+' 只手'):'寻找手掌';
    meter.classList.toggle('found',hands.length>0);
    for(const h of hands){
      pen.strokeStyle=h.open?'#ffdf96':'#8becd2';pen.fillStyle=pen.strokeStyle;pen.lineWidth=phoneCamera?3:1.7;
      pen.shadowColor='#07152c';pen.shadowBlur=phoneCamera?3:0;
      for(const [a,b] of handLinks){
        pen.beginPath();pen.moveTo(...xy(h.p[a]));pen.lineTo(...xy(h.p[b]));pen.stroke();
      }
      for(const p of h.p){pen.beginPath();pen.arc(...xy(p),2,0,Math.PI*2);pen.fill()}
    }
  }
  function process(result,t){
    const w=video.videoWidth,h=video.videoHeight;if(!w||!h)return;
    const hands=identify(readHands(result,w,h,phoneCamera),previous,t);previous=handHistory(hands,previous,t);skeleton(hands,w/h);
    for(const hand of hands)hand.cadence=cadence;
    const recordedStage=Math.min(step+1,6);
    try{
    if(paused||!active)return;
    if(!hands.length){
      emptySince??=t;
      if(phoneCamera&&t-emptySince>1.3&&t-framingAt>2){
        padded=!padded;framingAt=t;resetDue=true;reacquired=true;studio.event('refocus',{padded});
      }else if(!phoneCamera&&!reacquired&&t-emptySince>1.25){
        resetDue=true;reacquired=true;studio.event('tracker-reset',{stage:recordedStage});
      }
    }else{emptySince=null;reacquired=false}
    if(studio.modal()){
      treeHold.guard(t,.44,!!hands[0]?.open);holdAt=null;
      studio.aim(hands,w/h,t);wrist.reset();return;
    }
    const single=hands.length===1?hands[0]:null;
    if(step>=5&&studio.aim(hands,w/h,t)){
      treeHold.guard(t);holdAt=null;confidence(0);wrist.reset();
      if(!studio.modal())setStatus('食指轻弯或往前点一下，打开礼物。');
      return;
    }
    // Resolve tree commands before rotation, even during a wrist lock.
    if(step>=5){
      const progress=treeHold.update(clock>=blockedUntil?single:null,isSpread,t);
      if(progress){
        wrist.reset();holdAt=null;confidence(progress);
        const action=isSpread?'握拳收树':'张掌散开';
        meter.textContent=action+' '+Math.round(progress*100)+'%';
        setStatus(action+' · 保持不动，松手取消');
        if(progress>=1){toggleTree();confidence(0)}
        return;
      }
      confidence(0);
    }
    if(step>=2&&(step>=5||clock>=gate)){
      if(!single?.turnPalm)wrist.reset();
      else if(wrist.update(single,t)&&step>=4){
        holdAt=null;confidence(0);setStatus('四指并拢转腕 · 回正后可再次翻转');return;
      }
    }
    const both=hands.length===2&&hands.every(v=>v.open)&&Math.hypot(hands[0].palm.x-hands[1].palm.x,hands[0].palm.y-hands[1].palm.y)>(hands[0].len+hands[1].len)*.55;
    if(clock<gate){holdAt=null;setStatus('已识别 · 正在展开');return}
    if(phoneCamera&&!hands.length){
      holdAt=null;confidence(0);
      if(step===1||step===3)(step===1?two:one).feed([],t);
      setStatus(result.rejected?'手部位置异常，正在重新定位…':t-emptySince>2?'手往后移一点，露出手腕和指尖，尽量面向光源。':'请张开手掌，等预览里出现连线。');
      return;
    }
    setStatus(hands.length?'已看到 '+hands.length+' 只手':'将手移入方框，让镜头看清手腕和指尖。');
    if(step===0){
      const closed=hands.find(h=>h.fist);if(closed)fist={id:closed.id,t};
      if(fist&&t-fist.t<=(phoneCamera?1.65:1)){setStatus('已看到握拳，现在张开同一只手。');confidence(.5);if(hands.some(h=>h.id===fist.id&&h.open))advance()}
      else{confidence(0);if(phoneCamera&&hands.length)setStatus('看到手了，请握拳后再张开。')}
    }else if(step===1||step===3){
      const progress=(step===1?two:one).feed(hands,t);
      confidence(progress);
      if(!hands.length&&reacquired)setStatus('正在重新找手，请把手腕和指尖放进预览框。');
    }else if(step<6){
      const [a,b]=hands;
      const near=(i,ratio)=>a&&b&&a.visible(a.p[i])&&b.visible(b.p[i])&&
        Math.hypot(a.p[i].x-b.p[i].x,a.p[i].y-b.p[i].y)<ratio*(a.len+b.len)/2;
      const heart=step===5&&a&&b&&!a.open&&!b.open&&near(8,.63)&&near(4,.66)&&
        [a,b].every(v=>v.p[8].y<v.p[4].y-.16*v.len&&Math.hypot(v.p[8].x-v.p[4].x,v.p[8].y-v.p[4].y)>.35*v.len);
      const ok=step===5?heart:step===4?hands.some(hand=>hand.treeOpen):both;
      if(ok){
        holdAt??=t;const progress=(t-holdAt)/(step===4?.30:.45);confidence(progress);
        if(progress>=1)advance();
      }else{holdAt=null;confidence(0)}
    }
    if(hands.some(h=>h.p[0].y<h.palm.y&&h.visible(h.p[4])&&h.visible(h.tip)&&Math.hypot(h.tip.x-h.p[4].x,h.tip.y-h.p[4].y)<.32*h.len))extra.snow();
    }finally{studio.sample(result,t,w,h,recordedStage,hands)}
  }
  function pause(){if(!active||step===6)return;paused=!paused;clearRecognition();lastWall=null;ui()}
  $('#launch').onclick=()=>start();$('#demo').onclick=()=>start(true);$('#next').onclick=advance;
  $('#restart').onclick=()=>start(auto);$('#stop').onclick=exit;$('#pause-guide').onclick=pause;
  document.addEventListener('keydown',e=>{
    if(studio.modal()||e.target.closest('#lab')||!active||e.repeat||e.ctrlKey||e.altKey||e.metaKey||/INPUT|TEXTAREA/.test(e.target.tagName))return;
    if(e.code==='KeyG')toggleTree();
    if(e.code==='Space'){e.preventDefault();pause()}
    if(e.key.toLowerCase()==='r')start(auto);
    if(Number(e.key)===step+1)advance();
    if(e.key.toLowerCase()==='t')extra.twist(.45);
    if(e.key.toLowerCase()==='d')extra.reverse();
  });
  window.addEventListener('pagehide',exit);
  // Submit the most recent camera frame before the next 3D render. Never
  // queue stale frames behind a slow inference, including during a reset.
  function trackLatest(fresh=false){
    if(cameraState!=='live'||paused||document.hidden||video.readyState<2||
       !video.videoWidth||!video.videoHeight||(!fresh&&video.currentTime===lastVideo))return;
    if(pending){newFrame=true;return}
    newFrame=false;
    const id=epoch,current=tracker;
    lastVideo=video.currentTime;configurePreview();
    pending=Promise.resolve().then(async()=>{
      if(resetDue){resetDue=false;await current.reset()}
      if(id!==epoch)return;
      capturedAt=performance.now();
      input=phoneInput?phoneInput(video,padded,step>=5||studio.modal()):null;
      await current.send({image:input?.image??video});
    }).catch(()=>fallback(id,'手部追踪中断')).finally(()=>{
      if(id!==epoch)return;
      pending=null;
      if(newFrame)trackLatest(true);
    });
  }
  function frame(now,pixels,skipPaint=false){
    if(!active)return;
    const wall=now/1000;
    if(lastWall!==null&&!paused&&!studio.modal()&&!document.hidden)clock+=Math.max(0,wall-lastWall);
    if(landAt!==null&&clock>=landAt){sound("land");landAt=null}
    lastWall=wall;if(!skipPaint)fx.frame(clock,pixels);
    if(showingTransition&&clock>=gate){ui();setStatus(auto?'自动演示中':cameraState==='live'?'可以做下一个手势了。':'可按按钮触发下一幕。')}
    if(step>=5){
      if(gather.disabled&&!paused&&clock>=blockedUntil)setStatus(isSpread?'握拳可收回星光':'张开手掌可再次散开');
      gather.disabled=paused||clock<blockedUntil;
    }
    if(!paused&&!studio.modal()&&auto&&step<6&&clock>=gate+2)advance();
    $('#next').disabled=paused||clock<gate;
    if(cameraState==='live'&&!paused&&!document.hidden){
      if(wall-lastResult>(firstFrame?6:15)){fallback(epoch,'手部追踪无响应');return}
      if(wall-lastVideoCallback>.13)trackLatest();
    }else if(paused||document.hidden)lastResult=wall;
  }
  document.addEventListener('visibilitychange',()=>{lastWall=null;lastResult=performance.now()/1000;clearRecognition()});
  return {frame,exit,tracking:()=>cameraState==='live'&&!paused,startLive:()=>{if(cameraState==='off')start(false)},preview(n){
    if(!active)start(true);
    paused=false;auto=false;clearRecognition();step=n;isSpread=true;blockedUntil=0;cue(n);fx.stage(n,clock);gate=clock+durations[n-1];
    studio.event('preview',{stage:n});setStatus('调试预览 · 可重复播放');ui();
  },selecting:()=>active&&step>=5&&clock>=gate&&clock>=blockedUntil&&studio.aiming(),
    isPaused:()=>active&&paused||studio.modal()};
}


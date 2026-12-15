import {phoneCamera,previewPoint} from './hand-camera.mjs';
import {photoStars} from './photo-stars.js';
import {letters} from './public-letters.js';
import {sound} from './winter-sound.js';
import {easyCircle} from './hand-circle.mjs';
import {createIndexTap} from './gift-gestures.mjs';
const $=s=>document.querySelector(s);
// Captured before the renderer or camera inserts any runtime state.
const cleanPage=null;
const initial=['愿你回家的每一步，都有一盏灯等你。','愿你想见的人，恰好也在想念你。','把今年的小欢喜，藏进明年的第一场雪。','累了就歇一歇，冬天也有温柔的慢节奏。','愿你一直有把普通日子过成节日的兴致。'];
initial.push(...["愿冷风吹来的时候，手心正好捧着热茶。", "送你一场不用赶路的初雪。", "愿新年有好消息，也有慢慢读完一本书的下午。", "愿你每次推门回家，屋里都有暖意。", "把今天最亮的一颗星留给你。", "愿想说的话，能在喜欢的人面前安心说完。", "愿路上的小店，刚好有你爱吃的那一份。", "愿你的梦想有落脚处，也有起飞的风。", "祝你睡个好觉，醒来遇见晴天。", "愿明年的相册里，多几张笑到模糊的照片。", "愿你在陌生的城市，也能找到熟悉的味道。", "送你一个拥抱，留到最需要的时候拆开。", "愿你可以放心出发，也随时有人接你回家。", "愿今年所有认真的努力，都有温柔的回音。", "愿冬日的阳光，正好照到你的书桌。", "愿你的周末，有朋友、有热汤、有闲聊。", "今晚许的愿，替你用丝带系好了。", "愿下一次出发，有个靠窗的位置。", "把好运装进你的口袋，走到哪儿都带着。", "愿走散的问候，赶在新年以前抵达。", "愿你总有一点好奇，去敲一扇新的门。", "愿你在忙碌的日子里，也听得到自己的心声。", "愿每个普通清晨，都有值得期待的小事。", "愿你收到的温柔，比窗外的雪花还多。", "最后一份祝福，愿你一直做喜欢的自己。"]);
function download(data,type,name){
  const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function giftStudio({pick,unhover,adjust,jump,beginTracking}){
  const settings={...easyCircle},params={seed:1,radius:2.30,speed:.15,bloom:.34,snow:1,aurora:1,glitter:1};
  const photos=photoStars(open);
  const mailbox=letters(initial,cleanPage,download,open,photos.set);
  const dialog=$('#letter'),editor=$('#wish-editor'),cursor=$('#hand-dot');
  const focus=$('#gift-focus'),target={x:0,y:0,size:0};
  function pointCursor(x,y,state,reading=false){
    cursor.style.transform='translate3d('+x*100+'vw,'+y*100+(reading?'vh':'svh')+',0)';
    if(cursor.dataset.state!==state)cursor.dataset.state=state;
    if(cursor.hidden)cursor.hidden=false;
  }
  function markGift(on){
    if(!on){if(!focus.hidden)focus.hidden=true;return}
    focus.style.setProperty('--box',target.size+'px');
    focus.style.transform='translate3d('+target.x+'px,'+target.y+'px,0)';
    if(focus.hidden)focus.hidden=false;
  }
  const tap=createIndexTap();
  let openSince=null,opened=0,aimId=null;
  let lastSeen=-Infinity,aimPalm=null,palmCloseAt=null,lastOver=-Infinity;
  let armed=false,peakGap=0,gestureInfo=null;
  function resetPinch(){armed=false;peakGap=0;openSince=null;lastOver=-Infinity;palmCloseAt=null}
  function pinchEdge(gap){
    peakGap=Math.max(peakGap,gap);
    if(gap>.58)armed=true;
    // Require a genuine closing motion after every operation, including a short re-open.
    if(gap>.50||(!armed&&(peakGap<.43||peakGap-gap<.14)))return false;
    armed=false;peakGap=0;return true;
  }
  let recording=false,log=null,saved=false,lastDiag={},lastPaint=0,camera='off';
  const event=(type,detail={})=>{if(recording)log.events.push({ms:Math.round(performance.now()-log.origin),type,...detail})};
  function open(i,photo=false){
    if(i<0||dialog.open)return;
    clearAim();dialog.classList.toggle("memory",photo);mailbox.show(i);dialog.showModal();opened=performance.now();
    dialog.append(cursor);sound(photo?'land':'open');event(photo?'photo-view':'gift-open',{gift:i+1});
  }
  dialog.onclose=()=>{sound('close');$('#wtools').append(cursor);cursor.hidden=true;$('#close-wish').classList.remove('hand-over');clearAim();event('gift-close')};
  const closeButton=$('#close-wish');
  function clearAim(){
    tap.reset();markGift(false);
    cursor.hidden=true;aimId=null;aimPalm=null;lastSeen=-Infinity;
    gestureInfo=null;resetPinch();unhover();closeButton.classList.remove('hand-over');
  }
  function aim(hands,ar,t){
    const reading=dialog.open;
    if(reading&&!editor.hidden){clearAim();return true}
    if(reading&&performance.now()-opened>470&&hands.some(h=>h.treeOpen)){
      cursor.hidden=true;
      palmCloseAt??=t;
      if(t-palmCloseAt>.34){event('palm-close');dialog.close();palmCloseAt=null}
      return true;
    }
    palmCloseAt=null;
    const hand=hands.find(h=>h.id===aimId&&h.visible(h.tip))||
      hands.find(h=>h.visible(h.tip)&&!h.open);
    if(!hand||hands.length>1||(!reading&&(hand.steady||hand.treeFist||
        (!hand.aiming&&(hand.id!==aimId||t-lastSeen>.16))))){
      if(hands.length||t-lastSeen>.23)clearAim();
      return reading;
    }
    if(aimId!==hand.id&&(!aimPalm||t-lastSeen>.23||
       Math.hypot(aimPalm.x-hand.palm.x,aimPalm.y-hand.palm.y)>.95*hand.len))clearAim();
    aimId=hand.id;if(reading||hand.aiming)lastSeen=t;aimPalm=hand.palm;
    const {x,y}=previewPoint(hand.tip,ar,phoneCamera);
    if(reading){
      const gap=Math.hypot(hand.p[4].x-hand.tip.x,hand.p[4].y-hand.tip.y)/hand.len;
      const clicked=hand.visible(hand.p[4])&&pinchEdge(gap);
      gestureInfo={gapPalm:+gap.toFixed(3),armed,clicked,reading};
      const b=closeButton.getBoundingClientRect(),px=x*innerWidth,py=y*innerHeight;
      const over=px>=b.left-25&&px<=b.right+25&&py>=b.top-22&&py<=b.bottom+22;
      pointCursor(x,y,over?'ready':'free',true);
      closeButton.classList.toggle('hand-over',over);
      if(performance.now()-opened<200)return true;
      if(over){openSince??=t;lastOver=t}
      else if(t-lastOver>.13)openSince=null;
      if(clicked||(over&&t-openSince>=.26)){
        event('finger-close',{method:clicked?'pinch':'dwell'});dialog.close();
      }
      return true;
    }
    const photo=photos.hit(x,y,target);
    if(photo>=0)unhover();
    const hit=tap.update(hand,photo>=0?photo+100:pick(x,y,true,target),t);
    gestureInfo=hit?{...hit,gift:hit.gift%100+1,photo:hit.gift>=100,reading}:null;
    if(hit?.method){event('index-tap',gestureInfo);open(hit.gift%100,hit.gift>=100);return true}
    pointCursor(x,y,hit?.ready?'ready':hit?'target':'free');markGift(!!hit);
    return true;
  }
  $('#lab-open').onclick=()=>{
    const lab=$('#lab');lab.hidden=!lab.hidden;$('#lab-open').setAttribute('aria-expanded',String(!lab.hidden));
  };
  $('#difficulty').onchange=e=>{
    Object.assign(settings,e.target.value==='easy'?easyCircle:{angle:270,seconds:1.8,radius:1/3,coverage:.8,drift:.35});
    event('circle-settings',{settings:{...settings}});
  };
  const sliderSpecs=[['seed','幼苗大小',.6,1.8,.1],['radius','礼物散开范围',1.9,3,.05],['speed','礼物漂移速度',0,.40,.01],['bloom','辉光强度',0,.85,.01],['snow','雪片大小',.4,2,.05],['aurora','极光亮度',0,2,.05],['glitter','树冠星光',.38,1.7,.04]];
  for(const [k,text,min,max,step] of sliderSpecs){
    const label=document.createElement('label'),s=document.createElement('input'),out=document.createElement('output');
    label.textContent=text;s.type='range';s.min=min;s.max=max;s.step=step;s.value=params[k];out.value=s.value;
    s.oninput=()=>{params[k]=Number(s.value);out.value=s.value;adjust(k,params[k]);event('effect-setting',{key:k,value:params[k]})};
    label.append(s,out);$('#sliders').append(label);
  }
  $('#jump-now').onclick=()=>{jump(Number($('#jump').value));$('#lab-open').click()};
  function recUI(){
    $('#record').textContent=recording?'停止录制':log&&!saved?'继续录制':'开始录制';
    $('#save-json').disabled=!log?.frames.length;
    $('#rec-state').textContent=recording?(log.frames.length?'正在录制 · '+log.frames.length+' 帧':'等待摄像头关键点…'):log?.frames.length?'已记录 '+log.frames.length+' 帧，可导出。':'未录制';
  }
  function stopRecording(){if(recording){event('stop');recording=false;recUI()}}
  $('#record').onclick=()=>{
    if(recording){stopRecording();return}
    if(!log||saved)log={schema:'winter-gesture/v1',startedAt:new Date().toISOString(),origin:performance.now(),
      coordinates:'normalized unmirrored MediaPipe x,y,z; preview = mirrored '+(phoneCamera?'full frame':'center square'),settings:{...settings},effects:{...params},frames:[],events:[]};
    if(camera==='off')beginTracking();saved=false;recording=true;event('start');recUI();
  };
  $('#save-json').onclick=()=>{
    if(!log?.frames.length)return;stopRecording();const {origin,...file}=log;
    download(JSON.stringify(file),'application/json','冬夜手势-'+log.startedAt.replace(/[:.]/g,'-')+'.json');saved=true;
    $('#rec-state').textContent='已导出 '+log.frames.length+' 帧';$('#record').textContent='开始录制';
  };
  function sample(r,t,w,h,stage,ids){
    if(recording){
      log.frames.push({ms:Math.round(t*1000-log.origin),stage,input:[w,h],engine:r.engine,rejected:r.rejected,processingMs:r.processingMs,
        landmarks:(r.multiHandLandmarks||[]).map(hand=>hand.map(p=>[p.x,p.y,p.z??0].map(v=>+v.toFixed(5)))),
        pinch:stage===6&&gestureInfo?.reading?gestureInfo:null,
        tap:stage===6&&!gestureInfo?.reading?gestureInfo:null,
        handedness:r.multiHandedness||[],visibleHands:ids.map(v=>({id:v.id,inputIndex:v.inputIndex,open:v.open,index:v.trace})),circle:[2,4].includes(stage)?{...lastDiag}:null});
      if(log.frames.length>=24000)stopRecording();
    }
    if(t-lastPaint>.2){lastPaint=t;if(recording)recUI();
      $('#readout').textContent='可见手 '+ids.length+'　输入 '+w+' × '+h+'　'+r.engine+'\n识别用时 '+r.processingMs+' ms　'+
        ([2,4].includes(stage)?(lastDiag.reason||'等待画圈')+'　'+Math.round((lastDiag.progress||0)*100)+'%':'当前幕 '+stage);
    }
  }
  return {aim,open,photos,clearAim,settings,params,sample,event,modal:()=>dialog.open,aiming:()=>!cursor.hidden&&!dialog.open,diagnose:d=>{lastDiag=d},
    camera(state){camera=state;if(state==='off'){clearAim();stopRecording()}},close(){if(dialog.open)dialog.close();clearAim()}};
}

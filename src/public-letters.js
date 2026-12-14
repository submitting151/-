import {photoData} from './letter-photo.js';
const $=s=>document.querySelector(s);
const consent='所有人都能看到你的文字、署名和照片。请只发布你有权公开的内容。';
const readHint='点树旁的照片可直接读留言。你也可以写下自己的祝福。';
const root='/api/wishes';
function secret(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
}
async function api(path='',init={}){
  const r=await fetch(root+path,{cache:'no-store',signal:AbortSignal.timeout(26000),...init});
  const payload=await r.json();
  if(!r.ok)throw Error(payload.error||'网络繁忙，请稍后再试');
  return payload;
}
export function letters(initial,cleanPage,download,open,renderPhotos){
  const dialog=$('#letter'),hint=$('#wish-hint'),editor=$('#wish-editor'),author=$('#author'),picture=$('#wish-picture');
  const incoming=$('#letter-in'),remove=$('#delete-wish'),next=$('#next-letter'),publish=$('#save-wish');
  const empty=()=>initial.map(text=>({text,author:'',photo:''}));
  let cards=empty(),order=[],selected=0,latest=0,more=false,before=0,draft='',job=0,saving=false,poll=0,epoch=0;
  const keys=new Map(),slotKey=id=>'winter-erase-'+location.host+'-'+id;
  const getKey=id=>{try{return keys.get(id)||localStorage.getItem(slotKey(id))}catch{return keys.get(id)}};
  $('#edit-wish').hidden=$('#send-wish').hidden=true;
  publish.textContent='公开发布';$('#contribute').textContent='我也写一份';
  $('#write-new').textContent='写公开祝福';
  incoming.hidden=false;incoming.textContent='读留言';
  const status=$('#wall-status');
  function image(photo){
    picture.hidden=!photo;
    if(photo)picture.src=photo;else picture.removeAttribute('src');
    $('#attach').textContent=photo?'更换照片':'添加照片';$('#remove-photo').hidden=!photo;
  }
  function editing(on){
    job++;
    $('#compose').hidden=editor.hidden=publish.hidden=!on;
    $('#reading-buttons').hidden=on;
    $('#close-wish').textContent=on?'取消':'合上';
    $('#letter-name').textContent=on?'写一份公开祝福':'一封冬夜祝福';
    if(on){
      dialog.classList.remove('memory');
      $('#parcel').textContent='冬夜星河 · 公开留言';
      $('#wish-text').hidden=$('#signature').hidden=true;
      draft=editor.value=author.value='';image('');
      hint.textContent=consent;editor.focus();
    }
  }
  function show(i){
    editing(false);
    selected=i;
    const c=cards[i];
    dialog.classList.toggle('memory',!!c.photo);
    $('#parcel').textContent=c.id?'✦  星河留言  ·  '+c.id+'  ✦':'冬夜祝福  ·  '+(i+1);
    $('#signature').textContent='— '+c.author;$('#signature').hidden=!c.author;
    $('#wish-text').hidden=!c.text;$('#wish-text').textContent=c.text;
    image(c.photo);
    hint.textContent=readHint;
    remove.hidden=!c.id||!getKey(c.id);
    next.hidden=order.length<1||(order.length===1&&order[0]===i&&!more&&!before);
    next.textContent=order.indexOf(i)===order.length-1&&before&&!more?'回到最新':'下一封来信';
    dialog.scrollTop=0;
  }
  function apply(data,cursor){
    const nextCards=empty(),slots=[];
    for(const item of data.items){
      let i=(item.id-1)%30;
      while(nextCards[i].id)i=(i+1)%30;
      nextCards[i]={...item,photo:item.picture?root+'/'+item.id+'/photo':''};slots.push(i);
    }
    cards=nextCards;order=slots;more=data.more;before=cursor;latest=slots[0]??0;renderPhotos(cards);
    status.textContent=slots.length?'公开星河 · 点照片读留言':'公开星河 · 写下第一份祝福';
    incoming.hidden=!order.length;
  }
  async function refresh(cursor=0,manual=false){
    const seq=++epoch;
    try{
      const data=await api(cursor?'?before='+cursor:'');
      if(seq!==epoch||(!manual&&dialog.open))return false;
      apply(data,cursor);return true;
    }catch{
      status.textContent='留言同步中断，点此重试';
      if(manual)hint.textContent='同步失败，请稍后重试。';
      return false;
    }
  }
  status.onclick=()=>refresh();
  incoming.onclick=async()=>{if(order.length||await refresh())open(latest,true)};
  next.onclick=async()=>{
    if(saving)return;
    const n=order.indexOf(selected)+1;
    if(n<order.length){show(order[n]);return}
    if(more||before){
      const cursor=more?cards[order.at(-1)].id:0;
      if(!await refresh(cursor,true))return;
    }
    show(latest);
  };
  function compose(){
    if(!dialog.open)open(latest);
    editing(true);
  }
  $('#write-new').onclick=$('#contribute').onclick=compose;
  $('#close-wish').onclick=()=>{if(!saving)dialog.close()};
  dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault()});
  dialog.addEventListener('close',()=>{job++;busy(false);if(before)refresh()});
  $('#attach').onclick=()=>$('#photo-file').click();
  function busy(on){
    saving=on;
    for(const b of dialog.querySelectorAll('button,input,textarea'))b.disabled=on;
  }
  $('#photo-file').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    const rev=++job;busy(true);hint.textContent='正在压缩照片…';
    try{
      const photo=await photoData(f,1024);
      if(rev!==job)return;
      if(photo.length>540000)throw Error('large');
      draft=photo;image(photo);hint.textContent=consent;
    }catch{hint.textContent='请选择较小的 JPG、PNG 或 WebP 照片。'+consent}
    finally{busy(false)}
  };
  $('#remove-photo').onclick=()=>{draft='';image('');hint.textContent=consent};
  publish.onclick=async()=>{
    const text=editor.value.trim();
    if(saving)return;
    if(!text&&!draft){hint.textContent='请写一句祝福或选一张照片。'+consent;return}
    busy(true);hint.textContent='正在发布…';
    const key=secret(),name=author.value.trim();
    try{
      const {id}=await api('',{method:'POST',headers:{'Content-Type':'application/json','X-Wish-Key':key},
        body:JSON.stringify({text,photo:draft,author:name,public:true})});
      keys.set(id,key);
      let persisted=true;
      try{localStorage.setItem(slotKey(id),key)}catch{persisted=false}
      await refresh(0,true);
      const i=cards.findIndex(c=>c.id===id);
      if(i>=0)show(i);else dialog.close();
      hint.textContent=persisted?'已公开。你可以在这台设备的当前浏览器删除这条留言。':'已公开。当前浏览器无法保存删除凭证，请在关闭页面前确认。';
    }catch(e){hint.textContent=(e.message||'发布失败')+'。'+consent}finally{busy(false)}
  };
  remove.onclick=async()=>{
    const id=cards[selected].id;
    if(!id||saving||!confirm('从公开星河中删除这条留言和照片？'))return;
    busy(true);
    try{
      await api('/'+id,{method:'DELETE',headers:{'X-Wish-Key':getKey(id)}});
      keys.delete(id);try{localStorage.removeItem(slotKey(id))}catch{}
      await refresh(0,true);dialog.close();
    }catch(e){hint.textContent=e.message}finally{busy(false)}
  };
  refresh();
  setInterval(()=>{if(!document.hidden&&!dialog.open&&!saving)refresh()},20000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dialog.open)refresh()});
  return {show};
}

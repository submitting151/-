import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';
import {sensorFrame,previewPoint,checkLandmarks,handLinks} from './src/hand-camera.mjs';
import {readHands} from './src/hand-circle.mjs';
import {createIndexTap,createTreeHold,createWristTurn} from './src/gift-gestures.mjs';

test('reject diverging rectangles before drawing or triggering, then recover immediately',()=>{
  const valid=Array.from({length:21},()=>({x:.5,y:.5,z:0}));
  valid[0]={x:.5,y:.71,z:0};
  const runaway=valid.map((p,i)=>i===9?p:{x:-1500+i,y:300,z:500});
  const bad=checkLandmarks({multiHandLandmarks:[runaway,valid,valid]});
  assert.equal(bad.rejected,3);
  assert.deepEqual(bad.multiHandLandmarks,[]);
  const next=checkLandmarks({multiHandLandmarks:[runaway,valid],multiHandedness:['left','right']});
  assert.equal(next.rejected,1);
  assert.deepEqual(next.multiHandedness,['right']);
  assert.deepEqual(next.multiHandLandmarks,[valid]);
  assert.equal(checkLandmarks({multiHandLandmarks:[valid,valid]}).multiHandLandmarks.length,2);
  assert.equal(new Set(handLinks.flat()).size,21);
  for(const x of [Infinity,NaN,-4]){
    const hand=valid.slice();hand[8]={x,y:.4};
    assert.equal(checkLandmarks({multiHandLandmarks:[hand]}).rejected,1);
  }
});

function pose(extended,spread=1.5){
  const p=Array.from({length:21},()=>({x:.5,y:.5,z:0}));
  p[0].y=.65;
  for(const [k,off] of [-.04,0,.04,.08].entries()){
    const i=5+4*k;
    p[i].x+=off;p[i+1].y=.446;
    p[i+3].x+=off*spread;p[i+3].y=k<extended?.35:.55;
  }
  return {...readHands({multiHandLandmarks:[p]},480,480,true)[0],id:1};
}
test('selecting or bending an index and half-open palms cannot toggle the tree',()=>{
  const hold=createTreeHold(),fist=pose(0),open=pose(4);
  assert.ok(fist.treeFist&&open.treeOpen&&pose(1).aiming);
  for(const h of [pose(1),pose(2),pose(3),pose(4,1)]){
    assert.ok(!h.treeFist&&!h.treeOpen);
  }
  hold.guard(1);
  for(let i=0;i<11;i++)assert.ok(hold.update(fist,true,1+i*.06)<1);
  assert.equal(hold.update(fist,true,1.8),1);
  hold.reset();
  for(let k=0;k<9;k++)assert.ok(hold.update({...open,palm:{x:.5+k*.02,y:.5}},false,k*.07)<1);
  hold.reset();
  assert.ok(hold.update(open,false,3)<1&&hold.update(open,false,3.48)<1);
  assert.equal(hold.update(open,false,3.96),1);
  hold.guard(4,.26,true);
  for(let k=0;k<30;k++)assert.equal(hold.update(open,false,4.1+k*.06),0);
  hold.update(null,false,6);
  for(let k=0;k<9;k++)hold.update(open,false,6.1+k*.06);
  assert.equal(hold.update(open,false,6.7),1);
});
test('splayed fingers and fist override a tilted or locked wrist without requiring neutral',()=>{
  const hold=createTreeHold(),turns=[];
  const wrist=createWristTurn(s=>{turns.push(s);return true});
  const tilt=(hand,a)=>{
    const {palm,len}=hand;
    hand.p[0]={x:palm.x-Math.sin(a)*len,y:palm.y+Math.cos(a)*len};
    return hand;
  };
  assert.ok(pose(4,1).turnPalm);
  assert.equal(pose(4,1.02).turnPalm,false);
  for(const spread of [false,true]){
    wrist.reset();hold.reset();
    wrist.update(tilt(pose(4,1),0),0);
    assert.equal(wrist.update(tilt(pose(4,1),.26),.06),true);
    let progress;
    for(let k=0;k<14;k++){
      const t=.1+.04*k,h=tilt(pose(spread?0:4),Math.min(.29,k*.05));
      assert.equal(h.turnPalm,false);
      assert.equal(wrist.update(h,t),false);
      progress=hold.update(h,spread,t);
    }
    assert.equal(progress,1);
  }
  assert.deepEqual(turns,[1,1]);
});
test('a small bend or forward tap selects the aimed present without a dwell timer',()=>{
  const tap=createIndexTap(),h=pose(1);
  const sample=(t,dy=0,dz=0,target=3)=>tap.update({...h,tip:{...h.tip,y:h.tip.y+dy*h.len,z:dz*h.len}},target,t);
  for(const method of ['bend','poke']){
    sample(0);sample(.034);
    const hit=method==='bend'?sample(.068,.055,0,-1):sample(.068,0,-.08);
    assert.equal(hit.method,method);assert.equal(hit.gift,3);
  }
  sample(0);assert.equal(sample(.034,.07).method,'bend');
  sample(0);assert.equal(sample(.034,0,-.095).method,'poke');
  for(let k=0;k<50;k++)assert.equal(sample(k*.04,.016*Math.sin(k)).method,null);
});
test('one turn on a small consistent motion, no repeats while held',()=>{
  let n=0;const wrist=createWristTurn(()=>{n++;return true});
  const tilt=(a,t)=>wrist.update({id:1,steady:true,p:[{x:0,y:0}],palm:{x:Math.sin(a),y:-Math.cos(a)}},t);
  tilt(0,0);tilt(.074,.034);assert.ok(tilt(.17,.068));
  for(let i=1;i<=20;i++)assert.ok(tilt(.17,.068+i*.04));
  assert.equal(n,1);
  tilt(0,1);tilt(0,1.12);tilt(-.25,1.16);assert.equal(n,2);
});

test('phone detector padding round-trips across orientations, including fingertip depth',()=>{
  for(const [w,h] of [[360,640],[1280,720],[480,640]])for(const short of [true,false]){
    const f=sensorFrame(w,h,true,short);
    assert.equal(Math.max(f.width,f.height),short?352:480);
    const p={x:(.27*f.width+f.pad)/f.W,y:(.11*f.height+f.pad)/f.H,z:-.08*f.width/f.W};
    const restored=f.restore({multiHandLandmarks:[[p]]}).multiHandLandmarks[0][0];
    const tip=previewPoint({...restored,x:restored.x*w/h},w/h,true);
    assert.ok(Math.abs(tip.x-.73)<1e-6&&Math.abs(tip.y-.11)<1e-6&&Math.abs(restored.z+.08)<1e-6);
  }
});
test('a hand near the top of a portrait preview is visible on phone only',()=>{
  const hand=Array.from({length:21},()=>({x:.5,y:.19}));
  hand[0].y=.34;
  for(const i of [8,12,16,20]){hand[i-2].y=.14;hand[i].y=.06}
  const result={multiHandLandmarks:[hand]};
  assert.equal(readHands(result,360,640).length,0);
  assert.equal(readHands(result,360,640,true)[0].open,true);
  hand[9].y=-.01;
  assert.equal(readHands(result,360,640,true).length,0);
});

// Run the Worker's SQL against a fresh, in-memory SQLite database.
const db=new DatabaseSync(':memory:');
const DB={
  prepare(sql){
    const statement=(...params)=>({
      bind:statement,
      async run(){return {meta:db.prepare(sql).run(...params)}},
      async first(){return db.prepare(sql).get(...params)},
      async all(){return {results:db.prepare(sql).all(...params)}}
    });
    return statement();
  },
  batch(list){return Promise.all(list.map(s=>s.run()))}
};
const site='https://tree.example';
const key='a'.repeat(64);
const wish={author:'冬青',text:'愿星光照亮归途。',photo:'',public:true};
function request(method='GET',path='',data,secret=key,origin=site,ip='192.0.2.1'){
  return worker.fetch(new Request(site+'/api/wishes'+path,{
    method,headers:{Origin:origin,'X-Wish-Key':secret,'Content-Type':'application/json','CF-Connecting-IP':ip},
    body:JSON.stringify(data)
  }),{DB});
}
test('public consent, origin, photo format and size',async()=>{
  for(const change of [{public:false},{text:'  '},{photo:'data:text/html,hi'},{text:'x'.repeat(361)}]){
    assert.equal((await request('POST','',{...wish,...change})).status,400);
  }
  assert.equal((await request('POST','',wish,key,'https://other.example')).status,403);
  assert.equal((await request('POST','',{...wish,photo:'x'.repeat(550001)})).status,413);
});
test('a visitor can read but only a valid deletion key can erase a wish',async()=>{
  const posted=await request('POST','',wish);
  assert.equal(posted.status,201);
  const {id}=await posted.json();
  const {items}=await (await request()).json();
  assert.equal(items[0].text,wish.text);
  assert.equal(items[0].owner,undefined);
  assert.equal((await request('GET','/'+id+'/photo')).status,404);
  assert.equal((await request('DELETE','/'+id,undefined,'b'.repeat(64))).status,403);
  assert.equal((await request('DELETE','/'+id)).status,200);
  assert.deepEqual((await (await request()).json()).items,[]);
});
test('rate limit and page boundary',async()=>{
  const now=Date.now;
  Date.now=()=>180000;
  try{
    for(let i=0;i<32;i++){
      const ip='192.0.2.'+(10+Math.floor(i/8));
      assert.equal((await request('POST','',wish,key,site,ip)).status,201);
    }
    assert.equal((await request('POST','',wish,key,site,'192.0.2.10')).status,429);
    const first=await (await request()).json();
    assert.equal(first.items.length,30);
    assert.equal(first.more,true);
    const last=first.items.at(-1).id;
    const older=await (await request('GET','?before='+last)).json();
    assert.equal(older.items.length,2);
    assert.ok(older.items[0].id<last);
    assert.equal(older.more,false);
  }finally{Date.now=now}
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';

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

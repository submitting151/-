// Public guestbook. D1 is accessible only from this Worker.
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
const json=(value,status=200)=>Response.json(value,{headers,status});
const error=(message,status)=>json({error:message},status);
let initialized;
function ensure(db){
  if(!initialized)initialized=db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS wishes (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, author TEXT NOT NULL, owner TEXT NOT NULL, created INTEGER NOT NULL, photo TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS quota (key TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL)"),
    db.prepare("CREATE INDEX IF NOT EXISTS expires_at ON quota(expires)")
  ]).catch(e=>{initialized=null;throw e});
  return initialized;
}
async function hash(text){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
function jpeg(value){
  if(typeof value!=='string'||!value.startsWith('data:image/jpeg;base64,')||value.length>540000)return false;
  let s;
  try{s=atob(value.slice(23))}catch{return false}
  const byte=i=>s.charCodeAt(i),u16=i=>byte(i)*256+byte(i+1);
  if(u16(0)!==65496||u16(s.length-2)!==65497)return false;
  let i=2;
  while(i+9<s.length&&byte(i)===255){
    const type=byte(i+1),size=u16(i+2);
    if(size<2||i+2+size>s.length||type===225)return false;
    if(type===192||type===194)return size>=8&&u16(i+5)>0&&u16(i+7)>0&&Math.max(u16(i+5),u16(i+7))<=1440;
    i+=size+2;
  }
  return false;
}
async function api(req,url,db){
  const path=url.pathname;
  const match=/^\/api\/wishes\/(\d{1,15})(\/photo)?$/.exec(path);
  if(!match&&path!=='/api/wishes')return error('找不到这个地址',404);
  await ensure(db);
  if(req.method==='GET'&&!match){
    const before=Number(url.searchParams.get('before')||Number.MAX_SAFE_INTEGER);
    if(!Number.isSafeInteger(before)||before<1)return error('无效的页码',400);
    const {results}=await db.prepare('SELECT id,text,author,created,photo IS NOT NULL AS picture FROM wishes WHERE id < ? ORDER BY id DESC LIMIT 31').bind(before).all();
    return json({items:results.slice(0,30),more:results.length>30});
  }
  if(req.method==='GET'&&match?.[2]){
    const row=await db.prepare('SELECT photo FROM wishes WHERE id=?').bind(+match[1]).first();
    if(!row?.photo)return error('照片已移除',404);
    const bytes=Uint8Array.from(atob(row.photo),c=>c.charCodeAt(0));
    return new Response(bytes,{headers:{...headers,'Content-Type':'image/jpeg','Content-Security-Policy':"default-src 'none'; sandbox"}});
  }
  if(req.headers.get('Origin')!==url.origin)return error('请在本站操作',403);
  const secret=req.headers.get('X-Wish-Key')||'';
  if(!/^[0-9a-f]{64}$/.test(secret))return error('需要本机的留言凭证',403);
  const owner=await hash(secret);
  if(req.method==='DELETE'&&match&&!match[2]){
    const r=await db.prepare('DELETE FROM wishes WHERE id=? AND owner=?').bind(+match[1],owner).run();
    return r.meta.changes?json({removed:true}):error('只能删除自己发布的留言',403);
  }
  if(req.method!=='POST'||match)return error('不支持的请求',405);
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return error('格式错误',415);
  if(!req.body||Number(req.headers.get('content-length'))>550000)return error('内容过大',413);
  const reader=req.body.getReader(),decoder=new TextDecoder();
  let n=0,body='';
  for(;;){
    const {value,done}=await reader.read();if(done)break;
    if((n+=value.length)>550000){await reader.cancel();return error('内容过大',413)}
    body+=decoder.decode(value,{stream:true});
  }
  let item;try{item=JSON.parse(body+decoder.decode())}catch{return error('格式错误',400)}
  if(item?.public!==true||typeof item.text!=='string'||typeof item.author!=='string'||typeof item.photo!=='string')return error('请确认公开发布',400);
  const text=item.text.trim(),author=item.author.trim(),photo=item.photo;
  if(text.length>360||author.length>32||(!text&&!photo))return error('请检查留言和署名',400);
  if(photo&&!jpeg(photo))return error('照片无法处理，请换一张较小的照片',400);
  const now=Date.now(),bucket=Math.floor(now/60000);
  const code=await hash(bucket+'|'+(req.headers.get('CF-Connecting-IP')||'local'));
  const quota=await db.prepare('INSERT INTO quota(key,n,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET n=n+1 WHERE n<8 RETURNING n').bind(code,now+120000).first();
  if(!quota)return error('发布太频繁，请稍后再试',429);
  if(quota.n===1)await db.prepare('DELETE FROM quota WHERE expires < ?').bind(now).run();
  const row=await db.prepare('INSERT INTO wishes(text,author,created,owner,photo) VALUES(?,?,?,?,?) RETURNING id').bind(text,author,now,owner,photo?photo.slice(23):null).first();
  return json({id:row.id},201);
}
export default {
  async fetch(req,env){
    const url=new URL(req.url);
    if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(req);
    try{return await api(req,url,env.DB)}catch{return error('暂时无法连接祝福墙，请稍后再试',503)}
  }
};

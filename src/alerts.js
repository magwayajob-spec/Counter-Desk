// One device per pass to keep the scheduled task small. No paid queues or external messaging service.
import {buildPushHTTPRequest} from './webpush.js';
export const PUSH_SCHEMA=[
 'CREATE TABLE IF NOT EXISTS devices (endpoint TEXT PRIMARY KEY, uid INTEGER NOT NULL, sub TEXT NOT NULL, checked INTEGER DEFAULT 0, seen TEXT DEFAULT \'{}\')',
 'CREATE INDEX IF NOT EXISTS devices_uid ON devices(uid)',
 'CREATE INDEX IF NOT EXISTS devices_checked ON devices(checked)',
 'CREATE TABLE IF NOT EXISTS push_config (id INTEGER PRIMARY KEY, jwk TEXT NOT NULL)'
];
async function key(db){
 const get=()=>db.prepare('SELECT jwk FROM push_config WHERE id=1').first();
 let k=await get();
 if(!k){
   const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
   const value=await crypto.subtle.exportKey('jwk',pair.privateKey);
   await db.prepare('INSERT OR IGNORE INTO push_config(id,jwk) VALUES(1,?)').bind(JSON.stringify(value)).run();
   k=await get();
 }
 return JSON.parse(k.jwk);
}
const validEndpoint=s=>{
 try{
  const u=new URL(s);
  return s.length<2048 && u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
  ['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns2-par02p.notify.windows.com'].includes(u.hostname);
 }catch{return false}
};
export async function pushApi(db,id,path,method,body,json,fail){
 if(path==='/api/push/key'&&method==='GET'){
  const {x,y}=await key(db);return json({x,y});
 }
 if(path!=='/api/push/device'||method!=='POST')return fail(404,'unknown','Unknown request');
 const {subscription:s,remove}=await body();
 if(!s||!validEndpoint(s.endpoint))return fail(400,'endpoint','Unsupported notification service.');
 if(remove){
  await db.prepare('DELETE FROM devices WHERE uid=? AND endpoint=?').bind(id,s.endpoint).run();return json({ok:true});
 }
 if(!/^[\w-]{87}$/.test(s.keys?.p256dh)||!/^[\w-]{22}$/.test(s.keys?.auth))return fail(400,'invalid','Invalid subscription.');
 const record=JSON.stringify({endpoint:s.endpoint,keys:{p256dh:s.keys.p256dh,auth:s.keys.auth}});
 const r=await db.prepare(`INSERT INTO devices(endpoint,uid,sub)
 SELECT ?,?,? WHERE (SELECT count(*) FROM devices WHERE uid=?)<3 OR EXISTS(SELECT 1 FROM devices WHERE endpoint=? AND uid=?)
 ON CONFLICT(endpoint) DO UPDATE SET sub=excluded.sub WHERE devices.uid=excluded.uid`).bind(s.endpoint,id,record,id,s.endpoint,id).run();
 if(!r.meta.changes)return fail(409,'device','Device already registered elsewhere or three-device limit reached.');
 return json({ok:true});
}
export function evaluate(feed,alerts,seen,now=Date.now()){
 const date=feed?.asOf;
 if(!/^\d{4}-\d\d-\d\d$/.test(date))return null;
 const day=Date.parse(date+'T00:00:00+03:00');
 if(!Number.isFinite(day)||new Date(day+10800000).toISOString().slice(0,10)!==date||now<day||now-day>4*86400000||!feed.prices||!Array.isArray(alerts))return null;
 const next={},hits=[];
 for(const a of alerts.slice(0,50)){
  if(!a||!(/^[A-Z0-9.-]{1,14}$/).test(a.t)||!['above','below'].includes(a.dir)||!Number.isFinite(a.px)||a.px<=0)continue;
  const id=[a.t,a.dir,a.px].join(':'),p=feed.prices[a.t];
  if(id in next)continue;
  if(!Number.isFinite(p)||p<=0){if(seen[id])next[id]=true;continue}
  next[id]=a.dir==='above'?p>=a.px:p<=a.px;
  if(next[id]&&!seen[id])hits.push(a.t);
 }
 return {next,hits};
}
export async function monitor(env){
 const db=env.AUTH_DB;
 if(!db)return;
 const table=await db.prepare("SELECT name FROM sqlite_master WHERE name='devices'").first();
 if(!table)return;
 const device=await db.prepare('SELECT * FROM devices ORDER BY checked LIMIT 1').first();
 if(!device)return;
 const now=Date.now();
 const won=await db.prepare('UPDATE devices SET checked=? WHERE endpoint=? AND checked=?').bind(now,device.endpoint,device.checked).run();
 if(!won.meta.changes)return;
 const remote=env.CLOSING_PRICES_URL;
 const request=new Request(remote||'https://desk.invalid/closing-prices.json',{redirect:'error'});
 if(!request.url.startsWith('https://'))return;
 const response=remote?await fetch(request,{signal:AbortSignal.timeout(8000)}):await env.ASSETS.fetch(request);
 if(!response.ok)return;
 const feed=await response.json();
 if(!feed?.asOf)return;
 const row=await db.prepare("SELECT json_extract(data,'$.ext.alerts') AS alerts FROM desks WHERE user_id=?").bind(device.uid).first();
 const result=evaluate(feed,JSON.parse(row?.alerts||'[]'),JSON.parse(device.seen),now);
 if(!result)return;
 const {next,hits}=result;
 if(hits.length){
  const subscription=JSON.parse(device.sub);
  if(!validEndpoint(subscription.endpoint))return;
  const {headers,body,endpoint}=await buildPushHTTPRequest({
   privateJWK:await key(db),subscription,message:{
    adminContact:'mailto:counterdesk.support@gmail.com',
    payload:{title:'Counter Desk · closing price',body:hits.slice(0,5).join(', ')+(hits.length>5?' and more':'')+' reached a saved target on '+feed.asOf+'. Check the latest quote.'},
    options:{ttl:21600}
   }});
  const r=await fetch(endpoint,{method:'POST',headers,body,redirect:'manual'});
  if([404,410].includes(r.status)){await db.prepare('DELETE FROM devices WHERE endpoint=? AND uid=?').bind(endpoint,device.uid).run();return}
  if(!r.ok){console.warn('Push deferred',r.status);return}
 }
 if(JSON.stringify(next)!==device.seen)await db.prepare('UPDATE devices SET seen=? WHERE uid=? AND endpoint=?').bind(JSON.stringify(next),device.uid,device.endpoint).run();
}

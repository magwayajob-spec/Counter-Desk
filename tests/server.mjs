// Local only. SQLite stand-in for the D1 binding, isolated from any deployed account.
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import worker from '../src/index.js';
export function database(){
 const sql=new DatabaseSync(':memory:');
 return {prepare(q){
  const st=()=>sql.prepare(q);let args=[];
  return {bind(...a){args=a;return this},first:()=>st().get(...args),run(){const r=st().run(...args);return {meta:{changes:r.changes,last_row_id:r.lastInsertRowid}}}};
 },batch:async a=>a.map(q=>q.run())};
}
const env={AUTH_DB:database(),ASSETS:{async fetch(r){
 let file=new URL(r.url).pathname;
 if(file.endsWith('/'))file+='index.html';
 if(['/app/terms','/app/privacy'].includes(file))file+='.html';
 if(file.includes('..'))return new Response('',{status:404});
 try{
  const data=await readFile(new URL('../public'+file,import.meta.url));
  return new Response(data,{headers:{'Content-Type':({js:'text/javascript',css:'text/css',html:'text/html',webmanifest:'application/manifest+json',png:'image/png'})[file.split('.').pop()]||'application/json'}});
 }catch{return new Response('',{status:404})}
}}};
if(import.meta.main)createServer(async(req,res)=>{
 try{
  const body=[];for await(const c of req)body.push(c);
  const r=new Request('http://127.0.0.1:8765'+req.url,{method:req.method,headers:req.headers,body:body.length?Buffer.concat(body):undefined});
  const reply=await worker.fetch(r,env);
  res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(Buffer.from(await reply.arrayBuffer()));
 }catch(e){console.error(e);res.writeHead(500);res.end()}
}).listen(8765,'127.0.0.1');

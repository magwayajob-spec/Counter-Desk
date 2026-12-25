import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=file=>fs.readFileSync(new URL(file,import.meta.url),'utf8');
const ctx=vm.createContext({});
for(const f of ['directory','portfolio','scoring','risk','validation']){
 vm.runInContext(read('../public/app/js/'+f+'.js'),ctx);
}
const data=JSON.parse(read('./history.json'));
vm.runInContext("DB.rf=11.4095;function fmt(x,dp){return x.toFixed(dp)}",ctx);
for(const [t,price,o_pe,o_yld,o_roe,npl,cti,nim,g] of data){
 // Normalize EPS levels to reproduce reported growth. Published multiples override levels.
 Object.assign(ctx.d(t),{price,o_pe,o_yld,o_roe,npl,cti,nim,epsPrev:100,eps:100+g});
}
const results=data.map(r=>{
 const t=r[0],v=ctx.verdict(t);
 return {ticker:t,score:+v.score.toFixed(2),low:+v.lo.toFixed(1),high:+v.hi.toFixed(1),status:v.spread>14?'Too little to call':ctx.band(v.score).t,priceReturn:r.at(-1)};
}).sort((a,b)=>b.score-a.score);
const rank=[...results].sort((a,b)=>b.priceReturn-a.priceReturn);
const count=results.length;
const rho=1-6*results.reduce((a,r,i)=>a+(i-rank.indexOf(r))**2,0)/(count*(count**2-1));
console.table(results);
console.log('Spearman rank correlation:',rho.toFixed(3),'Usable calls:',results.filter(x=>x.status!=='Too little to call').length);
assert(results.every(r=>r.low<=r.score&&r.score<=r.high));
for(const [v,i] of [[75,1],[74.99,2],[61,2],[60.99,3],[46,3],[45.99,4],[31,4],[30.99,5]])assert.equal(ctx.band(v).i,i);
vm.runInContext("DB.hold={GLD:{sh:2},SCOM:{sh:10}};d('GLD').price=5;d('SCOM').price=20;DB.macro.usd=130;DB.macro.asOf=new Date().toISOString().slice(0,10)",ctx);
assert.equal(ctx.book().total,1500);
assert.equal(ctx.book().rows[0].val,1300);
vm.runInContext("DB.macro.u.usd=1",ctx);assert.equal(ctx.book().total,200);
vm.runInContext("DB.macro.u={};DB.macro.asOf='2000-01-01'",ctx);assert.equal(ctx.book().total,200);
vm.runInContext("DB.macro.usd=null",ctx);assert.equal(ctx.book().missing.length,1);
console.log('FX and threshold checks passed');

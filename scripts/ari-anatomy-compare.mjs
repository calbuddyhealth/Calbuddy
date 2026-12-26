import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
for(const name of ['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime','crawl','anatomy'])await import('../js/ari-'+name+'.js');
const [file,n="12",env="stable",order="49,fixed,50"]=process.argv.slice(2);
const seed=JSON.parse(fs.readFileSync(file)).live.state;
const A=AriAnatomy,B=AriMorphogenesis,R=AriLifeRuntime;
assert.ok(Number.isInteger(+n)&&+n>=6&&+n<=256&&['stable','scarcity','shift'].includes(env));
const rows={},endpoints={};
for(const arm of order.split(',')){
  assert.ok(['49','50','fixed','slip'].includes(arm));
  const trial=arm==='49'?AriCrawl.create():A.create({enabled:arm!=='fixed',gripScale:arm==='slip'?0:1});
  let s=structuredClone(seed),shaped=0;
  const h={harvest:0,cost:0,gaps:0},edits=[],digest=createHash('sha256'),cpu=process.cpuUsage();
  for(let i=0;i<+n;i++){
    if(i===4&&env!=='stable')s=R.challenge(s,env,s.updatedAt);
    const r=trial.step(s);s=r.next;A.record(h,s);
    if(r.sample.lengths)shaped++;
    if(r.edit)edits.push([i+1,...r.edit.pair.map(x=>x.i)]);
    if(arm==='slip')assert.ok(!r.edit&&!r.sample.d);
    assert.ok(s.energy>=0&&s.energy<=1&&B.inspect(s.live.body).n<=s.live.body.limit);
    digest.update(JSON.stringify(s));
  }
  const used=process.cpuUsage(cpu);
  endpoints[arm]=B.geometry(s.live.body).p;
  rows[arm]={shaped,...A.summary(seed,s,h),edits,digest:digest.digest('hex'),cpu:(used.user+used.system)/1e6,bytes:Buffer.byteLength(JSON.stringify(s))};
  console.log(JSON.stringify({arm,n:+n,env,tick:seed.tick,...rows[arm]}));
}
if(rows[49]&&rows[50]){
  const ids=new Set(rows[50].edits.flatMap(e=>e.slice(1)));
  const retained=rows.fixed?[...ids].filter(i=>endpoints.fixed[i]&&endpoints[50][i]&&JSON.stringify(endpoints.fixed[i])!==JSON.stringify(endpoints[50][i])):null;
  const choice=rows.fixed?['49','fixed','50'][A.choose(rows[49],rows.fixed,rows[50],retained.length)]:null;
  console.log(JSON.stringify({regressions:A.review(rows[49],rows[50]),retained,choice}));
}

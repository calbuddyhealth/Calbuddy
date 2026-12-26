import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const production=process.argv[5]==='40';
const core=production?pathToFileURL(resolve(process.argv[6],'js')+'/'):new URL('../js/',import.meta.url);
for(const name of ['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime'])await import(new URL('ari-'+name+'.js',core));
for(const name of ['crawl','anatomy','research-seeds','elite','research'])await import('../js/ari-'+name+'.js');
const [file,n='12',env='stable',order='49,spacing,50,sns,speed,hybrid,elite']=process.argv.slice(2);
assert.ok(Number.isInteger(+n)&&+n>=6&&+n<=256&&['stable','scarcity','shift'].includes(env));
const seed=JSON.parse(fs.readFileSync(file)).live.state;
const A=AriAnatomy,B=AriMorphogenesis,R=AriLifeRuntime,rows={};
for(const arm of order.split(',')){
  let s=structuredClone(seed);
  const trial=production?{step:state=>({next:R.step(state,{improvements:null})})}:AriResearch.create(arm==='slip'?'elite':arm,arm==='slip'?0:1);
  const h={harvest:0,cost:0,gaps:0},digest=createHash('sha256'),cpu=process.cpuUsage();
  for(let i=0;i<+n;i++){
    if(i===4&&env!=='stable')s=R.challenge(s,env,s.updatedAt);
    const r=trial.step(s);s=r.next;A.record(h,s);
    if(!production&&(!r.sample.moving||arm==='slip'))assert.equal(r.sample.d,0);
    assert.ok(s.energy>=0&&s.energy<=1&&B.inspect(s.live.body).n<=s.live.body.limit);
    digest.update(JSON.stringify(s));
  }
  const used=process.cpuUsage(cpu);
  rows[arm]={...A.summary(seed,s,h),digest:digest.digest('hex'),cpu:(used.user+used.system)/1e6,bytes:Buffer.byteLength(JSON.stringify(s))};
  console.log(JSON.stringify({arm,n:+n,env,tick:seed.tick,...rows[arm]}));
}

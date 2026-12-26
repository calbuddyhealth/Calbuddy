import fs from 'node:fs';
import assert from 'node:assert/strict';
for(const name of ['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime','crawl'])await import('../js/ari-'+name+'.js');
const [file,n="24",env="stable",...arms]=process.argv.slice(2);
const seed=JSON.parse(fs.readFileSync(file)).live.state;
const R=AriLifeRuntime,B=AriMorphogenesis;
assert.ok(Number.isInteger(+n)&&+n>0&&+n<=512&&['stable','scarcity','shift'].includes(env));
for(const arm of arms.length?arms:['motor','crawl','slip']){
  assert.ok(['motor','crawl','slip'].includes(arm));
  const controller=AriCrawl.create({gripScale:arm==='slip'?0:1});
  let s=structuredClone(seed),harvest=0,gaps=0,active=0,sample;
  const cpu=process.cpuUsage();
  for(let i=0;i<+n;i++){
    if(i===4&&env!=='stable')s=R.challenge(s,env,s.updatedAt);
    if(arm==='motor')s=R.step(s,{improvements:{...R.economicsPolicy(s),protectMotor:true}});
    else {
      const r=controller.step(s);s=r.next;sample=r.sample;
      if(!sample.moving||arm==='slip')assert.equal(sample.d,0);
      assert.equal(sample.d,s.live.body?B.inspect(s.live.body).lastDistance:NaN);
      if(process.env.DEBUG_CRAWL)console.error(i,sample.muscles,sample.work,Math.max(...sample.frames.flatMap(f=>f.strain)),sample.d,sample.progress);
    }
    const f=B.capabilities(s.live.body);
    assert.ok(s.energy>=0&&s.energy<=1&&f.n<=s.live.body.limit);
    if(s.live.lastChoice!==4){active++;if(!f.cns.coverage)gaps++;}
    harvest+=s.live.lastHarvest;
  }
  const used=process.cpuUsage(cpu),l=s.live,f=B.inspect(l.body);
  console.log(JSON.stringify({arm,n:+n,env,tick:seed.tick,active,gaps,distance:l.nav.distance-seed.live.nav.distance,progress:l.nav.progress-seed.live.nav.progress,harvest,stock:s.energy+l.reserve,cells:f.n,muscle:f.integratedMuscle,counts:sample?.counts,cpu:(used.user+used.system)/1e6}));
}

// Read-only replay. No API, shared DB or credentials.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {sharedStep} from '../server/ari-shared-gait.js';
import '../js/ari-anatomy.js';
const [file,count='12',env='stable',order='51,52']=process.argv.slice(2);
assert.ok(Number.isInteger(+count)&&+count>0&&+count<=256&&['stable','scarcity','shift'].includes(env));
const seed=JSON.parse(fs.readFileSync(file)).live.state;
for(const mode of order.split(',')){
  assert.ok(['51','52'].includes(mode));
  let s=structuredClone(seed);
  const h={harvest:0,cost:0,gaps:0},cpu=process.cpuUsage();
  for(let i=0;i<+count;i++){
    if(i===4&&env!=='stable')s=AriLifeRuntime.challenge(s,env,s.updatedAt);
    const prev=s;
    s=sharedStep(s,{profit:mode==='52'});
    assert.equal(s.tick,prev.tick+1);assert.equal(s.seed,seed.seed);
    assert.ok(s.energy>=0&&s.energy<=1&&AriMorphogenesis.inspect(s.live.body).n<=s.live.body.limit);
    if(prev.live.remaining)assert.ok(!s.live.gait51?.last);
    AriAnatomy.record(h,s);
  }
  const used=process.cpuUsage(cpu);
  console.log(JSON.stringify({mode,env,count:+count,trips:s.live.profit52?.trips,gains:s.live.profit52?.gains,uses:(s.live.gait51?.uses||0)-(seed.live.gait51?.uses||0),...AriAnatomy.summary(seed,s,h),cpu:(used.user+used.system)/1e6}));
}

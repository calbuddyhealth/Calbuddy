import fs from 'node:fs';
import assert from 'node:assert/strict';
import {sharedStep} from '../server/ari-shared-gait.js';
import '../js/ari-anatomy.js';
import '../js/ari-cell-body.js';
const [file,steps='12',env='stable',arm='body']=process.argv.slice(2);
assert.ok(['body','base','live'].includes(arm)&&['stable','motor','scarcity','shift'].includes(env)&&Number.isInteger(+steps)&&+steps>0&&+steps<=256);
const original=JSON.parse(fs.readFileSync(file)).live.state;
const B=AriMorphogenesis,L=AriLifeRuntime;
let s=arm==="base"||arm==="live"&&original.live.body.unified===2?structuredClone(original):AriCellBody.develop(original);
if(arm==='live')s.live.body.unified=2;
let fatigueSum=0,peak=0;
const start=s,h={harvest:0,cost:0,gaps:0};
const report=()=>{const f=B.inspect(s.live.body);return {...AriAnatomy.summary(start,s,h),motor:f.motorReach,tissue:f.tissues,work:f.work,fatigue:s.live.fatigue}};
console.log(JSON.stringify(report()));
const cpu=process.cpuUsage();
for(let i=0;i<+steps;i++){
  if(i===4&&env!=='stable')s=env==='motor'?{...s,live:{...s.live,body:B.isolate(s.live.body,7)}}:L.challenge(s,env,s.updatedAt);
  const prev=s;s=sharedStep(s);
  if(env==="motor"&&i>=4&&i<16){assert.equal(s.live.nav.distance,prev.live.nav.distance);assert.equal(B.inspect(s.live.body).work,0);}
  assert.equal(s.seed,original.seed);assert.equal(s.tick,prev.tick+1);
  assert.equal(B.inspect(B.hydrate(s.live.body)).n,B.inspect(s.live.body).n);
  fatigueSum+=s.live.fatigue;peak=Math.max(peak,s.live.fatigue);
  AriAnatomy.record(h,s);
}
const time=process.cpuUsage(cpu);
console.log(JSON.stringify({arm,steps,env,...report(),meanFatigue:fatigueSum/steps,peak,cpu:(time.user+time.system)/1e6}));

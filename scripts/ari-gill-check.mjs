import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [file,dir,env='stable',steps='16',arm='59']=process.argv.slice(2);
const moduleAt=path=>import(pathToFileURL(dir+'/'+path));
const {sharedStep}=await moduleAt('server/ari-shared-gait.js');
const {enableGills}=await moduleAt('server/ari-live-body.js');
const {packState,unpackState,storageBytes}=await moduleAt('server/ari-body-storage.js');
await moduleAt('js/ari-anatomy.js');
const original=JSON.parse(fs.readFileSync(file)).live.state;
assert.equal(original.live.body.skinRelease,55);
assert.ok(!original.live.body.gills);
const B=AriMorphogenesis,L=AriLifeRuntime;
let s=arm==='59'?enableGills(original):original;
if(arm==='59')assert.equal(s.live.body.limit,5000);
const hash=createHash('sha256');
let bytes=0,exported=0,pumpCost=0;
let fatigueSum=0,peak=0;
const start=s,h={harvest:0,cost:0,gaps:0};
const report=()=>{const f=B.inspect(s.live.body);return {...AriAnatomy.summary(start,s,h),coverage:f.skin.coverage,connected:f.skin.largestGroup,coated:f.skin.coatedCells,permeability:f.skin.meanPermeability,motor:f.motorReach,tissue:f.tissues,work:f.work,fatigue:s.live.fatigue}};
console.log(JSON.stringify(report()));
const cpu=process.cpuUsage();
for(let i=0;i<+steps;i++){
  if(i===4&&env!=='stable')s=env==='motor'?{...s,live:{...s.live,body:B.isolate(s.live.body,7)}}:L.challenge(s,env,s.updatedAt);
  const prev=s;s=sharedStep(s);
  if(s.live.body.gills){exported+=s.live.body.gills[2];pumpCost+=s.live.body.gills[3];}
  const snapshot=packState(s);bytes+=storageBytes(snapshot);assert.deepEqual(unpackState(snapshot),JSON.parse(JSON.stringify(s)));
  const body={...s.live.body};delete body.face;delete body.anchors;delete body.axolotl;delete body.limit;
  hash.update(JSON.stringify({...s,live:{...s.live,body}}));
  if(env==="motor"&&i>=4&&i<16){assert.equal(s.live.nav.distance,prev.live.nav.distance);assert.equal(B.inspect(s.live.body).work,0);if(arm==="59")assert.deepEqual(s.live.body.gills.slice(1),Array(9).fill(0));}
  assert.equal(s.seed,original.seed);assert.equal(s.tick,prev.tick+1);
  assert.equal(B.inspect(B.hydrate(s.live.body)).n,B.inspect(s.live.body).n);
  fatigueSum+=s.live.fatigue;peak=Math.max(peak,s.live.fatigue);
  AriAnatomy.record(h,s);
}
const time=process.cpuUsage(cpu);
console.log(JSON.stringify({arm,steps,env,exported,pumpCost,digest:hash.digest("hex"),avgBytes:bytes/steps,...report(),meanFatigue:fatigueSum/steps,peak,cpu:(time.user+time.system)/1e6}));

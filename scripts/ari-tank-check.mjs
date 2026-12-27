import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [file,dir,env='stable',steps='16',arm='66']=process.argv.slice(2);
const moduleAt=path=>import(pathToFileURL(dir+'/'+path));
const {sharedStep}=await moduleAt('server/ari-shared-gait.js');
const {enableTank}=await moduleAt('server/ari-live-body.js');
const {packState,unpackState,storageBytes}=await moduleAt('server/ari-body-storage.js');
await moduleAt('js/ari-anatomy.js');
const original=JSON.parse(fs.readFileSync(file)).live.state;
assert.equal(original.live.body.skinRelease,55);
assert.ok(!original.live.body.tank);
const B=AriMorphogenesis,L=AriLifeRuntime;
let s=arm==='66'?enableTank(original):original;
if(arm==='66')assert.equal(s.live.body.limit,5000);
const hash=createHash('sha256');
let bound=0,active=0;let swims=0,walks=0,oxygen=0;let bytes=0,exported=0,pumpCost=0;
let fatigueSum=0,peak=0;
const start=s,h={harvest:0,cost:0,gaps:0};
const report=()=>{const f=B.inspect(s.live.body);return {...AriAnatomy.summary(start,s,h),coverage:f.skin.coverage,connected:f.skin.largestGroup,coated:f.skin.coatedCells,permeability:f.skin.meanPermeability,motor:f.motorReach,tissue:f.tissues,work:f.work,fatigue:s.live.fatigue}};
console.log(JSON.stringify(report()));
const cpu=process.cpuUsage();
for(let i=0;i<+steps;i++){
  if(i===4&&env!=='stable')s=env==='motor'?{...s,live:{...s.live,body:B.isolate(s.live.body,7)}}:L.challenge(s,env,s.updatedAt);
  const prev=s;s=sharedStep(s,{now:s.updatedAt+300000});
  if(arm==='66'){
    assert.equal(s.live.body.tank.length,5);
    assert.ok(s.live.body.tank.every(x=>x>=0&&x<=1));
    assert.deepEqual(B.hydrate(s.live.body).tank,s.live.body.tank);
  }
  if(s.live.body.gills){exported+=s.live.body.gills[2];pumpCost+=s.live.body.gills[3];}
  const w=s.live.body.water;
  if(w){swims+=+(w[5]===2);walks+=+(w[5]===1);oxygen+=w[7];assert.ok(w[1]>=0&&w[1]<=1);}
  const digits=s.live.body.digits;
  if(digits){
    const cells=digits.map(v=>v>>6).filter(Boolean);
    assert.equal(cells.length,new Set(cells).size);
    bound=Math.max(bound,cells.length);
    active=Math.max(active,digits.filter(v=>v%64).length);
    if(env==="motor"&&i>=4&&i<16)assert.ok(digits.every(v=>v%64===0));
    assert.deepEqual(B.hydrate(s.live.body).digits,digits);
  }
  const snapshot=packState(s);bytes+=storageBytes(snapshot);assert.deepEqual(unpackState(snapshot),JSON.parse(JSON.stringify(s)));
  const body={...s.live.body};delete body.tank;
  hash.update(JSON.stringify({...s,live:{...s.live,body}}));
  if(env==="motor"&&i>=4&&i<16){assert.equal(s.live.nav.distance,prev.live.nav.distance);assert.equal(B.inspect(s.live.body).work,0);if(arm==="66")assert.deepEqual(s.live.body.gills.slice(1),Array(9).fill(0));}
  assert.equal(s.seed,original.seed);assert.equal(s.tick,prev.tick+1);
  const hydrated=B.hydrate(s.live.body);assert.deepEqual(hydrated.water,s.live.body.water);assert.equal(B.inspect(hydrated).n,B.inspect(s.live.body).n);
  fatigueSum+=s.live.fatigue;peak=Math.max(peak,s.live.fatigue);
  AriAnatomy.record(h,s);
}
const time=process.cpuUsage(cpu);
console.log(JSON.stringify({bound,active,arm,steps,env,swims,walks,oxygen,exported,pumpCost,digest:hash.digest("hex"),avgBytes:bytes/steps,...report(),meanFatigue:fatigueSum/steps,peak,cpu:(time.user+time.system)/1e6}));

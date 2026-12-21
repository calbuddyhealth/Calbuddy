import fs from 'node:fs';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis;
const source=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).live.state,before=JSON.stringify(source);
const rows=[];
function run(name,enabled,scenario,n){
 let s=structuredClone(source),cost=0,need=0,minEnergy=1,flags=0,start=performance.now(),coverage=0;
 for(let i=0;i<n;i++){
  if(scenario[i])s=L.challenge(s,scenario[i],s.updatedAt);
  const active=enabled&&Object.keys(L.release36Policy(s)).length>0;
  if(active)flags++;
  s=enabled?L.step(s,{improvements:L.release36Policy(s)}):L.step(s,{improvements:{}});
  cost+=s.live.lastCost;need+=Math.max(...L.autonomousNeeds(s));minEnergy=Math.min(minEnergy,s.energy);coverage+=B.inspect(s.live.body).cns.coverage;
 }
 const f=B.inspect(s.live.body),state={name,enabled,cycles:n,eligibleCycles:flags,elapsedMs:Math.round(performance.now()-start),cost,meanNeed:need/n,minEnergy,finalEnergy:s.energy,reserve:s.live.reserve,fatigue:s.live.fatigue,meanCoverage:coverage/n,coverage:f.cns.coverage,cells:f.n,connected:M.connected(B.geometry(s.live.body).net).size,integratedMuscles:f.integratedMuscle,sensory:f.counts[4],support:f.counts[6],nutrients:f.nutrients,waste:f.waste,skinCoverage:f.skin.coverage,distance:s.live.nav.distance-source.live.nav.distance,pressure:f.pressure,fitness:s.live.drive,cloudRequests:L.autonomousStatus(s).cloudRequests,reliability:s.live.cx.b.slice(6,9),bytes:JSON.stringify(s).length};
 assert.equal(state.cells,state.connected);assert.equal(state.cloudRequests,L.autonomousStatus(source).cloudRequests);
 console.log(JSON.stringify(state));return state;
}
for(const [name,scenario,n] of [['stable',{},24],['scarcity',{0:'scarcity'},12],['shift',{0:'shift'},12],['transition',{12:'scarcity'},24]]){
 rows.push(run(name,false,scenario,n),run(name,true,scenario,n));
}
assert.equal(before,JSON.stringify(source));fs.writeFileSync(process.argv[3],JSON.stringify({tick:source.tick,rows},null,2));

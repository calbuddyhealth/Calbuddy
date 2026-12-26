import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,O=AriOrganogenesis,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function fixture(n,shape,seed){
 const len=n>441?1000:441,g=Array(len).fill(0),p=[],e=[],ids=[220,...Array.from({length:len},(_,i)=>i).filter(i=>i!==220)].slice(0,n),w=shape==='volume'?10:Math.ceil(Math.sqrt(n));
 ids.forEach((i,j)=>{g[i]=i===220?15:((j%6)+2)*8+6;const x=j%w-w/2,y=Math.floor(j/w)%w-w/2;p[i]=[M.quant(x*.84),M.quant(y*.84),shape==='volume'?(Math.floor(j/(w*w))-4)*.75:0];e[i]=.2;});
 const o=O.read(g);for(const i of ids){o.nut[i]=.8;o.waste[i]=.06;if(g[i]>>3===6)o.stiff[i]=.7;}
 const b=B.hydrate({...B.seed(),births:n-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,e),org:O.pack(g,o),material:8});
 const s=L.create(seed,0);return L.setHabitat({...s,energy:.9,live:{...s.live,body:b,reserve:.3,fatigue:.08}},true);
}
test("localized geometry reuse exactly matches a fresh graph, including lost contacts",()=>{
  const s=fixture(121,"plane","geometry-cache"),view=B.geometry(s.live.body);
  const {g,p}=view;
  for(const dx of [0,.125,.375,2]){
    const moved=structuredClone(p);
    moved[220][0]+=dx;
    const clean=M.graph(g,moved),fast=M.graph(g,moved,true,true,view);
    for(const key of ["adj","pressure","shapes","exposure","contacts","checks"])assert.deepEqual(fast[key],clean[key],key);
    assert.ok(fast.ids.some(i=>fast.shapes[i]===view.net.shapes[i]));
    if(dx)assert.notEqual(fast.shapes[220],view.net.shapes[220]);
  }
});
test("same-pose caching preserves positional noise, force feedback and solver output",()=>{
  const s=fixture(121,"plane","forces"),v=B.geometry(s.live.body),ids=v.net.ids;
  const noise=(i,t)=>AriLife.noise(s.seed,i,t);
  for(const power of [.181,.42,.88]){
    const org={active:[],axis:[1,0,0],gripPhase:1,locomotorGrip:[],externalMobility:[],selection:{mask:15}};
    for(const i of ids){
      org.active[i]=i%3===0?.1:0;org.locomotorGrip[i]=i%4/4;org.externalMobility[i]=i%7/8;
    }
    const run=reuseForces=>M.relax(v.g,v.p,v.e,noise,[.8,.5,.2,.4],power,false,{...structuredClone(org),reuseForces},true,v.net);
    assert.deepEqual(run(true),run(false));
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
import "../js/ari-lab-report.js";
const O=AriOrganogenesis,G=O.genetics,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime;
function sample(){
 const g=Array(441).fill(0),p=[],ids=[0,1,220];ids.forEach((i,k)=>{g[i]=31;p[i]=[k*5,0,0];});
 const net=M.graph(g,p),stock=O.read(g);for(const i of ids){stock.nut[i]=.30;stock.waste[i]=.1;}
 return {g,net,stock,ids};
}
test("4-bit genome packs sparsely by stable identity; daughter inherits a random mutation, not a selected target",()=>{
 const {g,ids}=sample(),m=G.read(g);m.alleles[0]=5;m.alleles[1]=15;m.alleles[220]=14;
 const packed=G.pack(g,m);assert.equal(packed.c.length,2);assert.ok(G.valid(g,packed));assert.deepEqual(G.read(g,packed),m);
 G.inherit(m,1,0,()=>.9);assert.equal(m.alleles[1],5);assert.equal(m.t[1],0);
 G.inherit(m,220,0,(i,k)=>k===401?.10:.55);assert.equal(m.alleles[220],1);assert.equal(m.t[1],1);
 assert.equal(m.t[0],2);assert.deepEqual(G.pack(g,G.read(g,G.pack(g,m))),G.pack(g,m));
});
test("genotype has genuine environment-dependent stock and waste costs, not a universal fitness bonus",()=>{
 const {g,net,stock,ids}=sample(),genes=[];genes[0]=1;genes[1]=4;genes[220]=0;
 const run=ambient=>O.flow(g,net,stock,.9,{ambient,harvest:0},[.5,.5,.5,.5],"stable",0,null,null,genes);
 const rich=run(.25),scarce=run(0);
 assert.ok(rich.nut[0]>rich.nut[1]);assert.ok(scarce.nut[0]<scarce.nut[1]);
 assert.ok(G.fitness(rich,net,0)>G.fitness(rich,net,1));assert.ok(G.fitness(scarce,net,0)<G.fitness(scarce,net,1));
 assert.ok(ids.reduce((s,i)=>s+scarce.nut[i],0)<=ids.reduce((s,i)=>s+stock.nut[i],0));
 const neutral=G.expression(0),clear=G.expression(2),exchange=G.expression(8);
 assert.ok(clear.clearance>neutral.clearance&&clear.upkeep>neutral.upkeep&&exchange.exchange>neutral.exchange&&exchange.upkeep>neutral.upkeep);
 console.log("Environmental fitness crossover:",{rich:[G.fitness(rich,net,0),G.fitness(rich,net,1)],scarce:[G.fitness(scarce,net,0),G.fitness(scarce,net,1)]});
});
test("account climate and patch depletion are persistent, deterministic and independent of browser; rest replenishes patches, dormancy does not mutate them",()=>{
 const a=L.create("ecology-one",0),b=L.create("ecology-two",0);
 assert.notDeepEqual(L.ecology(a),L.ecology(b));assert.deepEqual(L.ecology(L.hydrate(a,"ecology-one",0)),L.ecology(a));
 const eco=L.advanceEcology(a,0,.08,false);assert.notEqual(eco,a.live.eco);
 const depleted={...a,live:{...a.live,eco}};
 assert.ok(L.field(depleted,0,"stable",0)<L.field(a,0,"stable",0));
 assert.equal(L.advanceEcology(depleted,4,0,true),eco);
 assert.ok(L.ecology({...depleted,live:{...depleted.live,eco:L.advanceEcology(depleted,4,0,false)}}).patches[0].available>L.ecology(depleted).patches[0].available);
 assert.equal(L.hydrate(depleted,"ecology-one",0).live.eco,eco);
});
test("actual organism develops distinct inherited variants, preserves previous morphology and cloud learning, and exports observable genetics",()=>{
 let s=L.create("heritable-development",0);
 for(let i=0;i<100;i++)s=L.step(s);
 const g=B.inspect(s.live.body).genetics;
 assert.ok(g.reproductions>=10);assert.ok(g.mutations>0&&g.genotypes.length>1&&g.variantCells>0);
 assert.ok(g.genotypes.reduce((n,v)=>n+v.cells,0)===B.inspect(s.live.body).n);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(s)),"heritable-development",s.updatedAt),s);
 const old=structuredClone(s);delete old.live.body.genetics;delete old.live.eco;
 const migrated=L.hydrate(old,"heritable-development",s.updatedAt);
 for(const k of ["grid","mech","org","cellMind","collective"])assert.deepEqual(migrated.live.body[k],s.live.body[k]);
 assert.equal(B.inspect(migrated.live.body).genetics.variantCells,0);
 assert.deepEqual(L.step(s,{dormant:true}).live.body,s.live.body);
 const before=JSON.stringify(s),report=AriLabReport.liveReport(s,"local",[{rows:L.organProbe(s)}]);
 assert.equal(JSON.stringify(s),before);assert.equal(report.genetics.mutations,g.mutations);assert.equal(report.ecology.patches.length,4);
 console.log("Inherited variants after 100 active cycles:",JSON.stringify(g));
});

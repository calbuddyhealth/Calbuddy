// Stable cell identity slots; physical contacts evolve in continuous space.
// Each cell records its type and a quantized local delivery signal (not an energy balance).
(function(root){
  "use strict";
  const M=root.AriMechanogenesis, W=21, C=220, MAX=100, A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const names=["Empty","Stem","Metabolic","Transport","Sensory","Repair"];
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), r=x=>Math.round(x*10000)/10000;
  const num=(x,max)=>Number.isFinite(x)?clamp(x,0,max):0, int=(x,max)=>Math.floor(num(x,max));
  const kind=x=>x>>3, signal=x=>(x&7)/7, cell=(k,q)=>k*8+Math.round(clamp(q)*7);
  const adj=Array.from({length:W*W},(_,i)=>[i%W>0?i-1:-1,i%W<W-1?i+1:-1,i>=W?i-W:-1,i<W*(W-1)?i+W:-1].filter(x=>x>=0));
  const decode=b=>Array.from(b.grid,x=>A.indexOf(x)), encode=g=>g.map(x=>A[x]).join("");
  const count=g=>g.reduce((n,x)=>n+(x>0?1:0),0);
  function seed(){const g=Array(W*W).fill(0);g[C]=cell(1,.7);return {v:1,grid:encode(g),mech:M.pack(g,M.read(g).p,[]),material:1,births:0,losses:0,specialized:0,needs:[0,0,0,0],lastMatter:0,lastGrowth:0,lastEnergy:0,isolation:0,remaining:0};}
  function hydrate(b){
    if(b?.v!==1||typeof b.grid!=="string"||b.grid.length!==W*W)return seed();
    const g=decode(b).map(x=>x>=8&&x<48?x:0);g[C]=cell(1,g[C]?signal(g[C]):.7);
    // Migrate existing coordinates without changing cell IDs or specialization.
    const raw=M.read(g,b.mech),net=M.graph(g,raw.p);
    const visited=new Set([C]),queue=[C];
    for(let k=0;k<queue.length;k++)for(const j of net.adj[queue[k]])if(!visited.has(j)&&queue.length<MAX){visited.add(j);queue.push(j);}
    for(let i=0;i<g.length;i++)if(!visited.has(i))g[i]=0;
    const isolation=[2,3,4,5].includes(b.isolation)?b.isolation:0, remaining=isolation?int(b.remaining,12):0;
    return {v:1,grid:encode(g),mech:M.pack(g,raw.p,raw.e,raw.movement),material:num(b.material,12),births:int(b.births,1e7),losses:int(b.losses,1e7),specialized:int(b.specialized,1e7),
      needs:Array.from({length:4},(_,i)=>num(b.needs?.[i],1)),lastMatter:num(b.lastMatter,2),lastGrowth:int(b.lastGrowth,1),lastEnergy:num(b.lastEnergy,.01),isolation:remaining?isolation:0,remaining};
  }
  // Capabilities arise solely from cell type, placement and delivery; loss changes actual runtime.
  const cache=new WeakMap(),geometries=new WeakMap();
  function geometry(b){if(geometries.has(b))return geometries.get(b);const g=decode(b),raw=M.read(g,b.mech),view={...raw,g,net:M.graph(g,raw.p)};geometries.set(b,view);return view;}
  function inspect(b){
    if(cache.has(b))return cache.get(b);
    const {g,p,e,net,movement}=geometry(b),counts=Array(6).fill(0),strength=Array(6).fill(0);let total=0,poor=0,tissues=0,largest=0;
    const seen=new Set();
    for(let i=0;i<g.length;i++)if(g[i]){
      const k=kind(g[i]),q=signal(g[i]),neighbors=net.adj[i],exposed=net.exposure[i];
      counts[k]++;total+=q;if(q<.43)poor++;
      const viable=.35+.65*q;
      if(k===2||k===4)strength[k]+=viable*(.3+.7*exposed);
      if(k===3)strength[k]+=viable*Math.min(1,neighbors.length/2);
      if(k===5)strength[k]+=viable*(.8+.2*e[i]);
      if(k>1&&!seen.has(i)){
        let cluster=[i];seen.add(i);
        for(let z=0;z<cluster.length;z++)for(const j of net.adj[cluster[z]])if(kind(g[j])===k&&!seen.has(j)){seen.add(j);cluster.push(j);}
        if(cluster.length>=3){tissues++;largest=Math.max(largest,cluster.length);}
      }
    }
    const n=counts.slice(1).reduce((a,x)=>a+x,0);
    const f=[0,0,...[2,3,4,5].map(k=>b.remaining&&b.isolation===k?0:clamp(strength[k]/(k===3?6:8)))];
    const metrics={n,counts,delivery:r(total/n),poor:r(poor/n),tissues,largest,contacts:net.contacts,pressure:r(net.ids.reduce((a,i)=>a+net.pressure[i],0)/n),matrix:r(net.ids.reduce((a,i)=>a+e[i],0)/n),movement,metabolism:f[2],transport:f[3],sensing:f[4],repair:f[5]};cache.set(b,metrics);return metrics;
  }
  const capabilities=inspect;
  function develop(s,p,cues,env,thinking,t){
    const b=s.live.body,g=decode(b),stats=inspect(b),noise=(i,j)=>root.AriLife.noise(s.seed,t+i,j);
    // Matter enters only through resource acquisition. It is distinct from energy.
    const matter=r(clamp(p.ambient*23+p.harvest*12,0,2));
    let material=Math.min(12,b.material+matter),births=b.births,losses=b.losses,specialized=b.specialized;
    let n=stats.n,spent=0,grew=0;
    const raw=M.read(g,b.mech),motion=M.relax(g,raw.p,raw.e,noise,cues,p.energy,b.remaining&&b.isolation===5),pos=motion.p,matrix=motion.e,net=M.graph(g,pos);
    spent+=.001*motion.movement;
    const needs=[
      clamp(.23+Math.max(0,.81-p.energy)*1.4+Math.max(0,.20-p.reserve)*.9-stats.metabolism*.24),
      clamp(.12+stats.poor*.54+Math.min(.43,(n-1)/38)*(1-stats.transport)-.12*stats.transport),
      clamp(.23+s.live.forecastError*1.9+(thinking?.34:0)-stats.sensing*.24),
      clamp(.20+p.fatigue*.85+stats.poor*.25-stats.repair*.24)
    ];
    const sector=([dx,dy])=>Math.abs(dx)>=Math.abs(dy)?(dx>=0?0:2):(dy>=0?1:3);
    const degrees=i=>net.adj[i].length;
    // Local resource potential diffuses; exposed metabolic surfaces and connected conduits help.
    const next=g.slice();
    for(let i=0;i<g.length;i++)if(g[i]){
      const k=kind(g[i]),ns=net.adj[i],exposed=net.exposure[i];
      const sources=ns.map(j=>signal(g[j])*(kind(g[j])===3&&!(b.remaining&&b.isolation===3)?.96:.73));
      const surface=exposed*(.42+.53*cues[sector(pos[i])])*(env==="scarcity"?.65:1);
      const q=clamp(Math.max(surface,i===C?.48:0,...sources)*.84+.16*signal(g[i])+(k===2&&!(b.remaining&&b.isolation===2)?.09:0));
      next[i]=cell(k,q*(1-.16*net.pressure[i]));
    }
    const score=(i,k)=>{
      const ns=net.adj[i],d=ns.length,exposed=net.exposure[i],q=signal(next[i]),same=ns.filter(j=>kind(g[j])===k).length;
      const suitability=k===2?.36*exposed+.16*cues[sector(pos[i])]:k===3?.36*(Math.min(1,d/6))+.24*(1-q):k===4?.34*exposed+.14*(1-cues[sector(pos[i])]):.25*(1-q)+.17*Math.min(1,d/6);
      // Shared local differentiation rule: need, neighborhood affinity, demand and inherited variability.
      return needs[k-2]*.85+suitability+Math.min(.21,same*.115)-.25*stats.counts[k]/Math.max(1,n)+.06*noise(i,k+80);
    };
    // Re-specialization is driven by the need signal, not a developmental clock.
    let change=null;
    for(let i=0;i<g.length;i++)if(g[i]&&i!==C){
      const old=kind(g[i]);let best=2;for(let k=3;k<=5;k++)if(score(i,k)>score(i,best))best=k;
      const gain=score(i,best)-(old===1?.35:score(i,old)+.16);
      if(best!==old&&gain>.10&&(!change||gain>change.gain))change={i,best,gain};
    }
    if(change&&p.energy>.47){next[change.i]=cell(change.best,signal(next[change.i]));specialized++;spent+=.001;}
    // Low energy can regress a poorly supplied tip, never the entire body or the founding cell.
    if(p.energy+p.reserve<.44&&n>1){
      const tips=g.map((x,i)=>i).filter(i=>g[i]&&i!==C&&degrees(i)===1).sort((i,j)=>signal(next[i])-signal(next[j]));
      if(tips.length){next[tips[0]]=0;losses++;n--;material=Math.min(12,material+.4);}
    }
    // Growth competes with homeostasis. New tissue must have matter, energy and a local supply path.
    else if(n<MAX&&material>=1&&p.energy>.60&&p.energy+p.reserve>.74&&Math.max(...needs)>.19){
      let best=null;
      // Identity slots are unrelated to physical placement. A daughter buds from a viable surface.
      const free=next.findIndex((v,i)=>!v&&i!==C);
      for(const i of net.ids)if(signal(next[i])>=.28&&net.pressure[i]<.62){
        for(let a=0;a<12;a++){
          const angle=(a+noise(i,92))*Math.PI/6,candidate=[M.quant(pos[i][0]+.92*Math.cos(angle)),M.quant(pos[i][1]+.92*Math.sin(angle))];
          if(candidate.some(v=>Math.abs(v)>29)||net.ids.some(j=>M.dist(candidate,pos[j])<.70))continue;
          const parents=net.ids.filter(j=>M.dist(candidate,pos[j])<=M.CONTACT),q=Math.max(...parents.map(j=>signal(next[j])));
          if(!parents.length||q<.28)continue;
          const value=.43*q+.28*cues[sector(candidate)]+.22*Math.max(...parents.map(j=>kind(next[j])>=2?needs[kind(next[j])-2]:Math.max(...needs)))+.20*noise(i,a+94)+.14*Math.min(3,parents.length)-.12*net.pressure[i];
          if(!best||value>best.value)best={candidate,q,value};
        }
      }
      if(best&&free>=0){next[free]=cell(1,best.q*.81);pos[free]=best.candidate;matrix[free]=0;material-=1;births++;grew=1;spent+=.005;}

    }
    const remaining=Math.max(0,b.remaining-1);
    return {body:{...b,grid:encode(next),mech:M.pack(next,pos,matrix,motion.movement),material:r(material),births,losses,specialized,needs:needs.map(r),lastMatter:matter,lastGrowth:grew,lastEnergy:r(spent),isolation:remaining?b.isolation:0,remaining},cost:r(spent)};
  }
  function isolate(b,k){return [2,3,4,5].includes(k)?{...b,isolation:k,remaining:12}:{...b,isolation:0,remaining:0};}
  root.AriMorphogenesis=Object.freeze({W,MAX,names,adj,decode,kind,signal,seed,hydrate,geometry,inspect,capabilities,develop,isolate});
})(globalThis);

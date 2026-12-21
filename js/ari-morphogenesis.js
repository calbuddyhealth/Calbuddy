// Stable cell identity slots; physical contacts evolve in continuous space.
// Each cell records its type and a quantized local delivery signal (not an energy balance).
(function(root){
  "use strict";
  const M=root.AriMechanogenesis,O=root.AriOrganogenesis, CM=O.cellMind, CS=O.collective, G=O.genetics, E=O.endocrine, H=O.hepatic, R=O.renal, AP=O.apoptosis, CNS=O.cns, CB=O.cerebellum, RH=O.rhythm, LOCO=O.locomotor, IMM=O.immune, SENSE=O.receptors, SKIN=O.skin, CT=O.connective, W=21, C=220, MAX=1000, LIMITS=[100,250,500,1000], A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const BUD_DIRECTIONS=Array.from({length:18},(_,a)=>{const vertical=1-2*(a+.5)/18;return [vertical,a*Math.PI*(3-Math.sqrt(5)),Math.sqrt(1-vertical*vertical)];});
  const names=["Empty","Stem","Metabolic","Transport","Sensory","Repair","Support","Contractile"];
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), r=x=>Math.round(x*10000)/10000;
  const num=(x,max)=>Number.isFinite(x)?clamp(x,0,max):0, int=(x,max)=>Math.floor(num(x,max));
  const kind=x=>x>>3, signal=x=>(x&7)/7, cell=(k,q)=>k*8+Math.round(clamp(q)*7);
  const adj=Array.from({length:W*W},(_,i)=>[i%W>0?i-1:-1,i%W<W-1?i+1:-1,i>=W?i-W:-1,i<W*(W-1)?i+W:-1].filter(x=>x>=0));
  const baseDecode=b=>Array.from(b.grid,x=>A.indexOf(x)),decode=b=>O.effective(baseDecode(b),b.org), encode=g=>O.legacy(g).map(x=>A[x]).join("");
  const count=g=>g.reduce((n,x)=>n+(x>0?1:0),0);
  function seed(){const g=Array(W*W).fill(0);g[C]=cell(1,.7);return {v:1,scale:1,limit:MAX,grid:encode(g),mech:M.pack(g,M.read(g).p,[]),org:O.pack(g,O.read(g)),cellMind:CM.pack(g,CM.read(g)),collective:CS.pack(g,CS.read(g)),genetics:G.pack(g,G.read(g)),material:1,births:0,losses:0,specialized:0,needs:[0,0,0,0,0,0],lastMatter:0,lastGrowth:0,lastEnergy:0,isolation:0,remaining:0};}
  function hydrate(b){
    if(b?.v!==1||typeof b.grid!=="string"||![W*W,MAX].includes(b.grid.length))return seed();
    const g=decode(b).map(x=>x>=8&&x<64?x:0);g[C]=cell(1,g[C]?signal(g[C]):.7);
    // Migrate existing coordinates without changing cell IDs or specialization.
    const rhythm=RH.read(g,b.rhythm),cerebellum=CB.read(g,b.cerebellum),connective=CT.read(g,b.connective),covering=SKIN.read(g,b.skin),sense=SENSE.read(g,b.rec),immunity=IMM.read(g,b.imm),brain=CNS.read(g,b.cns),renal=R.read(g,b.renal),death=AP.read(g,b.apo),liver=H.read(g,b.hep),hormone=E.read(g,b.endo),raw=M.read(g,b.mech),organ=O.read(g,b.org),mind=CM.read(g,b.cellMind),society=CS.read(g,b.collective),genes=G.read(g,b.genetics),net=M.graph(g,raw.p);
    const visited=new Set([C]),queue=[C];
    for(let k=0;k<queue.length;k++)for(const j of net.adj[queue[k]])if(!visited.has(j)&&queue.length<MAX){visited.add(j);queue.push(j);}
    for(let i=0;i<g.length;i++)if(!visited.has(i)){if(g[i]&&b.hep)H.retire(liver,i);g[i]=0;}
    const isolation=[2,3,4,5,6,7].includes(b.isolation)?b.isolation:0, remaining=isolation?int(b.remaining,12):0;
    return {v:1,scale:1,limit:LIMITS.includes(b.limit)?b.limit:MAX,grid:encode(g),mech:M.pack(g,raw.p,raw.e,raw.movement),org:O.pack(g,organ),cellMind:CM.pack(g,mind),collective:CS.pack(g,society),genetics:G.pack(g,genes),material:num(b.material,12),births:int(b.births,1e7),losses:int(b.losses,1e7),specialized:int(b.specialized,1e7),
      ...(b.circ?{circ:O.circulation.pack(O.circulation.read(b.circ))}:{}),...(b.endo?{endo:E.pack(g,hormone)}:{}),...(b.hep?{hep:H.pack(g,liver)}:{}),...(b.renal?{renal:R.pack(g,renal)}:{}),...(b.apo?{apo:AP.pack(g,death)}:{}),...(b.cns?{cns:CNS.pack(g,brain)}:{}),...(b.imm?{imm:IMM.pack(g,immunity)}:{}),...(b.rec?{rec:SENSE.pack(g,sense)}:{}),...(b.skin?{skin:SKIN.pack(g,covering)}:{}),...(b.connective?{connective:CT.pack(g,connective)}:{}),...(b.cerebellum?{cerebellum:CB.pack(g,cerebellum)}:{}),...(b.rhythm?{rhythm:RH.pack(g,rhythm)}:{}),...(b.loco?{loco:LOCO.pack(g,LOCO.read(decode(b),b.loco))}:{}),needs:Array.from({length:6},(_,i)=>num(b.needs?.[i],1)),lastMatter:num(b.lastMatter,2),lastGrowth:int(b.lastGrowth,1),lastEnergy:num(b.lastEnergy,.015),isolation:remaining?isolation:0,remaining};
  }
  // Capabilities arise solely from cell type, placement and delivery; loss changes actual runtime.
  const cache=new WeakMap(),geometries=new WeakMap(),roundCache=new WeakMap(),roundGeometries=new WeakMap();
  function geometry(b,adaptive=true){const memo=adaptive?geometries:roundGeometries;if(memo.has(b))return memo.get(b);const g=decode(b),raw=M.read(g,b.mech),view={...raw,g,organ:O.read(g,b.org),net:M.graph(g,raw.p,true,adaptive)};memo.set(b,view);return view;}
  function inspect(b,adaptive=true){
    const memo=adaptive?cache:roundCache;if(memo.has(b))return memo.get(b);
    const {g,p,e,organ,net,movement}=geometry(b,adaptive),counts=Array(8).fill(0),strength=Array(8).fill(0);let total=0,poor=0,tissues=0,largest=0;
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
    const f=[0,0,...[2,3,4,5].map(k=>b.remaining&&b.isolation===k?0:clamp(strength[k]/((k===3?6:8)*Math.max(1,n/100))))];
    const depths=net.ids.map(i=>p[i][2]||0),depthSpan=r(Math.max(...depths)-Math.min(...depths));
    const shapes=net.ids.map(i=>net.shapes[i]);
    const membrane={deformedCells:shapes.filter(x=>x.compliance>0).length,meanStrain:r(shapes.reduce((a,x)=>a+x.strain,0)/n),meanAspect:r(shapes.reduce((a,x)=>a+x.aspect,0)/n),meanPackingGain:r(shapes.reduce((a,x)=>a+x.gain,0)/n),meanExchange:r(shapes.reduce((a,x)=>a+x.surface,0)/n)};
    const metrics={n,dimension:3,membrane,circulation:O.circulation.read(b.circ),endocrine:E.inspect(g,b.endo),hepatic:H.inspect(g,b.hep),renal:R.inspect(g,b.renal),apoptosis:AP.inspect(g,b.apo),cns:CNS.inspect(g,b.cns),cerebellum:CB.inspect(g,b.cerebellum),rhythm:RH.inspect(g,b.rhythm),...(b.loco?{locomotor:LOCO.inspect(g,b.loco)}:{}),immune:IMM.inspect(g,b.imm),receptors:SENSE.inspect(g,b.rec),skin:SKIN.inspect(g,net,organ,b.skin),connective:CT.inspect(g,p,net,organ,b.connective),cellMind:CM.inspect(g,b.cellMind),collective:CS.inspect(g,net,b.collective),genetics:G.inspect(g,net,organ,b.genetics),depthSpan,depthLayers:new Set(depths).size,limit:b.limit||MAX,checks:net.checks,counts,delivery:r(total/n),poor:r(poor/n),tissues,largest,contacts:net.contacts,pressure:r(net.ids.reduce((a,i)=>a+net.pressure[i],0)/n),matrix:r(net.ids.reduce((a,i)=>a+e[i],0)/n),movement,...O.inspect(g,net,organ,b.remaining?b.isolation:0,p),metabolism:f[2],transport:f[3],sensing:f[4],repair:f[5]};memo.set(b,metrics);return metrics;
  }
  const capabilities=inspect;
  function develop(s,p,cues,env,thinking,t,action=4,gait=1,adaptive=true,learning=true,cooperation=true,genetic=true,developmental=true,circulation=true,endocrine=true,hepatic=true,renal=true,programmed=true,neural=true,immunity=true,sensory=true,integument=true,connective=true,cerebellar=true,spontaneous=true,bioelectric=true,locomotionAdaptive=true){
    const b=s.live.body,view=geometry(b,adaptive),g=view.g,stats=inspect(b,adaptive),noise=(i,j)=>root.AriLife.noise(s.seed,t+i,j);
    // Matter enters only through resource acquisition. It is distinct from energy.
    const matter=r(clamp(p.ambient*23+p.harvest*12,0,2));
    let material=Math.min(12,b.material+matter),births=b.births,losses=b.losses,specialized=b.specialized;
    let n=stats.n,spent=0,grew=0;
    const raw={p:view.p.map(a=>a.slice()),e:view.e},organ=view.organ,initialNet=view.net,isolation=b.remaining?b.isolation:0;
    const activity=p.metabolicActivity??1,workEnergy=p.energy*(.45+.55*activity);
    const genes=G.read(g,b.genetics);
    if(genetic)genes.t[3]++;
    const social=CS.signal(g,initialNet,organ,b.collective,learning&&cooperation&&workEnergy>=.20,workEnergy,{tick:t,rest:action===4,cellMind:b.cellMind});
    const sensePlan=sensory?p.receptorPlan:null,senseState=sensePlan?.state||(b.rec?SENSE.read(g,b.rec):null);
    if(!sensePlan&&senseState){const old=senseState.t.slice();senseState.t.fill(0);for(const i of [15,16,18,19,20,23])senseState.t[i]=old[i];}
    const rhythmWork=RH.plan(g,raw.p,initialNet,organ,p,env,thinking,action,b.rhythm,isolation,noise,t,spontaneous&&neural);
    const brainPlan=neural?CNS.plan(g,initialNet,organ,{...p,motorPractice:rhythmWork,immuneAlerts:immunity&&!isolation?IMM.alerts(g,initialNet,organ,b.imm,b.apo):null,receptorAlerts:sensePlan?.alerts},action,b.cns,isolation,bioelectric):null;
    const coordination=CB.plan(g,initialNet,organ,p,action,b.cerebellum,brainPlan,b.rhythm?.t?.[8]===2?{attempt:0,lastProgress:0}:s.live.nav,isolation,noise,t,cerebellar&&neural&&sensory,rhythmWork);
    const plan=CM.plan(g,initialNet,organ,b.cellMind,noise,workEnergy,learning,social,brainPlan);
    const prepared=O.prepare(g,raw.p,initialNet,organ,workEnergy,action,t,cues,isolation,gait,plan.actions,genetic?genes.alleles:null,developmental,brainPlan,coordination.corrections,rhythmWork,p.intrinsicAnatomy||0);
    if(p.habitat?.pressure>0){
      const drag=prepared.environmentDrag||[];
      prepared.environmentDrag=initialNet.ids.reduce((a,i)=>(a[i]=clamp((drag[i]||0)+.35*p.habitat.pressure*(.5+O.rhythm.medium(organ,raw.p[i])),0,.95),a),[]);
    }
    const loco=locomotionAdaptive&&(prepared.work>0||b.loco)?LOCO.plan(g,raw.p,initialNet,organ,prepared,p,action,b.loco,isolation,noise,t,true,genetic?genes.alleles:null):b.loco?{state:LOCO.read(g,b.loco),active:false}:null;
    if(loco?.active&&p.embodiedLocomotion)prepared.embodiedLocomotion=p.embodiedLocomotion;
    if(p.environmentPhysics==="reaction")prepared.environmentPhysics="reaction";
    // Mineral deposition requires acquired matter. Do not create support material from nothing.
    if(material<prepared.mineralCost*100){prepared.stiff=organ.stiff.slice();prepared.mineralCost=0;}
    material-=prepared.mineralCost*100;
    const covering=SKIN.plan(g,initialNet,organ,p,b.skin,material,prepared.load,isolation,integument);
    material-=covering.matter;spent+=covering.cost;
    const connectiveWork=CT.plan(g,raw.p,initialNet,organ,prepared,p,b.connective,material,isolation,t,connective);
    material-=connectiveWork.matter;spent+=connectiveWork.cost;
    const jointPlan=p.jointMode&&developmental&&connectiveWork.enabled&&!isolation?O.joints.plan(g,raw.p,initialNet,organ,prepared,p,connectiveWork.links,s.live.jointLab,p.jointMode,action,t,p.jointNeed):null;
    const motion=M.relax(g,raw.p,raw.e,noise,cues,workEnergy,isolation===5,{...prepared,isolateSupport:isolation===6,skinSeal:covering.gates?.seal,connectiveLinks:connectiveWork.links,...(jointPlan?.contact?{jointContact:jointPlan.contact}:{})},adaptive,initialNet),pos=motion.p,matrix=motion.e,net=M.graph(g,pos,true,adaptive);
    const jointEvidence=jointPlan?O.joints.finish(g,pos,net,jointPlan,motion):null;
    const locomotion=O.locomote(g,raw.p,initialNet,organ,prepared,motion,action,isolation),movement=locomotion.movement;
    const hormone=endocrine?E.plan(g,net,organ,p,b.limit||MAX,material,b.endo,isolation):null;
    const flow=O.flow(g,net,organ,p.energy,p,cues,env,isolation,plan.actions,social,genetic?genes.alleles:null,circulation?{tick:t,prior:b.circ}:null,hormone,hepatic?{prior:b.hep}:null,renal?{prior:b.renal}:null,covering.enabled?SKIN.gates(g,net,organ,covering.state):null);
    if(loco?.active)LOCO.learn(loco,g,net,prepared,motion,locomotion,flow);
    SKIN.finish(g,net,organ,flow,covering,prepared.load,action,locomotion,isolation);
    CT.finish(g,pos,net,flow,connectiveWork);
    CB.learn(coordination,g,net,prepared,locomotion,flow);spent+=coordination.cost;
    RH.learn(rhythmWork,g,net,prepared,motion,locomotion,flow);spent+=rhythmWork.cost;
    const immuneWork=immunity?IMM.process(g,net,flow,p,b.imm,b.apo,isolation,hormone,brainPlan,t):null;
    const immuneState=immuneWork?.state||(b.imm?IMM.read(g,b.imm):null);
    if(!immuneWork&&immuneState){const cycles=immuneState.t[7];immuneState.t.fill(0);immuneState.t[7]=cycles;}
    if(immuneWork){flow.clearance=r(flow.clearance+immuneWork.clearance);flow.flux=r(flow.flux+immuneWork.flux);}
    const learned=CM.learn(g,initialNet,plan,flow,flow.effort),collective=CS.learn(g,initialNet,plan,social,flow,flow);
    spent+=learned.cost+collective.cost+(flow.circulation?.cost||0)+(hormone?.cost||0)+(flow.hepatic?.cost||0)+(flow.renal?.cost||0)+(brainPlan?.cost||0)+(immuneWork?.cost||0)+(sensePlan?.cost||0);
    const brain=CNS.learn(g,initialNet,brainPlan,plan,flow,locomotion)?.state||(b.cns?CNS.read(g,b.cns):null);
    const kidney=flow.renal?.state||(b.renal?R.read(g,b.renal):null);
    const liver=flow.hepatic?.state||(b.hep?H.read(g,b.hep):null);
    if(hormone){hormone.state.t[11]=flow.maintenanceSaved;hormone.state.t[12]=flow.endocrineClearance;}
    const circ=flow.circulation;
    const mechanical=developmental?O.developmentalStress(g,pos,net,organ,action):null;
    const localFitness=i=>G.fitness(flow,net,i)+(developmental?.14*clamp((initialNet.pressure[i]||0)-(net.pressure[i]||0),-.5,.5):0);
    const local={stiff:prepared.stiff,exc:prepared.exc,nut:flow.nut,waste:flow.waste,h:[...movement.slice(0,4),prepared.work,flow.flux,flow.clearance,flow.intake,prepared.contraction,r(net.ids.reduce((a,i)=>a+prepared.load[i],0)/n),movement[4]]};
    spent+=.001*motion.movement+.002*clamp((p.energy-.18)/.5)*net.ids.reduce((a,i)=>a+net.shapes[i].strain,0)/n+prepared.work+prepared.mineralCost+.003*movement[3];
    const cog=p.cognitive||{work:0,gap:0,memory:0};
    const needs=[
      clamp(.23+Math.max(0,.81-p.energy)*1.4+Math.max(0,.20-p.reserve)*.9-stats.metabolism*.24+.18*(1-stats.metabolism)),
      clamp(.12+stats.poor*.54+Math.min(.43,(n-1)/38)*(1-stats.transport)-.12*stats.transport+.14*(stats.counts[7]?1-stats.transportReach:0)+.10*cog.work+.13*cog.memory+.13*(cog.integration||0)),
      clamp(.23+s.live.forecastError*1.9+(thinking?.34:0)-stats.sensing*.24+.18*(1-stats.sensing)+.16*(stats.counts[7]?1-stats.motorReach:0)+.18*cog.work+.25*cog.gap+.12*cog.memory+.16*(cog.novelty||0)+.18*(cog.ambiguity||0)+.12*(cog.salience||0)+.11*(cog.integration||0)),
      clamp(.20+p.fatigue*.85+stats.poor*.25+stats.waste*.18-stats.repair*.24+.12*(1-stats.repair)),
      clamp(.12+stats.pressure*(developmental?.78:1.25)+local.h[9]*(developmental?.24:.38)+(developmental?.12*mechanical.demand*Math.min(1,local.h[9]*3):0)+Math.min(.08,(n-1)/160)-stats.stiffness*(developmental?.22:.16)+.13*(stats.counts[7]?1-stats.supportReach:0)),
      clamp(.10+Math.max(...cues)*.35+(developmental?.14*mechanical.demand*(1-clamp(Math.max(0,locomotion.progress)/.18)):0)+Math.max(0,.80-p.energy)*.40+(action!==4?.12:0)-Math.min(.18,stats.lastDistance*.65)-stats.contractileLinks*.006/Math.max(1,n/100))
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
      next[i]=cell(k,clamp(q*.77+.23*(flow.nut[i]||0))*(1-.16*net.pressure[i]-.12*(flow.waste[i]||0)));
    }
    // All six differentiation candidates see the same immutable local contact
    // graph and regulatory signals. Read neighbors once, not once per role and
    // organ; retain every affinity, numeric expression and tie-breaking rule.
    function neighborhood(i){
      const ns=net.adj[i],counts=new Uint16Array(8),d=ns.length;
      let pump=0,hep=0,renalMax=0,brainMax=0,immuneMax=0,receptorMax=0;
      for(const j of ns){
        counts[kind(g[j])]++;
        if(circulation)pump=Math.max(pump,flow.circulationAffinity?.[j]||0);
        if(hepatic)hep=Math.max(hep,flow.hepatic?.affinity[j]||0);
        if(renal)renalMax=Math.max(renalMax,flow.renal?.affinity[j]||0);
        if(neural)brainMax=Math.max(brainMax,brainPlan?.affinity[j]||0);
        if(immunity)immuneMax=Math.max(immuneMax,immuneWork?.affinity[j]||0);
        if(sensory)receptorMax=Math.max(receptorMax,sensePlan?.affinity[j]||0);
      }
      return {counts,d,cue:cues[sector(pos[i])],pump,hep,renalMax,brainMax,immuneMax,receptorMax};
    }
    const score=(i,k,v)=>{
      const {counts,d,cue}=v,exposed=net.exposure[i],q=signal(next[i]),same=counts[k],
        muscleNeighbors=counts[7],motorNeighbors=counts[4],carrierNeighbors=counts[3],supportNeighbors=counts[6];
      const pumpAffinity=circulation&&[3,7].includes(k)?(.08*(flow.circulationAffinity?.[i]||0)+.035*v.pump):0;
      const junction=k===3?.18*muscleNeighbors/Math.max(1,d):k===4?.20*muscleNeighbors/Math.max(1,d):k===6?.18*muscleNeighbors/Math.max(1,d):k===7?.18*Math.min(1,(motorNeighbors+carrierNeighbors+supportNeighbors)/2):0;
      const suitability=k===2?.36*exposed+.16*cue:k===3?.36*Math.min(1,d/6)+.24*(1-q):k===4?.34*exposed+.14*(1-cue):k===5?.25*(1-q)+.17*Math.min(1,d/6)+.14*(flow.waste[i]||0):k===6?(developmental?.23:.35)*prepared.load[i]+.10*Math.min(1,d/4)+.08*(matrix[i]||0):.22*exposed+.16*(motorNeighbors+supportNeighbors)/Math.max(1,d)+.10*cue;
      const regulatory=hormone?.responses[i]||[0,0,0];
      const liverAffinity=hepatic&&[2,5,3].includes(k)?(.060*(flow.hepatic?.affinity[i]||0)+.035*v.hep):0;
      const renalAffinity=renal&&[3,5].includes(k)?(.055*(flow.renal?.affinity[i]||0)+.035*v.renalMax):0;
      const brainAffinity=neural&&k===4?(.075*(brainPlan?.affinity[i]||0)+.035*v.brainMax+.04*(coordination.affinity[i]||0)):0;
      const immuneAffinity=immunity&&[3,5].includes(k)?(.075*(immuneWork?.affinity[i]||0)+.04*v.immuneMax):0;
      const receptorAffinity=sensory&&k===4?(.055*(sensePlan?.affinity[i]||0)+.03*v.receptorMax):0;
      return (developmental&&loco?.active?LOCO.affinity(loco,g,net,flow,i,k,counts):0)+receptorAffinity+immuneAffinity+brainAffinity+renalAffinity+liverAffinity+needs[k-2]*.85*(1+.16*regulatory[2])+(k===5?.14*regulatory[1]:0)+suitability+junction+pumpAffinity+Math.min(.16,same*.085)+(learning?CM.affinity(learned.state,i,k):0)+CS.affinity(social,i,k)+(genetic?G.affinity(genes.alleles[i]||0,k,flow,net,i):0)+(developmental?O.developmentalAffinity(g,net,flow,mechanical,i,k,locomotion,action,counts):0)-.85*stats.counts[k]/Math.max(1,n)+.06*noise(i,k+80);
    };
    // Re-specialization is driven by the need signal, not a developmental clock.
    let change=null,upgradeChange=null,intrinsicRoleChanges=0,intrinsicGrowthChanges=0;
    for(let i=0;i<g.length;i++)if(g[i]&&i!==C){
      const old=kind(g[i]),localNeighbors=neighborhood(i),scores=Array.from({length:6},(_,j)=>score(i,j+2,localNeighbors));let best=2;for(let k=3;k<=7;k++)if(scores[k-2]>scores[best-2])best=k;
      const baselineBest=best;
      // Only an undifferentiated cell may prefer integrated motor/structural
      // tissue. No existing differentiated organ is replaced by this incentive.
      if(developmental&&old===1&&p.intrinsicAnatomy>.12&&action!==4&&(flow.nut[i]||0)>.65&&localNeighbors.counts[3]>0){
        const c=localNeighbors.counts,need=p.intrinsicAnatomy,exposure=net.exposure[i];
        scores[5]+=.22*need*exposure*Math.min(1,c[6]/2)*Math.min(1,c[4]);
        scores[4]+=.20*need*exposure*Math.min(1,c[7]/2);
        for(let k=2;k<=7;k++)if(scores[k-2]>scores[best-2])best=k;
      }
      const penalty=old===1?.35:scores[old-2]+.16+(old===6?.12*(prepared.stiff[i]||0):old===7&&developmental?.10*(prepared.active[i]||0):0);
      const threshold=.10-.05*(hormone?.responses[i]?.[2]||0)+(hepatic?.08*(liver?.units[i]||0)/H.CAP:0);
      const gain=scores[best-2]-penalty;
      // First preserve the exact original differentiation winner, including
      // the original conservation gate. New candidates never displace an
      // otherwise viable standard specialization.
      if(best!==old&&gain>threshold&&(!change||gain>change.gain))change={i,best,gain,...(best!==baselineBest?{intrinsicRole:true}:{})};
      if(!(p.targetedNeural||p.structuralRemodel)||old!==6||(flow.nut[i]||0)<=.72||localNeighbors.counts[6]<3||(net.pressure[i]||0)>=.50||(mechanical?.load[i]??prepared.load[i]??1)>=.75)continue;
      // Protect the best mineralized motor anchor, including redundant links.
      // A bridge needs at least two other equally strong supports for each
      // neighboring muscle. Non-neural remodeling stays away from muscle.
      const directMuscles=localNeighbors.counts[7],anchored=net.adj[i].every(j=>kind(g[j])!==7||net.adj[j].filter(h=>h!==i&&kind(g[h])===6&&(prepared.stiff[h]||0)>=(prepared.stiff[i]||0)).length>=2);
      const bridge=p.targetedNeural&&neural&&anchored&&localNeighbors.counts[4]>0&&directMuscles>0;
      const remodel=p.structuralRemodel&&developmental&&!directMuscles&&stats.counts[6]>n*.45;
      if(!bridge&&!remodel)continue;
      const roles=bridge?[4]:[2,3,5];
      for(const role of roles){
        // A locally grounded alternative competes only for an unused slot.
        const adjusted=scores[role-2]+(bridge?.42:.32)-penalty;
        if(adjusted>threshold&&(!upgradeChange||adjusted>upgradeChange.gain))upgradeChange={i,best:role,gain:adjusted,conservationSafe:true};
      }
    }
    const standardViable=change&&(activity>=.5||change.best===2||change.best===3);
    if(!standardViable&&upgradeChange&&p.energy>.68&&p.reserve>.085&&p.fatigue<.30)change=upgradeChange;
    if(change&&p.energy>.47&&(activity>=.5||change.best===2||change.best===3||change.conservationSafe)){intrinsicRoleChanges=change.intrinsicRole?1:0;CNS.reset(brain,change.i);RH.reset(rhythmWork.state,change.i);LOCO.reset(loco?.state,change.i);CB.reset(coordination.state,change.i);next[change.i]=cell(change.best,signal(next[change.i]));if(change.best===6)local.stiff[change.i]=0;if(change.best!==6)local.stiff[change.i]=0;if(hormone&&![2,4,5].includes(change.best))hormone.state.m[change.i]=0;if(liver&&![2,5].includes(change.best))liver.level[change.i]=0;if(kidney&&![3,5].includes(change.best))kidney.level[change.i]=0;IMM.reset(immuneState,change.i);SENSE.reset(senseState,change.i);if(brain&&change.best!==4){brain.level[change.i]=0;brain.gain[change.i]=32;}specialized++;spent+=.001;}
    // Local damage accumulates after resource and waste regulation. Unresolved,
    // severe injury may trigger one connectivity-checked programmed death.
    // The old whole-body energy-tip deletion is replaced by this local gate.
    const deathPlan=AP.plan(next,net,local,p,b.apo,isolation,C,t,programmed),death=deathPlan.state;
    const removed=AP.execute(deathPlan,local,material);
    if(removed){
      const i=removed.i;CNS.reset(brain,i);RH.reset(rhythmWork.state,i);LOCO.reset(loco?.state,i);CB.reset(coordination.state,i);CT.reset(connectiveWork.state,i);SKIN.reset(covering.state,i);IMM.reset(immuneState,i);SENSE.reset(senseState,i);if(liver)H.retire(liver,i);if(kidney)kidney.level[i]=0;
      if(hormone)hormone.state.m[i]=0;next[i]=0;losses++;n--;material+=removed.matter;spent+=removed.cost;
    }
    // Limited, matter-paid renewal at the actual capacity, never a forced
    // population reset or an excuse to delete cells when the owner lowers a cap.
    else if(activity>=.75&&genetic&&n===Math.min(MAX,b.limit||MAX)&&material>=1&&p.energy>.65&&p.energy+p.reserve>.80){
      let replacement=null;
      for(const i of net.ids)if(i!==C&&((flow.nut[i]||0)<.42||(flow.waste[i]||0)>.28)){
        const own=localFitness(i);
        for(const j of net.adj[i])if((flow.nut[j]||0)>.60){
          const gain=localFitness(j)-own;
          if(gain>.20&&(!replacement||gain>replacement.gain))replacement={i,parent:j,gain};
        }
      }
      if(replacement){const {i,parent}=replacement;
        // Same physical slot stays occupied; the daughter uses the actual local
        // stock and waste rather than magically resetting stressed physiology.
        next[i]=cell(1,signal(next[i]));local.stiff[i]=0;local.exc[i]=0;if(hormone)hormone.state.m[i]=0;if(liver)H.retire(liver,i);if(kidney)kidney.level[i]=0;if(brain){CNS.reset(brain,i);brain.level[i]=0;brain.gain[i]=32;}death.damage[i]=0;RH.reset(rhythmWork.state,i);LOCO.reset(loco?.state,i);CB.reset(coordination.state,i);CT.reset(connectiveWork.state,i);SKIN.reset(covering.state,i);IMM.reset(immuneState,i);SENSE.reset(senseState,i);
        if(learning)CM.inherit(learned.state,i,parent);else delete learned.state.memory[i];
        delete collective.state.memory[i];G.inherit(genes,i,parent,noise,true);
        material-=1;births++;losses++;spent+=.005;
      }
    }
    // Growth competes with homeostasis. New tissue must have matter, energy and a local supply path.
    else if(activity>=.75&&n<Math.min(MAX,b.limit||MAX)&&material>=1&&p.energy>.60&&p.energy+p.reserve>.74&&Math.max(...needs)>.19){
      let best=null,baseBest=null;
      // Identity slots are unrelated to physical placement. A daughter buds from a viable surface.
      let free=next.findIndex((v,i)=>!v&&i!==C);
      if(free<0&&next.length<MAX){free=next.length;while(next.length<MAX)next.push(0);}
      const greatestNeed=Math.max(...needs);
      for(const i of net.ids)if(signal(next[i])>=.28&&net.pressure[i]<.62&&(hormone?.responses[i]?.[0]||0)<.4){
        const rotation=noise(i,92)*Math.PI*2,fitness=genetic?.24*localFitness(i):0;
        for(let a=0;a<18;a++){
          const [vertical,angle,radial]=BUD_DIRECTIONS[a],azimuth=angle+rotation;
          const rawZ=(pos[i][2]||0)+.92*vertical;if(rawZ<-8||rawZ>7.75)continue;
          const candidate=[M.quant(pos[i][0]+.92*radial*Math.cos(azimuth)),M.quant(pos[i][1]+.92*radial*Math.sin(azimuth)),M.quantZ(rawZ)];
          if(candidate.some(v=>Math.abs(v)>29))continue;
          const parents=net.index.query(candidate,M.CONTACT);if(parents.some(j=>M.dist(candidate,pos[j])<.70))continue;
          const q=Math.max(...parents.map(j=>signal(next[j])));
          if(!parents.length||q<.28)continue;
          const value=.43*q+.28*cues[sector(candidate)]+.22*Math.max(...parents.map(j=>kind(next[j])>=2?needs[kind(next[j])-2]:greatestNeed))+.20*noise(i,a+94)+.14*Math.min(3,parents.length)-.12*net.pressure[i]+fitness+.28*(hormone?.responses[i]?.[2]||0)-.22*(hormone?.responses[i]?.[0]||0);
          if(p.intrinsicAnatomy>.12&&action!==4){
            if(!baseBest||value>baseBest.value)baseBest={candidate,value,parent:i};
            // Same eighteen directions and existing matter-paid birth slot.
            // Reward exposed supplied locations near load-bearing/motor tissue,
            // toward the sensed resource gradient, not a prescribed limb shape.
            const localMotor=parents.some(j=>kind(next[j])===7||kind(next[j])===4),localSupport=parents.some(j=>kind(next[j])===6);
            const direction=candidate.map((v,d)=>v-pos[i][d]),alignment=Math.max(0,direction.reduce((a,v,d)=>a+v*(prepared.axis[d]||0),0)/.92);
            const bonus=.22*p.intrinsicAnatomy*net.exposure[i]*alignment*(localMotor&&localSupport?1:.25)*cues[sector(candidate)];
            if(!best||value+bonus>best.value)best={candidate,q,value:value+bonus,parent:i};
          }else if(!best||value>best.value)best={candidate,q,value,parent:i};
        }
      }
      if(best&&free>=0){intrinsicGrowthChanges=baseBest&&best.candidate.some((v,i)=>v!==baseBest.candidate[i])?1:0;if(hormone)hormone.state.m[free]=0;if(liver){liver.level[free]=0;liver.units[free]=0;}if(kidney)kidney.level[free]=0;if(brain){CNS.reset(brain,free);brain.level[free]=0;brain.gain[free]=32;}death.damage[free]=0;RH.reset(rhythmWork.state,free);LOCO.reset(loco?.state,free);CB.reset(coordination.state,free);CT.reset(connectiveWork.state,free);SKIN.reset(covering.state,free);IMM.reset(immuneState,free);SENSE.reset(senseState,free);next[free]=cell(1,best.q*.81);pos[free]=best.candidate;matrix[free]=0;local.nut[free]=best.q*.5;local.waste[free]=0;local.exc[free]=0;local.stiff[free]=0;if(learning)CM.inherit(learned.state,free,best.parent);else delete learned.state.memory[free];delete collective.state.memory[free];if(genetic)G.inherit(genes,free,best.parent,noise);else genes.alleles[free]=genes.alleles[best.parent]||0;material-=1;births++;grew=1;spent+=.005;}

    }
    const remaining=Math.max(0,b.remaining-1);
    return {locomotion,...(jointEvidence?{jointEvidence}:{}),...(p.intrinsicAnatomy>0?{intrinsic:{jointChanges:prepared.intrinsicJointChanges||0,growthChanges:intrinsicGrowthChanges,roleChanges:intrinsicRoleChanges}}:{}),environmentalWear:flow.environmentalWear||0,savings:flow.maintenanceSaved,body:{...b,...(loco&&(b.loco||loco.active)?{loco:LOCO.pack(next,loco.state)}:{}),...(b.rhythm||rhythmWork.state.level.some(v=>v>0)||rhythmWork.state.t[3]?{rhythm:RH.pack(next,rhythmWork.state)}:{}),...(b.cerebellum||coordination.state.level.some(v=>v>0)||coordination.state.t[6]?{cerebellum:CB.pack(next,coordination.state)}:{}),...(b.connective||connectiveWork.state.level.some(a=>a.some(v=>v>0))||connectiveWork.state.t[4]?{connective:CT.pack(next,connectiveWork.state)}:{}),...(b.skin||covering.state.level.some(x=>x>0)||covering.state.t[10]?{skin:SKIN.pack(next,covering.state)}:{}),...(senseState&&(b.rec||senseState.level.some(x=>x>0)||senseState.t[15])?{rec:SENSE.pack(next,senseState)}:{}),...(immuneState&&(b.imm||immuneState.level.some(x=>x>0)||immuneState.t[7])?{imm:IMM.pack(next,immuneState)}:{}),...(brain&&(b.cns||brain.level.some(x=>x>0)||brain.t[13])?{cns:CNS.pack(next,brain)}:{}),...(kidney&&(b.renal||kidney.level.some(x=>x>0))?{renal:R.pack(next,kidney)}:{}),...(death&&(b.apo||death.damage.some(x=>x>0)||death.t[1])?{apo:AP.pack(next,death)}:{}),...(liver&&(b.hep||liver.level.some(x=>x>0)||liver.units.some(x=>x>0))?{hep:H.pack(next,liver)}:{}),...(hormone&&(b.endo||hormone.state.m.some(x=>x>0))?{endo:E.pack(next,hormone.state)}:{}),...(circ&&(circ.candidateGroups||circ.pulseCycles||b.circ)?{circ:O.circulation.pack(circ)}:{}),grid:encode(next),mech:M.pack(next,pos,matrix,motion.movement),org:O.pack(next,local),cellMind:CM.pack(next,learned.state),collective:CS.pack(next,collective.state),genetics:G.pack(next,genes),material:r(material),births,losses,specialized,needs:needs.map(r),lastMatter:matter,lastGrowth:grew,lastEnergy:r(spent),isolation:remaining?b.isolation:0,remaining},cost:r(spent)};
  }
  function setLimit(b,limit){return LIMITS.includes(limit)?{...b,limit}:b;}
  function isolate(b,k){return [2,3,4,5,6,7].includes(k)?{...b,isolation:k,remaining:12}:{...b,isolation:0,remaining:0};}
  root.AriMorphogenesis=Object.freeze({W,MAX,LIMITS,setLimit,names,adj,decode,kind,signal,seed,hydrate,geometry,inspect,capabilities,develop,isolate});
})(globalThis);

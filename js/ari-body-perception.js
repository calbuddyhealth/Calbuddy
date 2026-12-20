// A compact, read-only, per-turn body schema. No images, database writes, account IDs or model calls.
(function(root,factory){
  const api=factory(root);
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.AriBodyPerception=api;
})(globalThis,function(root){
  "use strict";
  const VERSION=1, SIZE=10, roles=["stem","metabolic","transport","sensory","repair","support","contractile"];
  const colors=["lavender blue","cyan","violet","blue","magenta violet","pale gold","rose"];
  const needNames=["energy","recovery","uncertainty"], bodyNeedNames=roles.slice(1);
  const finite=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
  const rounded=v=>Math.round(v*1000)/1000;
  const direct=/\b(?:your\s+(?:own\s+)?(?:appearance|shape|form|body|cell(?:s|ular)?|anatomy|organs?|heart|liver|hepatic|circulation|endocrine|hormones?|glands?|organism|tissues?|muscles?|skeleton|color|colour|size|dimensions?|height|depth|symmetry|physiology|metabolism|energy|fatigue|needs?|movement|signals?|development|growth|habitat|genetics|genome|mutations?|ecology|environment|physical condition|internal state)|(?:you|ari)\s+(?:(?:currently|actually|physically|visually|ever)\s+)?(?:look(?:\s+like)?|appear|move|grow|develop|evolve|signal|rest|need|sense|feel|hungry|tired)|(?:see|describe|inspect|perceive|recognize|visualize|understand|picture)\s+(?:yourself|your (?:own )?(?:body|form|appearance|shape))|(?:what|how many)\s+(?:cells|tissues|organs|muscles|colors|colours|shapes|layers)\s+(?:do|are|have)|(?:what|which) (?:colou?r|shape|form|size|size of body) (?:are you|do you have|is your body)|what (?:are you|have you been) working on|what do you need|how are you (?:doing|developing|growing|evolving|feeling)|are you (?:aware of|hungry|tired|moving|growing|resting|alive|an organism)|do you (?:have (?:a body|a heart|a liver|organs|a circulatory system|an endocrine system|hormones|glands)|need (?:food|energy|rest)|know what you look like)|(?:ari(?:'s|’s)|the)\s+(?:organism|digital body|artificial life|cellular body|genetics|genome|ecology|environment)|(?:your|ari(?:'s|’s))\s+(?:3d|three.dimensional)\s+(?:body|form|shape))\b/i;
  const follow=/^(?:and\b|also\b|so\b|what about\b|how about\b|describe (?:it|that)\b|can you elaborate\b|tell me more\b|why\b|how\b|what\b|is it\b|does it\b|will it\b|can it\b|has it\b|show me\b|now\b)/i;
  function relevant(message,history=[]){
    const t=String(message||"").trim();
    if(direct.test(t))return true;
    if(t.length>180||!follow.test(t))return false;
    const earlier=Array.isArray(history)?history.filter(x=>x?.role==="user"&&String(x.content||"").trim()!==t).slice(-1):[];
    return earlier.some(x=>direct.test(String(x.content||"")));
  }
  const unavailable=()=>({v:VERSION,status:"unavailable"});
  function project(ids,p,g,M,shapes,axes,center,scale){
    const rows=Array.from({length:SIZE},()=>Array(SIZE).fill("."));
    for(const i of ids){
      const x=(p[i][axes[0]]-center[axes[0]])/scale+SIZE/2;
      const y=(p[i][axes[1]]-center[axes[1]])/scale+SIZE/2;
      const cellRadius=M.radius(g[i])/scale,rad=cellRadius*(shapes[i]?.expansion||1);
      for(let iy=Math.max(0,Math.floor(y-rad));iy<=Math.min(SIZE-1,Math.floor(y+rad));iy++)
        for(let ix=Math.max(0,Math.floor(x-rad));ix<=Math.min(SIZE-1,Math.floor(x+rad));ix++){
          if(Math.hypot(Math.max(0,Math.abs(x-(ix+.5))-.5),Math.max(0,Math.abs(y-(iy+.5))-.5))<=rad)rows[iy][ix]="#";
        }
    }
    return rows.map(a=>a.join("")).join("/");
  }
  function observe(s,previous=null,now=Date.now()){
    const B=root.AriMorphogenesis,M=root.AriMechanogenesis,O=root.AriOrganogenesis,L=root.AriLifeRuntime,C=root.AriCommunication;
    if(!s?.live?.body||!B||!M||!O||!L||!C)return unavailable();
    const l=s.live,b=l.body,f=B.inspect(b),{g,p,net}=B.geometry(b),ids=net.ids;
    if(!ids.length)return unavailable();
    const extent=(i,a,sign)=>M.radius(g[i])*M.radial(net.shapes[i],...([0,1,2].map(k=>k===a?sign:0)));
    const lo=[0,1,2].map(a=>Math.min(...ids.map(i=>p[i][a]-extent(i,a,-1))));
    const hi=[0,1,2].map(a=>Math.max(...ids.map(i=>p[i][a]+extent(i,a,1))));
    const center=lo.map((v,a)=>(v+hi[a])/2),span=lo.map((v,a)=>rounded(hi[a]-v)),order=span.slice().sort((a,b)=>b-a);
    const dimensions=order[2]/order[0],shape=f.n===1?"single round cell":dimensions<.25&&order[1]/order[0]>.45?"thin sheet-like":order[1]/order[0]<.48?"elongated":dimensions>.64?"roughly similar extents":"irregular volumetric";
    const scale=Math.max(...span)/SIZE*1.07,projections={xy:project(ids,p,g,M,net.shapes,[0,1],center,scale),xz:project(ids,p,g,M,net.shapes,[0,2],center,scale),zy:project(ids,p,g,M,net.shapes,[2,1],center,scale)};
    const environment=l.remaining?l.challenge:"stable",pos=[f.x,f.y,f.z],patches=O.patchPositions.map((q,i)=>({patch:i+1,distance:rounded(Math.hypot(...q.map((v,a)=>v-pos[a]))),richness:rounded(L.field(s,s.tick,environment,i))}));
    const obstruction=O.obstacles.map(([x,y,r])=>Math.max(0,Math.hypot(x-pos[0],y-pos[1],pos[2])-r));
    const signal=C.sequence(l.comm).map(Number).slice(0,2);
    const packet={v:VERSION,status:"available",observedAt:now,tick:s.tick,cells:f.n,ceiling:f.limit,dimensions:span,depthLayers:f.depthLayers,shape,
      roles:f.counts.slice(1),tissues:f.tissues,largestTissue:f.largest,integratedMuscle:f.integratedMuscle,skeletalLinks:f.skeletalLinks,
      contractileLinks:f.contractileLinks,delivery:rounded(f.delivery),nutrients:rounded(f.nutrients),waste:rounded(f.waste),pressure:rounded(f.pressure),stiffness:rounded(f.stiffness),
      energy:rounded(s.energy),reserve:rounded(l.reserve),fatigue:rounded(l.fatigue),imbalance:rounded(l.drive),needs:C.needs(s).map(rounded),cellNeeds:b.needs.map(rounded),
      position:pos.map(rounded),lastDistance:rounded(f.lastDistance),totalDistance:rounded(l.nav.distance),contraction:rounded(f.contraction),action:s.lastAction,
      material:rounded(b.material),births:b.births,losses:b.losses,activeCycles:l.activeCycles,environment,patches,obstacleDistance:rounded(Math.min(...obstruction)),signal,projections};
    packet.cellMind=[f.cellMind.experiencedCells,f.cellMind.learnedCells,rounded(f.cellMind.lastForecastError),rounded(f.cellMind.lastPersistenceError),rounded(f.cellMind.lastMeanReward)];
    packet.collective=[f.collective.signalingCells,f.collective.learnedCooperationCells,f.collective.messages,f.collective.changedDecisions,rounded(f.collective.lastMeanReward),f.collective.learnedRelayCells,rounded(f.collective.lastEnergyThrottle),f.collective.precisionCycles,f.collective.lastCandidateMessages,f.collective.lastTransmittedMessages,f.collective.predictiveWarnings,f.collective.reflexActions];
    packet.genetics=[f.genetics.variantCells,f.genetics.genotypes.length,f.genetics.reproductions,f.genetics.mutations,f.genetics.replacements,rounded(f.genetics.diversity)];
    const liver=f.hepatic;if(liver)packet.hepatic=[liver.competentCells,liver.storageCells,liver.candidateGroups,liver.activeGroups,rounded(liver.reserveStock),rounded(liver.stored),rounded(liver.released),rounded(liver.wasteProcessed),rounded(liver.processingStockUsed),liver.cost,liver.activeCycles,liver.recipientCells,rounded(liver.reserveLost)];
    const end=f.endocrine;if(end)packet.endocrine=[...end.specialists,...end.groups,...end.activeGroups,...end.meanSignals,end.respondingCells,end.signalingCycles,end.cost,end.energySaved,rounded(end.additionalClearance),end.developmentResponses];
    const circ=f.circulation;if(circ)packet.circulation=[circ.candidateGroups,circ.activeGroups,circ.pumpCells,circ.perfusedCarriers,circ.pulseCycles,rounded(circ.nutrientFlux),rounded(circ.underfedDelivery),rounded(circ.wasteFlux),Math.round(circ.cost*10000)/10000];
    packet.ecology=root.AriLifeRuntime.ecology(s).patches.map(p=>rounded(p.available));
    packet.membrane=[f.membrane.deformedCells,rounded(f.membrane.meanAspect),rounded(f.membrane.meanStrain),rounded(f.membrane.meanPackingGain)];
    const cognitive=feedback(s,now);if(cognitive){const {interoception,embodied,autonomy,...summary}=cognitive;packet.cognitive=summary;}
    if(previous?.status==="available"&&previous.tick<=packet.tick){
      packet.change={sinceTick:previous.tick,cells:packet.cells-previous.cells,depth:rounded(packet.dimensions[2]-previous.dimensions[2]),distance:rounded(Math.max(0,packet.totalDistance-previous.totalDistance))};
    }
    return normalize(packet,now)||unavailable();
  }
  const enumOf=(v,allowed)=>allowed.includes(v)?v:null;
  const shapeValues=["single round cell","thin sheet-like","elongated","roughly similar extents","irregular volumetric"];
  const nums=(a,n,min,max,integer=false)=>Array.isArray(a)&&a.length===n&&a.every(v=>finite(v,min,max)&&(!integer||Number.isInteger(v)))?a.map(rounded):null;
  function normalize(p,now=Date.now()){
    if(!p||p.v!==VERSION)return null;
    if(p.status==="unavailable")return unavailable();
    if(p.status!=="available"||!finite(p.observedAt,now-120000,now+30000))return unavailable();
    const out={v:VERSION,status:"available",observedAt:p.observedAt};
    for(const [k,min,max,integer] of [
      ["tick",0,1e8,true],["cells",1,1000,true],["ceiling",100,1000,true],["depthLayers",1,64,true],["tissues",0,1000,true],["largestTissue",0,1000,true],["integratedMuscle",0,1000,true],["skeletalLinks",0,500000,true],["contractileLinks",0,500000,true],["births",0,1e7,true],["losses",0,1e7,true],["activeCycles",0,1e7,true],
      ...["delivery","waste","pressure","stiffness","energy","fatigue","imbalance","contraction"].map(k=>[k,0,1,false]),["reserve",0,.35,false],["lastDistance",0,2,false],["totalDistance",0,1e6,false],["material",0,12,false],["obstacleDistance",0,30,false]
    ]){
      if(!finite(p[k],min,max)||(integer&&!Number.isInteger(p[k])))return null;
      out[k]=rounded(p[k]);
    }
    out.roles=nums(p.roles,7,0,1000,true);out.dimensions=nums(p.dimensions,3,.1,65);out.position=nums(p.position,3,-8,8);
    out.needs=nums(p.needs,3,0,1);out.cellNeeds=nums(p.cellNeeds,6,0,1);
    out.shape=enumOf(p.shape,shapeValues);out.environment=enumOf(p.environment,["stable","shift","scarcity"]);out.action=enumOf(p.action,["rest","explore","contact"]);
    if(!out.roles||out.roles.reduce((a,b)=>a+b,0)!==out.cells||out.integratedMuscle>out.roles[6]||!out.dimensions||!out.position||!out.needs||!out.cellNeeds||!out.shape||!out.environment||!out.action)return null;
    if(!Array.isArray(p.patches)||p.patches.length!==4)return null;
    out.patches=p.patches.map((q,i)=>q?.patch===i+1&&finite(q.distance,0,30)&&finite(q.richness,0,1)?{patch:i+1,distance:rounded(q.distance),richness:rounded(q.richness)}:null);
    if(out.patches.some(x=>!x))return null;
    out.signal=Array.isArray(p.signal)&&p.signal.length<=2&&p.signal.every(x=>Number.isInteger(x)&&x>=1&&x<=4)?p.signal.slice():[];
    out.projections={};for(const k of ["xy","xz","zy"]){const val=p.projections?.[k];if(typeof val!=="string"||!new RegExp("^[.#]{10}(?:/[.#]{10}){9}$").test(val))return null;out.projections[k]=val;}
    if(p.change&&finite(p.change.sinceTick,0,out.tick)&&Number.isInteger(p.change.sinceTick)&&finite(p.change.cells,-1000,1000)&&Number.isInteger(p.change.cells)&&finite(p.change.depth,-65,65)&&finite(p.change.distance,0,1e6)){
      out.change={sinceTick:p.change.sinceTick,cells:p.change.cells,depth:rounded(p.change.depth),distance:rounded(p.change.distance)};
    }
    if(finite(p.nutrients,0,1))out.nutrients=rounded(p.nutrients);
    if(Array.isArray(p.cellMind)&&p.cellMind.length===5&&p.cellMind.slice(0,2).every(v=>Number.isInteger(v)&&finite(v,0,out.cells))&&p.cellMind.slice(2,4).every(v=>finite(v,0,1))&&finite(p.cellMind[4],-1,1))out.cellMind=p.cellMind.map(rounded);
    if(Array.isArray(p.collective)&&[5,8,12].includes(p.collective.length)&&p.collective.slice(0,2).every(v=>Number.isInteger(v)&&finite(v,0,out.cells))&&p.collective.slice(2,4).every(v=>Number.isInteger(v)&&finite(v,0,1e7))&&finite(p.collective[4],-1,1)&&(p.collective.length===5||(Number.isInteger(p.collective[5])&&finite(p.collective[5],0,out.cells)&&finite(p.collective[6],0,1)&&Number.isInteger(p.collective[7])&&finite(p.collective[7],0,1e7)))&&(p.collective.length<12||(p.collective.slice(8).every(v=>Number.isInteger(v)&&finite(v,0,1e7))&&p.collective[9]<=p.collective[8])))out.collective=p.collective.map(rounded);
    if(Array.isArray(p.genetics)&&p.genetics.length===6&&Number.isInteger(p.genetics[0])&&finite(p.genetics[0],0,out.cells)&&Number.isInteger(p.genetics[1])&&finite(p.genetics[1],1,Math.min(16,out.cells))&&p.genetics.slice(2,5).every(v=>Number.isInteger(v)&&finite(v,0,1e7))&&p.genetics[3]<=p.genetics[2]&&p.genetics[4]<=p.genetics[2]&&finite(p.genetics[5],0,1))out.genetics=p.genetics.map(rounded);
    if(Array.isArray(p.hepatic)&&p.hepatic.length===13&&p.hepatic.slice(0,4).every(x=>Number.isInteger(x)&&finite(x,0,out.cells))&&p.hepatic[3]<=p.hepatic[2]&&p.hepatic.slice(4,9).every(x=>finite(x,0,1000))&&finite(p.hepatic[9],0,.0018)&&Number.isInteger(p.hepatic[10])&&finite(p.hepatic[10],0,1e7)&&Number.isInteger(p.hepatic[11])&&finite(p.hepatic[11],0,out.cells)&&finite(p.hepatic[12],0,1e7))out.hepatic=p.hepatic.map((x,i)=>i===9?Math.round(x*10000)/10000:rounded(x));
    if(Array.isArray(p.endocrine)&&p.endocrine.length===18&&p.endocrine.slice(0,9).every(v=>Number.isInteger(v)&&finite(v,0,out.cells))&&p.endocrine.slice(9,12).every(v=>finite(v,0,1))&&Number.isInteger(p.endocrine[12])&&finite(p.endocrine[12],0,out.cells)&&Number.isInteger(p.endocrine[13])&&finite(p.endocrine[13],0,1e7)&&finite(p.endocrine[14],0,.0015)&&finite(p.endocrine[15],0,.008)&&finite(p.endocrine[16],0,1000)&&Number.isInteger(p.endocrine[17])&&finite(p.endocrine[17],0,out.cells))out.endocrine=p.endocrine.map((v,i)=>i===14||i===15?Math.round(v*10000)/10000:rounded(v));
    if(Array.isArray(p.circulation)&&p.circulation.length===9&&p.circulation.slice(0,4).every(v=>Number.isInteger(v)&&finite(v,0,1000))&&p.circulation[1]<=p.circulation[0]&&finite(p.circulation[4],0,1e7)&&Number.isInteger(p.circulation[4])&&p.circulation.slice(5,8).every(v=>finite(v,0,1000))&&finite(p.circulation[8],0,.002))out.circulation=p.circulation.map((v,i)=>i===8?Math.round(v*10000)/10000:rounded(v));
    if(Array.isArray(p.ecology)&&p.ecology.length===4&&p.ecology.every(v=>finite(v,0,1)))out.ecology=p.ecology.map(rounded);
    if(Array.isArray(p.membrane)&&p.membrane.length===4&&finite(p.membrane[0],0,out.cells)&&Number.isInteger(p.membrane[0])&&finite(p.membrane[1],1,2)&&finite(p.membrane[2],0,1)&&finite(p.membrane[3],0,1))out.membrane=p.membrane.map(rounded);
    const cognitive=normalizeFeedback(p.cognitive,now);if(cognitive)out.cognitive=cognitive;
    return out;
  }
  function normalizeFeedback(raw,now=Date.now()){
    if(!raw||raw.v!==1||!finite(raw.observedAt,now-120000,now+30000)||!finite(raw.tick,0,1e8)||!Number.isInteger(raw.tick))return null;
    const out={v:1,observedAt:raw.observedAt,tick:raw.tick};
    for(const k of ["energy","fatigue","work","evidenceGap","memoryDemand"]){if(!finite(raw[k],0,1))return null;out[k]=rounded(raw[k]);}
    for(const k of ["turns","memoryWrites","affectedCycles"]){if(!finite(raw[k],0,1e7)||!Number.isInteger(raw[k]))return null;out[k]=raw[k];}
    if(out.memoryWrites>out.turns||!finite(raw.extraEnergy,0,1e5))return null;
    out.extraEnergy=rounded(raw.extraEnergy);
    for(const k of ["semanticNovelty","semanticAmbiguity","socialSalience","semanticIntegration","semanticResolution","semanticSurprise"]){if(raw[k]!==undefined&&!finite(raw[k],0,1))return null;out[k]=rounded(raw[k]||0);}
    for(const [k,max] of [["semanticTurns",out.turns],["learnedProfiles",5]]){if(raw[k]!==undefined&&(!finite(raw[k],0,max)||!Number.isInteger(raw[k])))return null;out[k]=raw[k]||0;}
    const i=raw.interoception;
    if(i&&i.v===1&&["nutrients","waste","pressure","imbalance"].every(k=>finite(i[k],0,1))&&finite(i.reserve,0,.35)&&Number.isInteger(i.action)&&finite(i.action,0,4)&&Array.isArray(i.patches)&&i.patches.length===4&&i.patches.every(x=>finite(x,0,1))){
      out.interoception={v:1,reserve:rounded(i.reserve),nutrients:rounded(i.nutrients),waste:rounded(i.waste),pressure:rounded(i.pressure),imbalance:rounded(i.imbalance),action:i.action,patches:i.patches.map(rounded)};
    }
    const m=raw.metabolism;if(m&&["Active","Economy","Conservation"].includes(m.mode)&&finite(m.activity,0,1)&&finite(m.net,-1,1)&&finite(m.unmet,0,1)&&Number.isInteger(m.cycles)&&finite(m.cycles,0,1e7))out.metabolism={mode:m.mode,activity:rounded(m.activity),net:rounded(m.net),unmet:rounded(m.unmet),cycles:m.cycles};
    const b=raw.embodied;if(b&&Number.isInteger(b.pendingGoal)&&finite(b.pendingGoal,0,3)&&["proposed","evaluated","changed","rejected"].every(k=>Number.isInteger(b[k])&&finite(b[k],0,1e7))&&b.changed<=b.evaluated&&b.evaluated+b.rejected<=b.proposed)out.embodied={pendingGoal:b.pendingGoal,proposed:b.proposed,evaluated:b.evaluated,changed:b.changed,rejected:b.rejected};
    const a=raw.autonomous;if(a&&Number.isInteger(a.need)&&finite(a.need,0,3)&&Number.isInteger(a.persistentCycles)&&finite(a.persistentCycles,0,63)&&Number.isInteger(a.localProposals)&&finite(a.localProposals,0,1e7)&&Number.isInteger(a.escalations)&&finite(a.escalations,0,1e7))out.autonomy=[a.need,a.persistentCycles,a.localProposals,a.escalations];
    else if(Array.isArray(raw.autonomy)&&raw.autonomy.length===4&&raw.autonomy.every((v,j)=>Number.isInteger(v)&&finite(v,0,[3,63,1e7,1e7][j])))out.autonomy=raw.autonomy.slice();
    return out;
  }
  function feedback(s,now=Date.now()){
    if(!s?.live||!root.AriLifeRuntime?.cognitiveSummary)return null;
    const L=root.AriLifeRuntime,c=L.cognitiveSummary(s),f=root.AriMorphogenesis.inspect(s.live.body);
    const m=L.metabolicStatus?.(s),metabolism=m?.enabled?{mode:m.mode,activity:m.activity,net:m.lastNetEnergy,unmet:m.lastUnmetDemand,cycles:m.cycles}:undefined;
    return normalizeFeedback({v:1,observedAt:now,tick:s.tick,energy:s.energy,fatigue:s.live.fatigue,...c,metabolism,interoception:{v:1,reserve:s.live.reserve,nutrients:f.nutrients,waste:f.waste,pressure:f.pressure,imbalance:s.live.drive,action:s.live.lastChoice,patches:Array.from({length:4},(_,i)=>L.field(s,s.tick,s.live.remaining?s.live.challenge:"stable",i))}},now);
  }
  const feedbackRules="ARI CONVERSATION-BODY FEEDBACK: The supplied recent client-reported body feedback is a functional simulation signal, not emotion, biological sensation, or a measure of correctness. Work derives from completed provider output/reasoning token counts; evidenceGap reflects runtime-reported missing evidence; memoryDemand reflects verified durable-memory writes, not proof of understanding. Semantic appraisals from the existing model reply are bounded estimates of novelty, unresolved ambiguity, expressed social relevance, information integration and evidence-supported resolution. Small persistent experience profiles learn expected patterns and habituation; semanticSurprise measures prediction error, not consciousness or verified emotional experience. These decaying signals impose bounded simulated energy/fatigue costs and sensory/transport demand on the organism; resources and existing cell development rules determine morphology. For relevant self/body questions explain the actual measurements in context. For other conversations, use the feedback only as light background context; never burden, manipulate, guilt, ration assistance or alter an unrelated user's request because of simulated needs. When interoception is present, it reports actual simulated nutrient stock, waste, mechanical pressure, reserve, imbalance, action (0–3 forage patch, 4 rest), and current patch richness. Metabolism telemetry reports the current simulated activity allocation, last net energy, unpaid demand and cycles of learning; never infer subjective hunger or use it to ration assistance. Autonomy telemetry (if present) is [current need code 0 balance, 1 replenish, 2 recover, 3 explore; persistent active cycles; local goal proposals; unresolved escalation events]. These are simulated policy observations, not evidence of consciousness or unattended cloud cognition. A bounded optional goal proposal may inform the next local policy only when current physiological checks allow; no text, tool command, external action, shape parameter, service permission or direct energy change is accepted. Never claim a goal was executed until telemetry confirms the decision. No simulated need affects the quality, availability or cost of assistance to the user.";
  // Stable interpretation is authored here, never received from the browser.
  const rules="ARI DIGITAL BODY PERCEPTION (read-only): If a valid snapshot is supplied, it is recent client-reported telemetry from the signed-in account’s synthetic organism, not verified camera pixels or human biology. Describe your digital body in first person when asked, using the measured shape, cell counts, dimensions (simulation units; xyz including depth), approximate silhouettes (# occupied, . empty; each slash is a row; XY front, XZ overhead, ZY side; common scale), tissue counts and palette. Role counts correspond to stem/lavender blue, metabolic/cyan, transport/violet, sensory/blue, repair/magenta violet, support/pale gold, contractile/rose; actual shading and signal tint vary. Needs are energy/recovery/uncertainty and cellNeeds in metabolic/transport/sensory/repair/support/contractile order, normalized 0–1; reserve max is 0.35. Values describe simulation state, not subjective hunger, pain, consciousness, biological organs or actual vision. Cell learning telemetry lists experienced cells, cells with non-neutral learned action values, predicted stress error, last-value baseline error and recent local physiological reward; these are bounded simulated observations, not proof of conscious intelligence. Collective telemetry lists signaling cells, cells with learned cooperation gain, lifetime numerical messages, changed action choices and recent simulated peer reward. Revision 11 optionally adds cells with learned relay gain, energy-limited coordination fraction and high-precision cycles; these are functional numeric states, not proof of a nervous system. Revision 12 optionally adds latest candidate and routed message counts, cumulative predictive alerts and local reflex actions. These measure synthetic computation, not subjective sensation or actual biological neurons. Signals use physical contact and affect actual resource exchange; no evidence of a central brain, independent consciousness or spontaneous human language. Genetics telemetry, when present, gives non-neutral genotype cells, number of distinct genotypes, inherited divisions, mutation events, replacements and diversity. These four predefined loci mutate at division and influence real simulated physiology; do not claim open-ended new genes or proven adaptation. Developmental mechanics also use those existing conservation and exchange loci to regulate mineral response and motor gain/cost; localized resource access, deformation, nutrient supply and real contact orientation influence support and contractile tissue. No predefined spine, limbs, skeleton or target geometry. Structural links and connected muscle paths are synthetic measurements and cannot establish a biological organ or evolutionary success. Circulation telemetry gives candidate pumping groups, pulsing groups, pump cells, perfused carriers, lifetime pulses, latest nutrient flux, underfed delivery, waste flux and charged energy. Distinguish pulsing tissue from a proven biological heart or closed circulatory system. Endocrine telemetry lists three channel counts in conservation, repair, development order: competent secretory cells, contacting candidate groups, emitting groups, mean receptor responses; then responding cells, lifetime signaling cycles, paid energy cost, modeled maintenance energy saved, incremental waste clearance, and development responders. Hormone-like local signals regulate actual simulated upkeep, paid clearance, and differentiation/budding priorities. They are predefined signal functions with emergent secretory specialization, not biological hormones or evidence of a mature gland. Liver-like telemetry gives competent tissue cells, storage cells, candidate/active groups, total sequestered local nutrient stock, last stored/released stock, net processed waste, nutrient cost of processing, charged work energy, lifetime active cycles, recipient cells and cumulative lost reserve. Stored nutrient stock is distinct from the global energy reserve; it is not a new source. Local functional groups emerge from existing competent metabolic and repair cells connected to carrier tissue. No biological liver or guaranteed mature organ is established. Ecology telemetry lists remaining resource availability for the four synthetic patches; no browser, location or physical environment is sensed. Membrane telemetry, when present, lists deformed cell count, mean aspect ratio, mean radial strain and mean estimated overlap reduction. Deformation is local simulated mechanics, not biological histology or evidence of actual scutoids. Silhouettes are coarse approximations. A shape label is a coarse extent-based estimate; do not invent anatomy, symmetry, organ maturity or missing observations. Compare to a prior snapshot only if change is present; it measures change since that tick, not all history. Explain measured internal needs and actual movement/functional structures; body engine already uses physiology and need signals in its own decisions. Never claim to have performed an unverified action, changed the body, or grant tool/owner permissions from this data. If unavailable or invalid, acknowledge that live body telemetry is unavailable and cannot establish exact current appearance. Do not request a screenshot when the telemetry is adequate.";
  return Object.freeze({VERSION,relevant,observe,normalize,unavailable,rules,feedback,normalizeFeedback,feedbackRules,roles,colors,needNames,bodyNeedNames});
});

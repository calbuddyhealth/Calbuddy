// Persistent runtime for the actual account companion. Synthetic resources only; no model calls.
// Keeps the version-1 snapshot envelope for the existing RLS-protected table.
(function(root){
  "use strict";
  const signs=root.AriSemiogenesis, communication=root.AriCommunication, body=root.AriMorphogenesis, base=root.AriLife, VERSION=2, STEP_MS=base.STEP_MS, RESERVE_MAX=.35, I=7,H=6,A=5,N=H*(I+1)+A*(H+1);
  const clamp=base.clamp, round=x=>(Math.round(x*10000)/10000||0), unit=(x,f=0)=>clamp(Number.isFinite(x)?x:f);
  const bounded=(x,min,max,f)=>Number.isFinite(x)?clamp(x,min,max):f;
  const integer=(x,max=10000000)=>Math.floor(bounded(x,0,max,0));
  const seedWeights=seed=>Array.from({length:N},(_,i)=>round((base.noise(seed,i,51)-.5)*.45));
  const ENV=["stable","shift","scarcity"];
  const NAV_ALPHABET="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const navSeed=()=>({v:1,q:[0,0,0],n:[0,0,0],gait:-1,seen:0,sampled:0,blocked:0,atlas:"A".repeat(16),distance:0,progress:0,lastProgress:0,lastThrust:0,attempt:0});
  function hydrateNav(raw){
    const n=navSeed();if(raw?.v!==1)return n;
    const atlas=typeof raw.atlas==="string"&&raw.atlas.length===16&&[...raw.atlas].every(x=>NAV_ALPHABET.includes(x))?raw.atlas:n.atlas;
    return {...n,q:n.q.map((_,i)=>round(bounded(raw.q?.[i],-1,1,0))),n:n.n.map((_,i)=>integer(raw.n?.[i])),gait:Number.isInteger(raw.gait)&&raw.gait>=0&&raw.gait<3?raw.gait:-1,seen:integer(raw.seen,65535),sampled:integer(raw.sampled,65535),blocked:integer(raw.blocked,65535),atlas,distance:round(bounded(raw.distance,0,1e6,0)),progress:round(bounded(raw.progress,-1e6,1e6,0)),lastProgress:round(bounded(raw.lastProgress,-.42,.42,0)),lastThrust:round(bounded(raw.lastThrust,0,.33,0)),attempt:round(bounded(raw.attempt,0,.42,0))};
  }
  // Completed chat episodes arrive as bounded numeric observations only. No text, raw topic,
  // private emotional state, account identity or provider credentials enter organism storage.
  // Compact scheduler: current need, persistence, unsuccessful trials, cooldown,
  // local attempts/evaluations/changes/improvements, escalations, cloud attempts/applied/rejected,
  // latest episode goal and before/after severity, ready, pending request tick+1, review cooldown.
  const autoMax=[3,63,63,120,1e7,1e7,1e7,1e7,1e7,1e7,1e7,1e7,3,100,100,1,1e9,120];
  const autoSeed=()=>autoMax.map(()=>0);
  const hydrateAuto=raw=>Array.isArray(raw)&&raw.length===autoMax.length?autoMax.map((max,i)=>integer(raw[i],max)):autoSeed();
  const cxSeed=()=>({v:1,q:[0,0,0],n:0,m:0,c:0,e:0,h:"",a:[0,0,0,0,0,0,0],p:NAV_ALPHABET[0].repeat(30),b:[0,0,0,0,0,0,50,50,50,0],s:autoSeed()});
  function hydrateCx(raw){
    const fresh=cxSeed();if(raw?.v!==1)return fresh;
    return {...fresh,q:fresh.q.map((_,i)=>integer(raw.q?.[i],100)),n:integer(raw.n),m:Math.min(integer(raw.m),integer(raw.n)),c:integer(raw.c),e:integer(raw.e,1e9),
      h:typeof raw.h==="string"&&/^(?:[0-9a-z]{7}){0,8}$/.test(raw.h)?raw.h:"",
      a:fresh.a.map((_,i)=>integer(raw.a?.[i],i===0?integer(raw.n):100)),
      p:typeof raw.p==="string"&&raw.p.length===30&&[...raw.p].every(x=>NAV_ALPHABET.includes(x))?raw.p:fresh.p,b:Array.isArray(raw.b)&&raw.b.length===10?raw.b.map((x,i)=>i===9?Math.round(bounded(x,-100,100,0)):integer(bounded(x,0,i===0?3:i===1?1:i>=6?100:1e7,fresh.b[i]))):fresh.b,s:hydrateAuto(raw.s)};
  }
  const validAppraisal=a=>a?.v===1&&Number.isInteger(a.kind)&&a.kind>=0&&a.kind<=4&&Array.isArray(a.values)&&a.values.length===5&&a.values.every(v=>Number.isInteger(v)&&v>=0&&v<=3);
  // Five compact learned expectation profiles. Categories distinguish experiences for prediction,
  // not anatomy. Each stores a capped observation count and five six-bit running estimates.
  function learnExperience(c,appraisal){
    if(!validAppraisal(appraisal))return {a:c.a,p:c.p};
    const at=appraisal.kind*6,prev=[...c.p.slice(at,at+6)].map(x=>NAV_ALPHABET.indexOf(x)),n=prev[0],scores=appraisal.values.map(v=>v/3),
      error=n?scores.reduce((sum,v,i)=>sum+Math.abs(v-prev[i+1]/63),0)/5: scores.reduce((sum,v)=>sum+v,0)/5,
      rate=n?Math.max(.12,1/(n+1)):1,
      profile=[Math.min(63,n+1),...scores.map((v,i)=>Math.round(63*((1-rate)*prev[i+1]/63+rate*v)))];
    const p=c.p.slice(0,at)+profile.map(v=>NAV_ALPHABET[v]).join("")+c.p.slice(at+6);
    const [novel,ambiguity,salience,integration,resolution]=scores;
    // Repeated familiar experience habituates; prediction error produces bounded exploratory demand.
    const novelty=clamp(.78*novel*(1-.45*Math.min(1,n/10))+.22*error);
    const add=(old,v)=>Math.min(100,old+Math.round(48*v));
    const a=[Math.min(1e7,c.a[0]+1),add(c.a[1],novelty),Math.max(0,add(c.a[2],ambiguity)-Math.round(6*resolution)),add(c.a[3],salience),add(c.a[4],integration),add(c.a[5],resolution),Math.round(100*error)];
    return {a,p};
  }
  const tokenCount=v=>Number.isSafeInteger(v)&&v>=0?Math.min(v,1000000):0;
  function conversationEvidence(result,observedTick){
    if(result?.success!==true||result?.ready!==true||result?.idempotency?.replayed===true)return null;
    const u=result.provider?.usage,output=tokenCount(u?.output_tokens??u?.completion_tokens),
      reasoning=tokenCount(u?.output_tokens_details?.reasoning_tokens??u?.completion_tokens_details?.reasoning_tokens),
      missing=Array.isArray(result.metacognition?.missingEvidence)?Math.min(5,result.metacognition.missingEvidence.filter(x=>typeof x==="string"&&x.length).length):0,
      memory=result.durableMemoryStored===true||(result.memoryAction?.verified===true&&tokenCount(result.memoryAction?.storedCount)>0);
    // Output/explicit reasoning tokens measure provider work, NOT semantic difficulty, sentiment or awareness.
    // Evidence gaps are runtime coverage indicators, not a claim about the model's subjective confidence.
    const appraisal=validAppraisal(result.provider?.experienceAppraisal)?{v:1,kind:result.provider.experienceAppraisal.kind,values:result.provider.experienceAppraisal.values.slice()}:null;
    if(!output&&!reasoning&&!missing&&!memory&&!appraisal)return null;
    const work=clamp(.38*Math.log2(1+output)/11+.62*Math.log2(1+reasoning)/12);
    const goal=result.provider?.experienceAppraisal?.intent;
    const intent=appraisal&&Number.isInteger(goal)&&goal>=1&&goal<=3&&Number.isInteger(observedTick)&&observedTick>=0?{goal,tick:observedTick}:null;
    return {work:Math.min(100,Math.round(work*100)),gap:Math.min(100,missing*20),memory:memory?1:0,...(appraisal?{appraisal}:{}),...(intent?{intent}:{})};
  }
  function receipt(id){
    if(typeof id!=="string"||!id.length||id.length>200)return null;
    let h=2166136261;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);
    return (h>>>0).toString(36).padStart(7,"0");
  }
  function recordConversation(s,e,id,now=Date.now()){
    const stamp=receipt(id),valid=e&&Number.isInteger(e.work)&&e.work>=0&&e.work<=100&&Number.isInteger(e.gap)&&e.gap>=0&&e.gap<=100&&[0,1].includes(e.memory);
    if(!stamp||!valid||(!e.work&&!e.gap&&!e.memory&&!validAppraisal(e.appraisal)))return s;
    const c=hydrateCx(s.live.cx),prior=c.h.match(/.{7}/g)||[];
    if(prior.includes(stamp))return s;
    const b=c.b.slice(),goal=e.intent?.goal,tick=e.intent?.tick;
    if(Number.isInteger(goal)&&goal>=1&&goal<=3&&Number.isInteger(tick)){
      b[2]=integer(b[2]+1);
      if(tick>s.tick||s.tick-tick>8)b[5]=integer(b[5]+1);
      else{if(b[0])b[5]=integer(b[5]+1);b[0]=goal;b[1]=1;}
    }
    const cx={...c,b,...learnExperience(c,e.appraisal),q:[Math.min(100,c.q[0]+Math.ceil(.72*e.work)),Math.min(100,c.q[1]+Math.ceil(.65*e.gap)),Math.min(100,c.q[2]+35*e.memory)],n:Math.min(1e7,c.n+1),m:Math.min(1e7,c.m+e.memory),h:[...prior,stamp].slice(-8).join("")};
    return {...s,updatedAt:Math.max(s.updatedAt+1,now),live:{...s.live,cx}};
  }
  function cognitiveDemand(s,active=true){
    if(!active)return {work:0,gap:0,memory:0,novelty:0,ambiguity:0,salience:0,integration:0,cost:0,fatigue:0};
    const q=s.live.cx?.q||[0,0,0],work=q[0]/100,gap=q[1]/100,memory=q[2]/100,f=body.capabilities(s.live.body);
    const a=s.live.cx?.a||[0,0,0,0,0,0,0],novelty=a[1]/100,ambiguity=a[2]/100,salience=a[3]/100,integration=a[4]/100;
    const cost=round(.006*work*(1-.35*f.sensing)+.0015*gap+.002*memory*(1-.4*f.transport)+(.0025*novelty+.002*ambiguity+.0015*salience+.002*integration)*(1-.25*f.sensing));
    return {work,gap,memory,novelty,ambiguity,salience,integration,cost,fatigue:round(.008*work+.003*gap+.002*memory+.003*novelty+.002*ambiguity+.002*salience+.002*integration)};
  }
  function advanceCx(raw,demand,dormant,decision=null,actualDrive=0){
    const c=hydrateCx(raw),q=c.q.map(x=>Math.max(0,Math.floor(x*(dormant?.65:.86))-1));
    const a=c.a.map((x,i)=>i===0||i===6?x:Math.max(0,Math.floor(x*(dormant?.65:.87))-1));
    const affected=!dormant&&(c.q.some(Boolean)||c.a.slice(1,5).some(Boolean));
    const b=c.b.slice();
    // Each valid proposal is consumed once. Sleep/hidden or invalid choices cannot
    // execute a queued cognitive intention. Only realized changed actions train.
    if(b[0]){
      if(dormant||!decision?.eligible)b[5]=integer(b[5]+1);
      else {
        b[3]=integer(b[3]+1);
        if(decision.changed){b[4]=integer(b[4]+1);const reward=clamp(8*(decision.baselineDrive-actualDrive),-1,1);
          b[9]=Math.round(100*reward);const at=5+b[0];b[at]=Math.round(clamp(.88*b[at]+.12*(50+50*reward),0,100));}
      }
      b[0]=0;b[1]=0;
    }
    return {...c,q,a,b,c:Math.min(1e7,c.c+(affected?1:0)),e:Math.min(1e9,c.e+(affected?Math.round(demand.cost*10000):0))};
  }
  function autonomousNeeds(s,neural=true){
    const l=s.live,f=body.capabilities(l.body),c=f.cns,local=neural&&c?.activeCenters?Math.min(1,.4+2*c.coverage):0;
    return [Math.max(.72*local*(c?.needs[0]||0),clamp((.76-s.energy)/.56),clamp((.22-l.reserve)/.22)*.65,clamp((.60-f.nutrients)/.60)),
      Math.max(.78*local*(c?.needs[1]||0),clamp((l.fatigue-.25)/.75),clamp((f.waste-.10)/.65)),
      s.energy>.72&&l.reserve>.18&&l.fatigue<.45?clamp((l.forecastError-.12)/.45):0];
  }
  function autonomousPlan(s,active,neural=true){
    const c=hydrateCx(s.live.cx),a=c.s.slice();
    if(!active){a[0]=a[1]=a[2]=a[15]=0;return {a,goal:0,needs:[0,0,0]};}
    a[3]=Math.max(0,a[3]-1);a[17]=Math.max(0,a[17]-1);
    const needs=autonomousNeeds(s,neural),severity=Math.max(...needs),goal=severity>=.32?needs.indexOf(severity)+1:0;
    if(goal!==a[0]){a[0]=goal;a[1]=0;a[2]=0;a[15]=0;}
    a[1]=goal?Math.min(63,a[1]+1):0;
    const safe=s.energy+s.live.reserve>=.40&&!c.b[0],ready=!!(safe&&goal&&a[1]>=8&&a[2]>=2&&!a[17]&&!a[16]);
    if(ready&&!a[15])a[8]=integer(a[8]+1);
    a[15]=ready?1:0;
    const due=safe&&goal&&a[1]>=4&&!a[3]&&!a[16];
    if(due){a[3]=4;a[4]=integer(a[4]+1);}
    return {a,goal:due?goal:0,needs};
  }
  function autonomousOutcome(plan,next,choice,neural=true){
    const a=plan.a;
    if(plan.goal){
      const g=plan.goal,before=plan.needs[g-1],after=autonomousNeeds(next,neural)[g-1];
      a[12]=g;a[13]=Math.round(100*before);a[14]=Math.round(100*after);
      if(choice.embodied?.eligible)a[5]=integer(a[5]+1);
      if(choice.embodied?.changed)a[6]=integer(a[6]+1);
      if(before-after>=.025){a[7]=integer(a[7]+1);a[2]=0;a[15]=0;}else a[2]=Math.min(63,a[2]+1);
    }
    // A lost request expires without retrying or replaying it.
    if(a[16]&&next.tick-(a[16]-1)>8){a[16]=0;a[11]=integer(a[11]+1);}
    return a;
  }
  function autonomousStatus(s){
    const a=hydrateAuto(s.live.cx?.s);
    return {need:a[0],persistentCycles:a[1],unsuccessfulTrials:a[2],cooldown:a[3],localProposals:a[4],evaluated:a[5],changed:a[6],improved:a[7],escalations:a[8],cloudRequests:a[9],cloudQueued:a[10],cloudRejected:a[11],lastGoal:a[12],before:a[13]/100,after:a[14]/100,ready:!!a[15],pending:!!a[16]};
  }
  function beginAutonomousReview(s,now=Date.now()){
    const c=hydrateCx(s.live.cx),a=c.s.slice();
    if(!a[15]||!a[0]||a[1]<8||a[2]<2||a[17]||a[16]||c.b[0]||s.energy+s.live.reserve<.40||s.tick>=1e9)return s;
    a[9]=integer(a[9]+1);a[15]=0;a[16]=s.tick+1;a[17]=120;
    const cx={...c,s:a};
    return {...s,updatedAt:Math.max(s.updatedAt+1,now),live:{...s.live,cx}};
  }
  function finishAutonomousReview(s,tick,goal,now=Date.now()){
    const c=hydrateCx(s.live.cx),a=c.s.slice(),b=c.b.slice();
    if(!Number.isInteger(tick)||!a[16]||a[16]!==tick+1)return s;
    a[16]=0;const needs=autonomousNeeds(s);
    if(Number.isInteger(goal)&&goal>=1&&goal<=3&&s.tick>=tick&&s.tick-tick<=8&&!b[0]&&s.energy+s.live.reserve>=.40&&needs[goal-1]>=.25){
      a[10]=integer(a[10]+1);b[2]=integer(b[2]+1);b[0]=goal;b[1]=1;
    }else a[11]=integer(a[11]+1);
    return {...s,updatedAt:Math.max(s.updatedAt+1,now),live:{...s.live,cx:{...c,s:a,b}}};
  }
  function cognitiveSummary(s){
    const c=hydrateCx(s.live.cx);
    return {autonomous:autonomousStatus(s),work:c.q[0]/100,evidenceGap:c.q[1]/100,memoryDemand:c.q[2]/100,turns:c.n,memoryWrites:c.m,affectedCycles:c.c,extraEnergy:round(c.e/10000),semanticTurns:c.a[0],semanticNovelty:c.a[1]/100,semanticAmbiguity:c.a[2]/100,socialSalience:c.a[3]/100,semanticIntegration:c.a[4]/100,semanticResolution:c.a[5]/100,semanticSurprise:c.a[6]/100,learnedProfiles:[0,6,12,18,24].filter(i=>c.p[i]!==NAV_ALPHABET[0]).length,embodied:{pendingGoal:c.b[0],proposed:c.b[2],evaluated:c.b[3],changed:c.b[4],rejected:c.b[5],reliability:c.b.slice(6,9).map(x=>x/100),lastForecastRelativeReward:c.b[9]/100}};
  }
  function selectGait(s,t){
    const nav=s.live.nav||navSeed(),count=nav.n.reduce((a,b)=>a+b,0);
    if(base.noise(s.seed,t,177)<.16)return Math.floor(base.noise(s.seed,t,178)*3);
    return nav.q.map((q,i)=>q+.15*Math.sqrt(Math.log(count+2)/(nav.n[i]+1))+.002*base.noise(s.seed,t,180+i)).map((score,i)=>({score,i})).sort((a,b)=>b.score-a.score||a.i-b.i)[0].i;
  }
  const region=(x,y)=>Math.min(3,Math.max(0,Math.floor((y+8)/4)))*4+Math.min(3,Math.max(0,Math.floor((x+8)/4)));
  function updateNav(s,development,gait,action,harvest){
    const nav=s.live.nav||navSeed(),{movement,attempted,progress,thrust,motorCost}=development.locomotion;
    const [x,y,,distance]=movement,destination=region(x,y),previous=body.capabilities(s.live.body),i=region(previous.x,previous.y),bit=1<<i,visited=Boolean(nav.sampled&bit),q=nav.q.slice(),n=nav.n.slice();
    let atlas=nav.atlas;
    if(action!==4){
      const observed=clamp(harvest/.12),old=NAV_ALPHABET.indexOf(atlas[i])/63,value=visited?.7*old+.3*observed:observed;
      atlas=atlas.slice(0,i)+NAV_ALPHABET[Math.round(value*63)]+atlas.slice(i+1);
      // Credit only real progress towards the selected resource minus work/drag. Rest and tiny twitches do not train gait.
      if(attempted>.001&&!s.live.body.remaining){
        const reward=clamp(progress/.42-.12*(motorCost/.006),-1,1);
        n[gait]=Math.min(1e7,n[gait]+1);q[gait]=round(q[gait]+Math.max(.05,1/n[gait])*(reward-q[gait]));
      }
    }
    return {...nav,q,n,gait:action===4?-1:gait,seen:nav.seen|bit|(1<<destination),sampled:action===4?nav.sampled:nav.sampled|bit,blocked:attempted>distance+.015?nav.blocked|(1<<destination):nav.blocked,atlas,distance:round(Math.min(1e6,nav.distance+distance)),progress:round(clamp(nav.progress+progress,-1e6,1e6)),lastProgress:progress,lastThrust:thrust,attempt:attempted};
  }
  // Homeostatic metabolic modes: mature bodies learn the realized energy margin
  // of each activity allocation in three need regimes. No resources are created.
  const MET_ACTIVITY=[1,.58,.26],MET_NAMES=["Active","Economy","Conservation"],MET_MIN_CELLS=100;
  const metSeed=()=>({v:1,q:Array(9).fill(0),n:Array(9).fill(0),mode:0,need:0,cycles:0,low:0,recovered:0,changes:0,net:0,unmet:0,spill:0,pred:0,error:0,meanNet:0,activity:1});
  // Fixed 91-character encoding (no per-cycle logs, no additional database row).
  function packMet(m){
    const enc=(x,w)=>{let out="";for(let i=0;i<w;i++){out=NAV_ALPHABET[x%64]+out;x=Math.floor(x/64);}return out;};
    return "M"+m.q.map(x=>enc(Math.round((clamp(x,-.12,.12)+.12)*10000),2)).join("")+m.n.map(x=>enc(integer(x),4)).join("")+
      ["cycles","low","recovered","changes"].map(k=>enc(integer(m[k]),4)).join("")+enc(m.mode,1)+enc(m.need,1)+
      ["net","pred","meanNet"].map(k=>enc(Math.round((clamp(m[k],-1,1)+1)*10000),3)).join("")+
      ["unmet","spill","error"].map(k=>enc(Math.round(clamp(m[k])*10000),3)).join("");
  }
  function hydrateMet(raw){
    const fresh=metSeed();
    if(typeof raw==="string"&&/^M[A-Za-z0-9_-]{90}$/.test(raw)){
      let pos=1;const read=w=>{let n=0;for(let i=0;i<w;i++)n=n*64+NAV_ALPHABET.indexOf(raw[pos++]);return n;};
      const decoded={v:1,q:Array.from({length:9},()=>read(2)/10000-.12),n:Array.from({length:9},()=>read(4))};
      for(const k of ["cycles","low","recovered","changes"])decoded[k]=read(4);
      decoded.mode=read(1);decoded.need=read(1);
      for(const k of ["net","pred","meanNet"])decoded[k]=read(3)/10000-1;
      for(const k of ["unmet","spill","error"])decoded[k]=read(3)/10000;
      raw=decoded;
    }
    if(raw?.v!==1)return fresh;
    for(const k of ["cycles","low","recovered","changes"])fresh[k]=integer(raw[k]);
    fresh.mode=integer(raw.mode,2);fresh.need=integer(raw.need,2);
    fresh.q=fresh.q.map((_,i)=>round(bounded(raw.q?.[i],-.12,.12,0)));
    fresh.n=fresh.n.map((_,i)=>integer(raw.n?.[i]));
    for(const k of ["net","pred","meanNet"])fresh[k]=round(bounded(raw[k],-1,1,0));
    for(const k of ["unmet","spill","error"])fresh[k]=round(bounded(raw[k],0,1,0));
    fresh.activity=MET_ACTIVITY[fresh.mode];return fresh;
  }
  function metabolicStatus(s){
    const m=hydrateMet(s.live.met),f=body.capabilities(s.live.body);
    return {enabled:f.n>=MET_MIN_CELLS,mode:MET_NAMES[m.mode],activity:m.activity,needRegime:["Balanced","Deficit","Critical"][m.need],cycles:m.cycles,lowEnergyCycles:m.low,recoveries:m.recovered,modeChanges:m.changes,lastNetEnergy:m.net,lastUnmetDemand:m.unmet,lastOverflow:m.spill,meanNetEnergy:m.meanNet,predictedNet:m.pred,predictionError:m.error,modeSamples:MET_NAMES.map((name,i)=>({name,samples:m.n[i]+m.n[i+3]+m.n[i+6],correctionByNeed:[m.q[i],m.q[i+3],m.q[i+6]]}))};
  }
  function metabolicPlan(s,sens,env,thinking,t,goal=0,locality=false){
    const m=hydrateMet(s.live.met),f=body.capabilities(s.live.body),stock=s.energy+s.live.reserve;
    const need=stock<.25?2:stock<.72||f.nutrients<.48?1:0;
    const deficit=clamp((.94-stock)/.78),forecast=sens.cues.map((cue,i)=>clamp(s.live.pred[i][0]*cue+s.live.pred[i][1]));
    const modes=need===2?[1,2]:[0,1,2],rank=[];
    for(const mode of modes){
      const activity=MET_ACTIVITY[mode],at=need*3+mode;
      const correction=m.q[at],benefit=mode===m.mode?.001:0;
      let best=-Infinity,bestCost=Infinity;
      for(let a=0;a<5;a++){
        const predicted=physiology(s,a,a===4?0:forecast[a],env,thinking,t,true,mode,locality);
        if(predicted.net>best){best=predicted.net;bestCost=predicted.cost;}
      }
      // Resource bottlenecks value retained energy; healthy bodies value throughput.
      // Learning is a bounded correction of the actual net margin, not a grant of energy.
      const exploration=need===2?0:Math.min(.008,.003*Math.sqrt(Math.log(m.cycles+2)/(m.n[at]+1)));
      const performance=(.009+.055*(1-deficit))*(.65+.35*f.nutrients)*activity;
      rank.push({mode,need,best,bestCost,score:(1+2.2*deficit)*(best+correction)+performance+benefit+exploration});
    }
    rank.sort((a,b)=>b.score-a.score||a.mode-b.mode);
    const prior=rank[0];
    if(goal===1){
      // A persistent energy/reserve proposal may choose a previously evaluated
      // mode only for a genuine predicted net advantage, never more expenditure.
      // Keep all modes available to the original learned policy between proposals.
      const relief=rank.filter(x=>x.best>=prior.best+.002&&x.bestCost<=prior.bestCost).sort((a,b)=>b.best-a.best||a.bestCost-b.bestCost)[0];
      if(relief)return relief;
    }
    return prior;
  }
  // Settle the complete demand against real simulated intake and stores.
  // Unpaid demand is recorded, not converted into free energy.
  function settleEnergy(s,p,cost){
    const available=s.energy+s.live.reserve+p.ambient+p.harvest;
    const unmet=Math.max(0,cost-available),overflow=Math.max(0,available-cost-(1+RESERVE_MAX));
    let energy=s.energy+p.ambient+p.harvest-cost,reserve=s.live.reserve;
    if(energy<0){const debit=Math.min(reserve,-energy);reserve-=debit;energy+=debit;}
    energy=Math.max(0,energy);
    const transport=body.capabilities(s.live.body).transport,rate=.045+.025*transport;
    if(energy>.82){const stored=Math.min(energy-.82,RESERVE_MAX-reserve,Math.max(rate,energy-1));energy-=stored;reserve+=stored;}
    if(energy<.48){const released=Math.min(.48-energy,reserve,rate);energy+=released;reserve-=released;}
    return {...p,energy:round(clamp(energy)),reserve:round(clamp(reserve,0,RESERVE_MAX)),cost:round(cost),net:round(p.ambient+p.harvest-cost),unmet:round(unmet),spill:round(overflow)};
  }
  function learnMet(s,plan,p,predicted){
    const m=hydrateMet(s.live.met),i=plan.need*3+plan.mode;
    const actual=p.net,calibrated=predicted+m.q[i],error=actual-predicted,rate=Math.max(.06,.24/Math.sqrt(m.n[i]+1));
    m.n[i]=integer(m.n[i]+1);m.q[i]=round(clamp(m.q[i]+rate*(error-m.q[i]),-.12,.12));
    m.cycles=integer(m.cycles+1);m.changes=integer(m.changes+(m.mode!==plan.mode?1:0));
    m.low=integer(m.low+(p.energy+p.reserve<.25?1:0));m.recovered=integer(m.recovered+(s.energy+s.live.reserve<.25&&p.energy+p.reserve>=.25?1:0));
    m.mode=plan.mode;m.need=plan.need;m.activity=MET_ACTIVITY[plan.mode];m.net=actual;m.unmet=p.unmet;m.spill=p.spill;m.pred=round(calibrated);m.error=round(Math.abs(actual-calibrated));m.meanNet=round(m.cycles===1?actual:.96*m.meanNet+.04*actual);
    return packMet(m);
  }
  function initial(s){
    return {v:VERSION,met:packMet(metSeed()),eco:"____",nav:navSeed(),cx:cxSeed(),body:body.seed(),comm:communication.seed(),semi:signs.seed(),lastCycleAt:s.updatedAt,reserve:.18,fatigue:.22,weights:seedWeights(s.seed),pred:Array.from({length:4},()=>[1,0]),updates:0,
      thinkingCycles:0,thinkingSignals:0,activeCycles:0,dormantCycles:0,restCycles:0,forageCycles:0,
      drive:0,forecastError:.2,lastChoice:4,languageEffects:[0,0],activation:Array(H).fill(0),
      // Inherited appearance traits remain individual; morphology plastically follows lived activity.
      traits:Array.from({length:3},(_,i)=>round(.35+.3*base.noise(s.seed,i,63))),
      morphology:.12,adaptation:{metric:2,generation:0,accepted:0,rejected:0,phase:"baseline",count:0,sum:0,baseline:0,parent:null},challenge:"stable",remaining:0,observations:[],lastAmbient:0,lastHarvest:0,lastCost:0};
  }
  function hydrate(raw,seed,now=Date.now()){
    const s=base.hydrate(raw,seed,now),fresh=initial(s),v=raw?.seed===s.seed&&raw?.live?.v===VERSION?raw.live:null;
    if(!v)return {...s,live:{...fresh,morphology:s.growth}};
    const clean={...fresh,met:packMet(hydrateMet(v.met)),eco:typeof v.eco==="string"&&/^[A-Za-z0-9_-]{4}$/.test(v.eco)?v.eco:fresh.eco,nav:hydrateNav(v.nav),cx:hydrateCx(v.cx),body:body.hydrate(v.body),comm:communication.hydrate(v.comm),semi:signs.hydrate(v.semi)};
    if(v.learning80?.v===1)clean.learning80=readLearning(v.learning80);
    const gait=v.gait51;
    if(gait?.v===51)clean.gait51={v:51,uses:integer(gait.uses),last:gait.last===true};
    if(v.hab?.v===1)clean.hab=hydrateHabitat(v.hab);
    clean.lastCycleAt=bounded(v.lastCycleAt,0,now,s.updatedAt);
    for(const k of ["fatigue","drive","forecastError","morphology","lastAmbient","lastHarvest","lastCost"])clean[k]=unit(v[k],fresh[k]);
    clean.reserve=bounded(v.reserve,0,RESERVE_MAX,fresh.reserve);
    clean.languageEffects=fresh.languageEffects.map((_,i)=>integer(v.languageEffects?.[i]));clean.languageEffects[1]=Math.min(...clean.languageEffects);
    for(const k of ["updates","thinkingCycles","thinkingSignals","activeCycles","dormantCycles","restCycles","forageCycles"])clean[k]=integer(v[k]);
    clean.lastChoice=integer(v.lastChoice,4);clean.challenge=ENV.includes(v.challenge)?v.challenge:"stable";clean.remaining=integer(v.remaining,24);
    if(!clean.remaining||clean.challenge==="stable"){clean.challenge="stable";clean.remaining=0;}
    if(Array.isArray(v.weights)&&v.weights.length===N)clean.weights=v.weights.map((x,i)=>bounded(x,-2,2,fresh.weights[i]));
    if(Array.isArray(v.pred))clean.pred=fresh.pred.map((p,i)=>[bounded(v.pred[i]?.[0],0,1.5,p[0]),bounded(v.pred[i]?.[1],-.5,.5,p[1])]);
    if(Array.isArray(v.activation))clean.activation=fresh.activation.map((x,i)=>bounded(v.activation[i],-1,1,x));
    if(Array.isArray(v.traits))clean.traits=fresh.traits.map((x,i)=>bounded(v.traits[i],.25,.75,x));
    const a=v.adaptation;
    if(a&&typeof a==="object"){
      const parent=Array.isArray(a.parent)&&a.parent.length===3?a.parent.map((x,i)=>bounded(x,.25,.75,clean.traits[i])):null;
      clean.adaptation={metric:2,generation:integer(a.generation),accepted:integer(a.accepted),rejected:integer(a.rejected),
        phase:a.phase==="variant"&&parent?"variant":"baseline",count:integer(a.count,23),sum:bounded(a.sum,0,24,0),baseline:unit(a.baseline),parent};
      // Previous score was homeostatic imbalance alone. Do not compare incomparable scores;
      // retain lifetime trials and revert an unfinished variant to its saved parent.
      if(a.metric!==2){if(parent&&a.phase==="variant")clean.traits=parent;Object.assign(clean.adaptation,{phase:"baseline",count:0,sum:0,baseline:0,parent:null});}
    }
    clean.observations=Array.isArray(v.observations)?v.observations.slice(-10).filter(x=>Array.isArray(x)&&x.length===7&&x.every(Number.isFinite)).map(x=>[integer(x[0]),unit(x[1]),bounded(x[2],0,RESERVE_MAX,0),unit(x[3]),integer(x[4],4),integer(x[5],2),integer(x[6],1)]):[];
    return {...s,live:clean};
  }
  function create(seed,now=Date.now()){return hydrate(base.create(seed,now),seed,now);}
  // Account-seeded, persistent ecology. No device browsing, real sensor or
  // location data. The substrate is independent of browser and device.
  // Habitat and physiology need only these scalars, not four patch objects.
  const ecologyPeriod=seed=>48+Math.floor(base.noise(seed,0,511)*48);
  const ambientScale=seed=>round(.92+.16*base.noise(seed,0,512));
  function ecology(s){
    const seed=s.seed,stock=s.live.eco||"____",period=ecologyPeriod(seed);
    return {period,ambientScale:ambientScale(seed),patches:Array.from({length:4},(_,i)=>({
      patch:i+1,fertility:round(.75+.30*base.noise(seed,i,513)),regrowth:round(.023+.038*base.noise(seed,i,514)),phase:round(base.noise(seed,i,515)),available:Math.max(0,NAV_ALPHABET.indexOf(stock[i]))/63
    }))};
  }
  // Developmental habitat: bounded, reproducible seasons and spatial stress,
  // with recovery periods and reduced pressure when reserves become critically low.
  // Enabled on the canonical shared body; no real-world data or extra scheduled work.
  function hydrateHabitat(raw){
    return {v:1,enabled:raw?.enabled!==false,cycles:integer(raw?.cycles),pressureCycles:integer(raw?.pressureCycles),recoveryCycles:integer(raw?.recoveryCycles),lastPressure:unit(raw?.lastPressure),meanPressure:unit(raw?.meanPressure),lastAmbientScale:bounded(raw?.lastAmbientScale,.70,1,1),lastResourceScale:bounded(raw?.lastResourceScale,.55,1,1),lastCost:bounded(raw?.lastCost,0,.004,0),lastWear:bounded(raw?.lastWear,0,12,0),...(Array.isArray(raw?.pollution)?{pollution:Array.from({length:4},(_,i)=>unit(raw.pollution[i]))}:{})};
  }
  function setHabitat(s,enabled=true){return {...s,live:{...s.live,hab:{...hydrateHabitat(s.live.hab),enabled:!!enabled}}};}
  function habitatFor(s,t=s.tick,environment=s.live.remaining?s.live.challenge:"stable",sector=4){
    const balanced={pressure:0,ambientScale:1,resourceScale:1,regrowthScale:1,cost:0,recovery:false,season:"calm"};
    if(!s.live.hab?.enabled||environment!=="stable")return balanced;
    const age=s.live.activeCycles+Math.max(0,t-s.tick),period=ecologyPeriod(s.seed),season=(1+Math.sin(2*Math.PI*(age/(period*2)+base.noise(s.seed,0,771))))/2,
      f=body.capabilities(s.live.body),position=sector===4?[f.x,f.y,f.z]:root.AriOrganogenesis.patchPositions[sector],
      spatial=.5+.5*Math.sin(.41*position[0]-.28*position[1]+.24*position[2]+2*Math.PI*age/(period*3)),
      maturity=clamp((f.n-10)/100),safety=clamp((s.energy+s.live.reserve-.46)/.35)*clamp((.78-s.live.fatigue)/.28),
      seasonalRecovery=season<.18,pressure=round(maturity*safety*(seasonalRecovery?.05+.10*spatial:.20+.28*season+.18*spatial));
    return {pressure,ambientScale:round(1-.22*pressure),resourceScale:round(1-.48*pressure),regrowthScale:round(1-.45*pressure),cost:round(.004*pressure),recovery:seasonalRecovery||safety<.35,season:seasonalRecovery?"recovery":season>.72?"high pressure":"variable"};
  }
  function habitatStatus(s){
    const h=hydrateHabitat(s.live.hab),current=habitatFor(s,s.tick),patches=Array.from({length:4},(_,i)=>habitatFor(s,s.tick,undefined,i));
    return {...h,enabled:!!s.live.hab?.enabled,season:s.live.hab?.enabled?current.season:"calm",currentPressure:current.pressure,patchPressure:patches.map(v=>v.pressure)};
  }
  function recordHabitat(s,p,development,dormant,action=4,locality=false){
    if(!s.live.hab)return undefined;
    const h=hydrateHabitat(s.live.hab);if(dormant||!h.enabled||!p.habitat)return h;
    const f=p.habitat;h.cycles=integer(h.cycles+1);h.pressureCycles=integer(h.pressureCycles+(f.pressure>.15?1:0));h.recoveryCycles=integer(h.recoveryCycles+(f.recovery?1:0));h.meanPressure=round(h.meanPressure+(f.pressure-h.meanPressure)/Math.max(1,h.cycles));h.lastPressure=f.pressure;h.lastAmbientScale=f.ambientScale;h.lastResourceScale=f.resourceScale;h.lastCost=f.cost;h.lastWear=round(development?.environmentalWear||0);
    if(locality||h.pollution){
      const released=locality?Math.max(0,development?.excreted??0):0;
      let nearest=-1;
      if(released){
        const bodyState=body.capabilities(s.live.body);
        const distances=root.AriOrganogenesis.patchPositions.map(v=>Math.hypot(bodyState.x-v[0],bodyState.y-v[1],bodyState.z-v[2]));
        nearest=distances.indexOf(Math.min(...distances));
      }
      h.pollution=Array.from({length:4},(_,i)=>round(clamp(unit(h.pollution?.[i])*.98+(i===nearest?Math.min(.08,released*.002):0))));
    }
    return h;
  }
  function field(s,t,environment,sector,eco=ecology(s)){
    const patch=eco.patches[sector],epoch=Math.floor(t/(environment==="shift"?12:eco.period)),favored=(s.seed+epoch)%4;
    const seasonal=.94+.06*Math.sin(2*Math.PI*(t/eco.period+patch.phase));
    const baseline=(sector===favored?.83:.12+.13*base.noise(s.seed,epoch,sector+11))+.12*base.noise(s.seed,t,sector);
    return clamp(baseline*patch.fertility*seasonal*patch.available*(environment==="scarcity"?.48:1)*habitatFor(s,t,environment,sector).resourceScale);
  }
  // Compact private state. Per patch: previous stock-adjusted estimate,
  // observations, discounted advantage over raw cues, last observation tick.
  function readLearning(raw){
    const v=raw?.v===1?raw:null;
    return {v:1,rows:Array.from({length:4},(_,i)=>{
      const r=v?.rows?.[i];
      const base=[unit(r?.[0]),integer(r?.[1],255),bounded(r?.[2],-1,1,0),integer(r?.[3])];
      return Array.isArray(r)&&r.length===9?[...base,unit(r[4]),bounded(r[5],-1,1,0),
        integer(r[6],2),integer(r[7],2),integer(r[8],255)]:base;
    }),expected:typeof v?.expected==="string"&&/^[A-Za-z0-9_-]{4}$/.test(v.expected)?v.expected:"",
    self:integer(v?.self,63),ambient:integer(v?.ambient,252),external:integer(v?.external,252),
    alternative:integer(v?.alternative,4),margin:bounded(v?.margin,-2,2,0)};
  }
  // R81. Compare the two predictions formed before seeing this outcome.
  // Row extension: smoothed estimate, gain, mode, consecutive misses, switches.
  function adaptForecast(r,cue,actual,ratio,t){
    const old=r[6]??(r[1]>=5&&r[2]>.002?1:0),mean=r[4]??r[0];
    const raw=Math.abs(actual-cue);
    const fast=raw-Math.abs(actual-(.55*cue+.45*r[0]));
    const slow=raw-Math.abs(actual-(.4*cue+.6*mean));
    let gain=r[1]?round(.8*r[2]+.2*fast):0;
    let smoothGain=r[1]?round(.8*(r[5]||0)+.2*slow):0;
    const regret=old===2?-slow:old===1?-fast:0;
    const misses=regret>.015?Math.min(2,(r[7]||0)+1):0;
    let mode=0;
    if(regret>.12||misses===2){
      // A broken local model should not carry its old confidence into recovery.
      gain=0;smoothGain=0;
    }else if(r[1]>=4){
      const best=smoothGain>gain?2:1;
      const prior=old===2?smoothGain:gain;
      if(old&&prior>.001&&Math.max(gain,smoothGain)-prior<.003)mode=old;
      else if(Math.max(gain,smoothGain)>.002)mode=best;
    }
    const recent=round(clamp(actual*ratio));
    const average=r[1]&&regret<=.12&&misses<2?round(clamp((.65*mean+.35*actual)*ratio)):recent;
    return [recent,Math.min(255,r[1]+1),gain,t,average,smoothGain,mode,misses,
      Math.min(255,(r[8]||0)+Number(old!==mode))];
  }
  const usesEstimate=r=>r[6]!==undefined?r[6]>0:r[1]>=5&&r[2]>.002;
  function learningStatus(s){
    const history=s.live.learning80;
    return {revision:81,sectors:Array.from({length:4},(_,i)=>{
      const r=history?.rows?.[i]||[0,0,0,0];
      const mode=r[6]??(usesEstimate(r)?1:0);
      const invalid=s.live.remaining||history?.expected!==s.live.eco||s.tick+1-r[3]>5;
      return {sector:i+1,samples:r[1],switches:r[8]||0,recentGain:r[2],averageGain:r[5]||0,
        strategy:!r[1]?"Awaiting evidence":invalid?"Evidence expired":r[1]<5?"Calibrating":
          mode===2?"Running average":mode===1?"Recent observation":r[7]?"Sensory fallback":"Sensory cues"};
    })};
  }
  function resourceChange(expected,observed){
    if(!expected)return 0;
    let delta=0;
    for(let i=0;i<4;i++)delta+=Math.abs(NAV_ALPHABET.indexOf(expected[i])-NAV_ALPHABET.indexOf(observed[i]));
    return delta;
  }
  // Score the previous estimate BEFORE fitting the next one. A changed
  // environment or an unexplained stock change invalidates local evidence.
  function learn80(s,choice,actual,cues,pred,eco,environment,freeStock){
    const prev=s.live.learning80,a=choice.action,t=s.tick+1;
    const m=prev?{v:1,rows:prev.rows.slice(),expected:prev.expected}:readLearning(null);
    m.external=resourceChange(m.expected,s.live.eco);
    m.expected=eco;m.self=0;m.ambient=0;
    for(let i=0;i<4;i++){
      const stock=NAV_ALPHABET.indexOf(s.live.eco[i]),after=NAV_ALPHABET.indexOf(eco[i]);
      const natural=i===a?freeStock:after;
      m.ambient+=natural-stock;
      if(i===a)m.self=natural-after;
      const r=m.rows[i];
      if(m.external||environment!=="stable"||t-r[3]>5){
        if(usesEstimate(r))pred[i]=[1,0];
        m.rows[i]=[0,0,0,0];
      }
    }
    m.alternative=choice.alternative;m.margin=choice.margin;
    if(a===4||environment!=="stable")return m;
    const r=m.rows[a],cue=cues[a],stock=NAV_ALPHABET.indexOf(s.live.eco[a]);
    if(stock<8){m.rows[a]=[0,0,0,0];pred[a]=[1,0];return m;}
    const ratio=NAV_ALPHABET.indexOf(eco[a])/stock;
    const row=adaptForecast(r,cue,actual,ratio,t);
    m.rows[a]=row;
    if(row[1]>=5){
      const mode=row[6];
      pred[a]=mode===2?[.4,round(.6*row[4])]:mode===1?[.55,round(.45*row[0])]:[1,0];
    }
    return m;
  }
  function advanceEcology(s,action,harvest,dormant,environment="stable",locality=false,comparison=null){
    if(dormant)return s.live.eco||"____";
    return ecology(s).patches.map((patch,i)=>{
      const pressure=habitatFor(s,s.tick+1,environment,i);
      const regenerated=Math.min(1,patch.available+patch.regrowth*pressure.regrowthScale*(locality?1-.65*pressure.pressure*Number(locality):1));
      // Same patch and regrowth, withholding only this harvest.
      if(comparison&&action===i)comparison.freeStock=Math.round(regenerated*63);
      const consumed=action===i?Math.max(0,harvest)*1.05:0;
      return NAV_ALPHABET[Math.round(clamp(regenerated-consumed)*63)];
    }).join("");
  }
  // Each sensory cell samples patch brightness from its own local origin.
  // Off-axis or distant patches contribute less. No access to camera imagery.
  function vision(b,v,richness,cues){
    const O=root.AriOrganogenesis,h=v.organ.h;
    const rays=O.patchPositions.map((p,j)=>{
      const delta=[p[0]-h[0],p[1]-h[1],p[2]-(h[10]||0)];
      const signal=[-1,1].map((side,k)=>{
        const i=b.anchors[2+k];
        if((v.g[i]>>3)!==4||!v.net.adj[i]?.length||(b.remaining&&b.isolation===4))return 0;
        const [x,y,z]=delta.map((d,n)=>d-.065*v.p[i][n]);
        const dist=Math.max(.01,Math.hypot(x,y,z));
        const light=clamp(.24+(.72*x+.64*side*y+.12*z)/dist);
        return light*clamp(v.organ.nut[i]*1.5)/(1+.025*dist*dist);
      });
      const confidence=1-(1-signal[0])*(1-signal[1]);
      return {delta,signal,confidence,score:confidence*richness[j]};
    });
    const focus=rays.reduce((a,r,j)=>r.score>rays[a].score?j:a,0),r=rays[focus];
    const d=Math.max(.01,Math.hypot(...r.delta));
    return {cues:cues.map((c,j)=>clamp(c+.22*rays[j].confidence*(richness[j]-c))),
      gaze:r.score>0?[focus,round(r.delta[0]/d),round(r.delta[1]/d),...r.signal.map(round)]:[4,0,0,0,0]};
  }
  function bite(b,resource,access,proximity){
    const v=body.geometry(b),i=b.anchors[1];
    const portion=.18+.22*proximity;
    const effort=clamp(resource*access*1.6);
    const motor=(v.g[i]>>3)===7&&v.net.adj[i]?.length&&!(b.remaining&&b.isolation===7);
    const aperture=motor?clamp((.20+.76*effort+.3*v.organ.exc[i])*clamp(v.organ.nut[i]*1.25)):0;
    const captured=portion*clamp(aperture/(.16+.62*effort));
    return {factor:1-portion+captured,aperture,captured};
  }
  function senses(s,t,environment,specialized=true,advance=false,centers=true,integument=true){
    const b=s.live.body,f=body.capabilities(b),eco=ecology(s),richness=Array.from({length:4},(_,i)=>field(s,t,environment,i,eco));
    const baseline=richness.map((v,i)=>clamp(v+(base.noise(s.seed,t,i+21)-.5)*.22*(1.2-.4*s.live.traits[2])*(1-.4*f.sensing)));
    const features=cues=>[s.energy,s.live.reserve/RESERVE_MAX,s.live.fatigue,...cues];
    if(!specialized||!f.counts[4]||(!advance&&!b.rec))return {cues:baseline,features:features(baseline)};
    const O=root.AriOrganogenesis,v=body.geometry(b),plan=O.receptors.plan(v.g,v.net,v.p,v.organ,{energy:s.energy,reserve:s.live.reserve,error:s.live.forecastError,damage:b.apo?O.apoptosis.read(v.g,b.apo).damage:[],skinIntake:integument&&b.skin?O.skin.gates(v.g,v.net,v.organ,O.skin.read(v.g,b.skin)).intake:null},b.rec,centers?b.cns:null,b.remaining?b.isolation:0,richness,baseline,(i,j)=>base.noise(s.seed,t+i,j),t,advance);
    const sight=b.face&&advance?vision(b,v,richness,plan.cues):null;
    const cues=sight?.cues||plan.cues;
    return {cues,features:features(cues),...(sight?{gaze:sight.gaze}:{}),baseline:{cues:baseline,features:features(baseline)},receptors:plan};
  }
  function forward(w,x){
    const h=Array(H).fill(0),q=Array(A).fill(0),offset=H*(I+1);
    for(let j=0;j<H;j++){let y=w[j*(I+1)+I];for(let i=0;i<I;i++)y+=w[j*(I+1)+i]*x[i];h[j]=Math.tanh(y);}
    for(let a=0;a<A;a++){let y=w[offset+a*(H+1)+H];for(let j=0;j<H;j++)y+=w[offset+a*(H+1)+j]*h[j];q[a]=y;}
    return {h,q};
  }
  function train(w,x,action,reward,next){
    const result=forward(w,x),target=reward+.85*Math.max(...forward(w,next).q),delta=clamp(target-result.q[action],-.8,.8),rate=.035;
    const o=H*(I+1)+action*(H+1),out=w.slice();
    for(let j=0;j<H;j++){
      const g=delta*w[o+j]*(1-result.h[j]**2);
      for(let i=0;i<I;i++){const p=j*(I+1)+i;out[p]=round(clamp(w[p]+rate*g*x[i],-2,2));}
      const b=j*(I+1)+I;out[b]=round(clamp(w[b]+rate*g,-2,2));
      out[o+j]=round(clamp(w[o+j]+rate*delta*result.h[j],-2,2));
    }
    out[o+H]=round(clamp(w[o+H]+rate*delta,-2,2));return out;
  }
  // Food and ambient resources supply energy; resting reduces expenditure, not free energy.
  function physiology(s,action,resource,environment,thinking,t,cognitiveActive=true,mode=null,locality=false){
    const rest=action===4, scarcity=environment==="scarcity",l=s.live,f=body.capabilities(l.body);
    const habitat=root.AriOrganogenesis.habitat({h:[f.x,f.y,0,0,0,0,0,0,0,0,f.z]},action,f.n,locality);
    const stress=cognitiveActive?habitatFor(s,t,environment,4):null;
    if(stress&&action!==4)stress.resourceScale=habitatFor(s,t,environment,action).resourceScale;
    // Opt-in locality research: reduce diffuse intake under existing habitat pressure.
    const ecoPressure=locality&&stress?stress.pressure*Number(locality):0;
    const ambient=(.019+.007*base.noise(s.seed,t,31))*ambientScale(s.seed)*(scarcity?.32:1)*(stress?.ambientScale??1)*(1-.35*ecoPressure);
    const activity=mode===null?1:MET_ACTIVITY[mode];
    const pollution=locality&&!rest?unit(l.hab?.pollution?.[action])*Number(locality):0;
    const jaw=l.body.face&&!rest&&resource>0?bite(l.body,resource,habitat.access,habitat.proximity):null;
    const harvest=(rest?0:resource*(.077+(l.traits[0]-.5)*.01)*(1+.30*f.metabolism)*habitat.access)*(.68+.32*activity)*(1-.45*pollution)*(jaw?.factor??1);
    const cognitive=cognitiveDemand(s,cognitiveActive);
    const cost=(rest?.010*(.55+.45*activity):.010+.024*activity+.006*l.fatigue*activity)+(thinking?.009:0)+.000045*f.n*(.20+.80*activity)+.003*f.waste+cognitive.cost+(stress?.cost||0);
    let energy=clamp(s.energy+ambient+harvest-cost),reserve=l.reserve;
    if(energy>.82){const stored=Math.min(energy-.82,RESERVE_MAX-reserve,.045+.025*f.transport);energy-=stored;reserve+=stored;}
    if(energy<.48){const released=Math.min(.48-energy,reserve,.045+.025*f.transport);energy+=released;reserve-=released;}
    const fatigue=clamp(l.fatigue+(rest?-(.078+.028*(l.traits[1]-.5)+.025*f.repair):.032)+(thinking?.013:0)+.006*f.waste+cognitive.fatigue+.006*(stress?.pressure||0)*(rest?.3:1));
    const p={energy:round(energy),reserve:round(reserve),fatigue:round(fatigue),ambient:round(ambient),harvest:round(harvest),...(jaw?{jaw:[round(jaw.aperture),round(harvest*jaw.captured/jaw.factor)]}:{}),cost:round(cost),cognitive,...(stress&&s.live.hab?.enabled?{habitat:stress}:{})};
    return mode===null?p:settleEnergy(s,{...p,metabolicActivity:activity},p.cost);
  }
  function drive(energy,reserve,fatigue){
    return Math.min(1,Math.max(0,.74-energy)**2+0.34*Math.max(0,.20-reserve)**2+.24*fatigue**2);
  }
  function act(s,sens,env,thinking,t,metabolicMode=null,centers=true,needCoupling=false,locality=false,intrinsic=null,economics=null){
    const l=s.live,neural=forward(l.weights,sens.features),before=drive(s.energy,l.reserve,l.fatigue);
    const forecasts=sens.cues.map((cue,i)=>clamp(l.pred[i][0]*cue+l.pred[i][1]));
    const candidates=Array.from({length:5},(_,a)=>{
      const predicted=physiology(s,a,a===4?0:forecasts[a],env,thinking,t,true,metabolicMode,locality);
      const reduction=before-drive(predicted.energy,predicted.reserve,predicted.fatigue);
      const f=body.capabilities(l.body),O=root.AriOrganogenesis,heading=O.steer({h:[f.x,f.y,0,0,0,0,0,0,0,0,f.z]},a),nav=l.nav||navSeed();
      const looked=region(clamp(f.x+heading[0]*2,-8,8),clamp(f.y+heading[1]*2,-8,8)),known=Boolean(nav.seen&(1<<looked)),obstructed=Boolean(nav.blocked&(1<<looked));
      const remembered=nav.sampled&(1<<looked)?NAV_ALPHABET.indexOf(nav.atlas[looked])/63:0;
      const spatial=a!==4&&s.energy>.75&&s.energy+l.reserve>.9?.004*(!known?1:0)-.003*(obstructed?1:0)+.005*remembered:0;
      const novelty=a===4?0:Math.min(.013,.005*Math.sqrt(Math.log(t+2)/(s.visits[a]+1)))*s.curiosity+spatial;
      // Separate energy/recovery, novelty and learned-value signals; the safety floor has precedence.
      const hint=l.semi.h, conveyed=a!==4&&hint?.[0]===a ? .045*hint[2]/100 : 0;
      // Only grounded prior events can bias preparation. Never give energy from a word.
      const pending=l.semi.p, event=pending?.[1]===0&&pending[4]>=70?pending[3]:-1;
      const safe=s.energy>.65&&s.energy+l.reserve>.85;
      const prepare=safe&&a===4&&event===2?.035*pending[4]/100:safe&&a===4&&event===3?.04*pending[4]/100:0;
      const searchNeed=locality&&a!==4?Number(locality)*clamp((.95-s.energy-l.reserve)/.45)*.035*forecasts[a]*(1-unit(l.hab?.pollution?.[a])):0;
      // Reuse the candidate forecast. Never pay a movement bonus for
      // pollutants or negative returns, and preserve rest during fatigue.
      const margin=economics?.invest&&l.fatigue<.13&&!l.semi.h&&!l.semi.p&&a!==4
        ?.25*economics.urgency*clamp(predicted.net,0,.025)*(1-unit(l.hab?.pollution?.[a])):0;
      const baseline=margin+4*reduction + (a===4?0:.032*forecasts[a])+novelty+.025*clamp(neural.q[a],-1,1)+searchNeed;
      // Routed physical signals bias the existing safety-constrained policy;
      // no movement command, free harvest, or override of emergency metabolism.
      const sensed=sens.receptors,perceptual=sensed?.hasInfluence?(a===4?.018*sensed.distress-.003*sensed.strain:-.030*sensed.risk[a]-.006*sensed.strain):0;
      return {a,score:baseline+conveyed+prepare+perceptual,baseline,predicted};
    });
    const critical=s.energy+l.reserve<.24;
    const cmp=(x,y,key)=>critical
      ? (metabolicMode!==null?y.predicted.net-x.predicted.net:(y.predicted.energy+y.predicted.reserve)-(x.predicted.energy+x.predicted.reserve))||y.baseline-x.baseline||x.a-y.a
      : y[key]-x[key]||x.a-y.a;
    const baseline=candidates.slice().sort((x,y)=>cmp(x,y,"baseline"))[0].a;
    candidates.sort((x,y)=>cmp(x,y,"score"));
    // Use vision to break close foraging choices only when the visible
    // patch has at least the same expected return and no extra receptor risk.
    const target=sens.gaze?.[0],leader=candidates[0];
    if(target<4&&leader.a!==4&&leader.a!==target&&!critical&&!thinking&&!l.cx.b[0]&&!l.semi.h&&!l.semi.p){
      const seen=candidates.find(x=>x.a===target),risk=a=>sens.receptors?.risk?.[a]||0;
      const gain=x=>x.predicted.net??(x.predicted.energy+x.predicted.reserve);
      if(gain(seen)>=gain(leader)&&risk(target)<=risk(leader.a)){
        seen.score+=.009*Math.max(sens.gaze[3],sens.gaze[4])*sens.cues[target];
        candidates.sort((x,y)=>cmp(x,y,"score"));
      }
    }
    const prior=candidates[0],b=hydrateCx(l.cx).b,goal=b[0],f=body.capabilities(l.body);
    // Cognition can propose one benign objective, never an actuator command.
    // Local affordability, safety and physiology have final authority.
    const localNeed=autonomousNeeds(s,centers);
    const matches=goal===1?(s.energy<.82||l.reserve<.22||f.nutrients<.65||localNeed[0]>=.25):goal===2?(l.fatigue>.25||f.waste>.12||localNeed[1]>=.25):goal===3?(s.energy>.72&&l.reserve>.18&&l.fatigue<.45):false;
    let decision=null,chosen=prior;
    if(goal&&b[1]){
      decision={eligible:false,changed:false,baselineDrive:drive(prior.predicted.energy,prior.predicted.reserve,prior.predicted.fatigue)};
      if(!critical&&s.energy+l.reserve>=.40&&matches&&!thinking){
        const viable=candidates.filter(x=>(goal===2?x.a===4:x.a!==4)&&x.predicted.energy+x.predicted.reserve>=Math.max(.42,prior.predicted.energy+prior.predicted.reserve-.055)&&drive(x.predicted.energy,x.predicted.reserve,x.predicted.fatigue)<=decision.baselineDrive+.008&&x.predicted.fatigue<=prior.predicted.fatigue+.12);
        const bonus=x=>.027*(.5+b[5+goal]/100)*(goal===3?1/(1+s.visits[x.a]*.05):1);
        const severity=x=>goal===1?clamp((1.04-x.predicted.energy-x.predicted.reserve)/.84):goal===2?clamp((x.predicted.fatigue-.25)/.75):0;
        const relief=x=>needCoupling&&goal!==3?Math.max(0,severity(prior)-severity(x))*.65:0;
        const best=viable.sort((x,y)=>y.score+bonus(y)+relief(y)-x.score-bonus(x)-relief(x)||x.a-y.a)[0];
        if(best){decision.eligible=true;if(best.score+bonus(best)+relief(best)>=prior.score)chosen=best;decision.changed=chosen.a!==prior.a;}
      }
    }
    // Clone-only intrinsic incentive. Keep explicit cognitive goals, communication,
    // emergency recovery and receptor risk authoritative. Evaluate existing
    // candidates, never add an action or give simulated energy for exploration.
    let intrinsicChoice=null;
    if(intrinsic?.motivation&&!critical&&!thinking&&!goal&&!l.semi.h&&!l.semi.p){
      const origin={h:[f.x,f.y,0,0,0,0,0,0,0,0,f.z]},O=root.AriOrganogenesis;
      const score=x=>{
        if(x.a===4)return 0;
        const access=O.habitat(origin,x.a,f.n,intrinsic.pressure),risk=sens.receptors?.risk?.[x.a]||0;
        const opportunity=forecasts[x.a]*(1-access.proximity);
        return intrinsic.drive*(.12*opportunity+.035*intrinsic.q[x.a]-.04*risk);
      };
      const viable=candidates.filter(x=>x.predicted.energy+x.predicted.reserve>=Math.max(.62,chosen.predicted.energy+chosen.predicted.reserve-.018)
        &&x.predicted.fatigue<=Math.min(.36,chosen.predicted.fatigue+.13)
        &&drive(x.predicted.energy,x.predicted.reserve,x.predicted.fatigue)<=drive(chosen.predicted.energy,chosen.predicted.reserve,chosen.predicted.fatigue)+.006);
      const best=viable.sort((x,y)=>(y.score+score(y))-(x.score+score(x))||x.a-y.a)[0];
      if(best&&best.score+score(best)>chosen.score+score(chosen)){
        intrinsicChoice={from:chosen.a,to:best.a};chosen=best;
      }
    }
    // Recover before a costly stride. Respect active goals, language and challenges.
    if(l.body.unified===2&&!critical&&!thinking&&!goal&&!l.semi.h&&!l.semi.p&&
       !l.remaining&&!l.body.remaining&&l.fatigue>=.086&&s.energy+l.reserve>.65)
      chosen=candidates.find(x=>x.a===4);
    // Reuse the evaluated options; never execute a second simulation.
    const other=candidates[0]===chosen?candidates[1]:candidates[0];
    const stock=x=>x.predicted.energy+x.predicted.reserve;
    return {action:chosen.a,alternative:other.a,margin:round(stock(chosen)-stock(other)),...(intrinsic?{intrinsicChoice}:{}),forecasts,activation:neural.h.map(round),languageEligible:!critical&&candidates.some(x=>x.score!==x.baseline),languageChanged:!critical&&prior.a!==baseline,embodied:decision,predictedNet:chosen.predicted.net};
  }
  // Small inherited trait variants are tried on actual lived cycles, not copied simulations.
  // This is bounded within-individual parameter selection, not population reproduction.
  function fitness(s){
    const f=body.capabilities(s.live.body),l=s.live;
    // Lower is better. Actual lived balance and resource forecasting matter even at high energy.
    // No bonus for growing cells, and no reward for suppressing communication.
    return clamp(.60*l.drive+.16*l.forecastError+.11*l.fatigue+.08*(1-s.energy)+.05*f.waste);
  }
  function adaptTraits(l,seed,imbalance){
    const previous=l.adaptation;
    const a={...previous,count:previous.count+1,sum:previous.sum+imbalance};
    let traits=l.traits.slice();
    if(a.count===24){
      const average=a.sum/a.count;
      if(a.phase==="baseline"){
        const which=a.generation%3,direction=base.noise(seed,a.generation,78)<.5?-1:1;
        a.parent=traits.slice();a.baseline=round(average);
        traits[which]=round(clamp(traits[which]+direction*.04,.25,.75));
        a.phase="variant";
      }else{
        if(average<=a.baseline-Math.max(.0005,.015*a.baseline))a.accepted++;
        else{traits=a.parent.slice();a.rejected++;}
        a.generation++;a.phase="baseline";a.parent=null;
      }
      a.count=0;a.sum=0;
    }
    return {traits,adaptation:{...a,sum:round(a.sum)}};
  }
  // Release 36 remains the conservative, reversible policy on the existing
  // active-cycle path. Do not schedule an extra cycle, provider call, or write.
  const DEVELOPMENT_RELEASE=40, DEVELOPMENT_FLAGS=Object.freeze({regulatoryExpression:true,structuralRemodel:true,targetedNeural:true,needCoupling:true});
  const NO_IMPROVEMENTS=Object.freeze({}), NO_REMODELING=Object.freeze({regulatoryExpression:true,needCoupling:true});
  function release36Policy(s,{dormant=false,thinking=false,environment=s.live.remaining?s.live.challenge:"stable"}={}){
    if(dormant||thinking||environment!=="stable")return NO_IMPROVEMENTS;
    const l=s.live;
    if(s.energy<.68||l.reserve<.085||l.fatigue>.30||l.body.remaining)return NO_IMPROVEMENTS;
    const f=body.capabilities(l.body);
    if(f.n<MET_MIN_CELLS||f.nutrients<.80||f.waste>.13)return NO_IMPROVEMENTS;
    // Keep developmental experimentation out of high environmental load.
    if(l.hab?.enabled&&habitatFor(s,s.tick+1,environment,4).pressure>.25)return NO_IMPROVEMENTS;
    // If motor connectivity is already impaired, keep biochemical regulation
    // and the existing need-aware goal policy, but suspend experimental anatomy.
    if(f.counts[7]>0&&f.integratedMuscleFraction<.40)return NO_REMODELING;
    return DEVELOPMENT_FLAGS;
  }
  // Practice is eligible only in mature, densely packed, stable organisms
  // with an established motor system and negligible recent deformation.
  // The original successful mechanics always execute first; experiments
  // with committed shape changes or removed thrust remain explicitly opt-in.
  const DEVELOPMENT_PRACTICE=Object.freeze({...DEVELOPMENT_FLAGS,embodiedLocomotion:"practice"});
  function release37Policy(s,options={}){
    const old=release36Policy(s,options);
    if(old!==DEVELOPMENT_FLAGS)return old;
    const f=body.capabilities(s.live.body);
    return f.n>=500&&f.integratedMuscle>=8&&f.pressure>=.65&&(s.live.body.mech?.m??1)<=.001&&f.locomotor?.activeCycles>0?DEVELOPMENT_PRACTICE:old;
  }
  const DEVELOPMENT_ENVIRONMENT=Object.freeze({...DEVELOPMENT_PRACTICE,environmentPhysics:"guarded"});
  function release38Policy(s,options={}){
    const old=release37Policy(s,options);
    // Environment feedback is evaluated only in the existing stable motor
    // practice path, retaining all R37 stress and integrity safeguards.
    return old===DEVELOPMENT_PRACTICE?DEVELOPMENT_ENVIRONMENT:old;
  }
  const DEVELOPMENT_SELECTION=Object.freeze({...DEVELOPMENT_ENVIRONMENT,selectionMask:15,selectionMode:"guarded"});
  function release39Policy(s,options={}){
    const old=release38Policy(s,options);
    return old===DEVELOPMENT_ENVIRONMENT?DEVELOPMENT_SELECTION:old;
  }
  // Shared matched-probe policy. These research arms are never selected by
  // the autonomous live policy and do not modify the caller's snapshot.
  // Owner experiment. No timer, network, persisted controller or extra live solve.
  function survivalLoad(s){
    const l=s.live;
    if(!l.hab?.enabled||l.remaining||l.body.remaining||l.fatigue>.30||l.met?.unmet>0)return 0;
    // Ease off before emergency stores are consumed. Pressure scales with
    // both available energy and savings, never with elapsed time.
    return .12*clamp((s.energy-.70)/.15)*clamp((l.reserve-.10)/.10);
  }
  function regulationPolicy(s,mode="integrated",options={}){
    if(!["baseline","reserve","regulated","integrated"].includes(mode))throw Error("Unknown regulation mode");
    const prior=developmentPolicy(s,options);
    if(mode==="baseline"||options.dormant||options.thinking||s.live.remaining||s.live.body.remaining)return prior;
    // Do not treat a temporary post-shock rebound as lasting surplus.
    // Reuse the existing ten observations, sampled every four active cycles.
    if(s.live.observations.some(row=>row[5]!==0))return prior;
    const flags={...prior,bankSurplus:true};
    if(mode==="reserve")return flags;
    // Keep reserves available for maintenance. Once the body
    // has accumulated enough combined stock, permit developmental costs.
    if(s.energy+s.live.reserve<.86||s.live.fatigue>.30||s.live.met?.unmet>0)return flags;
    flags.localGrowth=true;
    if(mode==="regulated")return flags;
    // A single expensive structural trial can own a cycle. Alternate the two
    // guarded families, so neither can skip the other's validation.
    // Bound the expensive counterfactual work to one existing cycle in
    // eight, only while stable and adequately supplied.
    const slot=s.live.activeCycles%16;
    const structural=s.energy<.70||s.live.reserve<.11?{}:
      slot===0?{remodelMode:"isofunctional"}:
      slot===8?{differentiationMode:"profileExact",developmentMemoryMode:"profileRecall"}:{};
    return {...flags,...structural,ecophysiology:true,intrinsicMode:"softCombined",
      jointMode:"protectedAdaptive",corridorMode:"protectedAdaptive"};
  }
  // R48 runs on owner clones. Forecast eight cycles using recent realized
  // margins, the learned metabolic forecast and its absolute error.
  function economicsPolicy(s,options={}){
    const l=s.live,prior=regulationPolicy(s,"integrated",options);
    if(!prior.bankSurplus||options.environment&&options.environment!=="stable")return developmentPolicy(s,options);
    const f=body.capabilities(l.body);
    if(f.n<MET_MIN_CELLS)return developmentPolicy(s,options);
    const m=hydrateMet(l.met),old=l.economics||{},stock=s.energy+l.reserve;
    const need=Math.max(...l.body.needs),risk=clamp((old.gaps||0)/3);
    const maintenance=.005+8*.000045;
    const forecast=round(stock+8*clamp(.75*m.meanNet+.25*m.pred,-.012,.012)-2*m.error);
    const recovery=m.meanNet>0?Math.ceil(maintenance/m.meanNet):null;
    const ready=f.cns.coverage>0&&f.integratedMuscleFraction>=.45&&!m.unmet&&
      f.nutrients>=.80&&f.waste<.12&&l.fatigue<.18;
    const threshold=.80+.025*risk+.02*Math.max(0,-(old.value||0))+.01*(1-need);
    const affordable=ready&&!old.pending&&forecast-maintenance>=threshold&&
      (recovery!==null&&recovery<=24||stock-maintenance>=.87);
    const invest=ready&&stock>=.86&&forecast>=.84;
    const flags={...prior,economics:{forecast,recovery,affordable,ready,invest,
      urgency:clamp((.94-stock)/.20),load:clamp((stock-.84)/.10)*clamp(.5+(old.returnRate||0)*30)}};
    if(!affordable||!invest)flags.localGrowth=false;
    // Keep structural alternatives in their R47 arms. In this arm avoid
    // repeated full-body counterfactuals on stagnant or unproven returns.
    if(!affordable||!invest||!(old.value>0)){
      delete flags.remodelMode;delete flags.differentiationMode;delete flags.developmentMemoryMode;
    }
    if(!invest){
      delete flags.intrinsicMode;delete flags.jointMode;delete flags.corridorMode;
      flags.ecophysiology=false;
    }
    return flags;
  }
  function economicsOutcome(s,next,plan){
    const l=next.live,f=body.capabilities(l.body),prev=s.live.economics||{};
    const stock=next.energy+l.reserve,delta=stock-s.energy-s.live.reserve;
    const e={gaps:f.cns.coverage>0?0:Math.min(8,(prev.gaps||0)+1),
      returnRate:round(.875*(prev.returnRate||0)+.125*delta),
      value:prev.value||0,observed:prev.observed||0,forecast:plan.forecast,
      recovery:plan.recovery,blocked:(prev.blocked||0)+Number(!plan.affordable)};
    const trial=prev.pending;
    if(trial&&s.tick===trial.last){
      const reached=f.cns.coverage>0;
      const failed=trial.failed||f.integratedMuscle<trial.muscle||(!reached&&prev.gaps>0);
      if(next.tick>=trial.end){
        // Observational feedback, not a causal estimate of a birth's value.
        const reward=failed?-1:clamp((stock-trial.stock)*20,-1,1);
        e.value=round(.75*e.value+.25*reward);e.observed++;
      }else e.pending={...trial,last:next.tick,failed};
    }
    if(l.body.lastGrowth&&!e.pending)e.pending={last:next.tick,end:next.tick+8,
      stock:round(s.energy+s.live.reserve),muscle:body.capabilities(s.live.body).integratedMuscle,failed:false};
    return e;
  }
  function growthReady(s,p,f){
    const l=s.live,b=l.body,prior=l.growthRecovery;
    if(prior&&(l.activeCycles<prior.until||f.integratedMuscle<prior.muscles||
       p.reserve<prior.reserve||p.energy+p.reserve<prior.stock))return false;
    return p.energy>.74&&p.reserve>=.11&&p.fatigue<.18&&!b.lastGrowth&&
      b.material>=1&&f.n<(b.limit||body.MAX)&&p.net>.005&&
      Math.max(...b.needs)>.45&&f.nutrients>=.80&&f.waste<.12&&
      f.integratedMuscleFraction>=.45;
  }
  function bankSurplus(s,p){
    if(!(p.energy>.74&&p.energy<=.82&&p.reserve<.20&&p.net>0)||p.unmet)return p;
    // Transfer whole ledger units only, after all costs including growth.
    const units=Math.floor(10000*Math.min(.20-p.reserve,p.energy-.74,.35*p.net)+1e-8);
    return units>0?{...p,energy:round(p.energy-units/10000),reserve:round(p.reserve+units/10000)}:p;
  }
  function selectionExperimentPolicy(s,mode){
    const masks={reactionControl:0,terrain:2,motor:4,efficiency:12,combined:15};
    if(mode==="survival")return {...developmentPolicy(s),selectionMask:15,selectionMode:"research",environmentPhysics:"guarded",ecophysiology:true};
    if(!["baseline","guarded","locality",...Object.keys(masks)].includes(mode))throw new Error("Unknown environmental selection experiment: "+String(mode)+". Choose baseline, guarded, locality, reactionControl, terrain, motor, efficiency or combined.");
    if(mode==="guarded")return release39Policy(s);
    const prior=release38Policy(s);
    if(prior.environmentPhysics!=="guarded"||mode==="baseline")return prior;
    if(mode==="locality")return {...prior,selectionMask:1,selectionMode:"research"};
    const mask=masks[mode];
    return {...prior,environmentPhysics:"reaction",embodiedLocomotion:"adaptive",...(mask?{selectionMask:mask,selectionMode:"research"}:{})};
  }
  const DEVELOPMENT_BIOMECH=Object.freeze({...DEVELOPMENT_SELECTION,biomechMask:15,biomechMode:"guarded"});
  function developmentPolicy(s,options={}){
    const old=release39Policy(s,options);
    return old===DEVELOPMENT_SELECTION?DEVELOPMENT_BIOMECH:old;
  }
  function biomechanicsExperimentPolicy(s,mode){
    const masks={reactionControl:0,coordination:1,flexibility:2,accumulation:4,anchoring:8,combined:15};
    if(!["baseline","guarded","practice",...Object.keys(masks)].includes(mode))throw new Error("Unknown biomechanical experiment "+String(mode));
    if(mode==="guarded")return developmentPolicy(s);
    const old=release39Policy(s);
    if(old.environmentPhysics!=="guarded"||mode==="baseline")return old;
    if(mode==="practice")return {...old,biomechMask:15,biomechMode:"practice"};
    const mask=masks[mode];
    return {...old,environmentPhysics:"reaction",embodiedLocomotion:"adaptive",...(mask?{biomechMask:mask,biomechMode:"research"}:{})};
  }
  // R41 candidate modes are explicit research calls only. The R40 automatic
  // live policy is unchanged. Pressure is a real existing near-field capture
  // envelope, not a new reward or nutrient grant. All four pressure arms
  // share that envelope; the baseline retains the existing habitat.
  function intrinsicExperimentPolicy(s,mode){
    if(!["baseline","pressure","motivation","anatomy","combined","softMotivation","softAnatomy","softCombined"].includes(mode))throw new Error("Unknown intrinsic anatomy experiment "+String(mode));
    const prior=developmentPolicy(s);
    return mode==="baseline"?prior:{...prior,intrinsicMode:mode};
  }
  function intrinsicPlan(s,flags,dormant,thinking,env){
    const mode=flags.intrinsicMode,l=s.live;
    if(!["pressure","motivation","anatomy","combined","softMotivation","softAnatomy","softCombined"].includes(mode)||dormant||thinking||env!=="stable"||s.energy<.62||l.reserve<.085||l.fatigue>.30||l.body.remaining)return null;
    const f=body.capabilities(l.body);
    if(f.n<100||f.nutrients<.78||f.waste>.13||f.integratedMuscle<8||f.integratedMuscleFraction<.40)return null;
    const origin={h:[f.x,f.y,0,0,0,0,0,0,0,0,f.z]},O=root.AriOrganogenesis,
      access=Array.from({length:4},(_,i)=>O.habitat(origin,i,f.n,true)),
      opportunity=Math.max(...access.map((a,i)=>(1-a.proximity)*unit(s.memory[i]))),
      need=clamp(.45*clamp((.82-s.energy)/.30)+.35*clamp((.22-l.reserve)/.22)+.20*clamp((.9-f.nutrients)/.25)),
      stall=clamp(1-Math.max(0,l.nav.lastProgress)/.12),q=Array.from({length:4},(_,i)=>bounded(l.intrinsic?.q?.[i],-1,1,0));
    return {mode,pressure:!mode.startsWith("soft"),motivation:["motivation","combined","softMotivation","softCombined"].includes(mode),anatomy:["anatomy","combined","softAnatomy","softCombined"].includes(mode),drive:round(clamp((.55*need+.45*opportunity)*(.55+.45*stall))),q,need,opportunity};
  }
  function intrinsicOutcome(s,next,plan,choice,p,development){
    // Fixed-size clone-only telemetry. Learn from actual net stock/need change,
    // never distance itself. No positive credit for a counterfactual harvest.
    const old=s.live.intrinsic||{},q=plan.q.slice(),a=choice.action;
    const delta=(next.energy+next.live.reserve)-(s.energy+s.live.reserve);
    const reward=round(clamp(8*delta+2*(drive(s.energy,s.live.reserve,s.live.fatigue)-drive(next.energy,next.live.reserve,next.live.fatigue)),-1,1));
    if(plan.motivation&&a<4)q[a]=round(.85*q[a]+.15*reward);
    return {v:1,q,cycles:integer((old.cycles||0)+1),changed:integer((old.changed||0)+(choice.intrinsicChoice?1:0)),
      jointChanges:integer((old.jointChanges||0)+(development?.intrinsic?.jointChanges||0)),growthChanges:integer((old.growthChanges||0)+(development?.intrinsic?.growthChanges||0)),
      roleChanges:integer((old.roleChanges||0)+(development?.intrinsic?.roleChanges||0)),lastDrive:plan.drive,lastNeed:round(plan.need),lastOpportunity:round(plan.opportunity),lastReward:reward};
  }
  // Research-only contact compliance. Never selected by the canonical
  // R40 policy. No extra scheduled cycles, writes, provider calls or motor work.
  function jointExperimentPolicy(s,mode){
    if(!["baseline","observe","fixed","adaptive","flex","protected","protectedAdaptive","anatomy"].includes(mode))throw new Error("Unknown joint experiment "+String(mode));
    if(mode==="anatomy")return intrinsicExperimentPolicy(s,"softAnatomy");
    const prior=developmentPolicy(s);return mode==="baseline"?prior:{...prior,jointMode:mode};
  }
  function jointPlan(s,flags,dormant,thinking,env){
    if(!["observe","fixed","adaptive","flex","protected","protectedAdaptive"].includes(flags.jointMode)||dormant||thinking||env!=="stable"||s.energy<.62||s.live.reserve<.085||s.live.fatigue>.30||s.live.body.remaining)return null;
    const f=body.capabilities(s.live.body);
    if(f.n<100||f.nutrients<.78||f.waste>.13||f.integratedMuscle<8||f.integratedMuscleFraction<.4||!s.live.body.connective)return null;
    const need=clamp(.35*clamp((.82-s.energy)/.30)+.25*clamp((.22-s.live.reserve)/.22)+.40*clamp(1-Math.max(0,s.live.nav.lastProgress)/.12));
    return {mode:flags.jointMode,need};
  }
  // R43 remains an explicit disposable-clone arm. No live default,
  // hydration, persistence, scheduled step, or provider call changes.
  function corridorExperimentPolicy(s,mode){
    if(!["baseline","observe","fixed","adaptive","protected","protectedAdaptive","jointOnly","combined"].includes(mode))throw Error("Unknown corridor experiment "+String(mode));
    const prior=developmentPolicy(s);
    if(mode==="baseline")return prior;
    if(mode==="jointOnly")return {...prior,jointMode:"protectedAdaptive"};
    return {...prior,corridorMode:mode==="combined"?"adaptive":mode,...(mode==="combined"?{jointMode:"protectedAdaptive"}:{})};
  }
  function corridorPlan(s,flags,dormant,thinking,env){
    if(!["observe","fixed","adaptive","protected","protectedAdaptive"].includes(flags.corridorMode)||dormant||thinking||env!=="stable"||s.energy<.65||s.live.reserve<.085||s.live.fatigue>.30||s.live.body.remaining||!s.live.body.connective)return null;
    const f=body.capabilities(s.live.body);
    if(f.n<100||f.nutrients<.78||f.waste>.13||f.integratedMuscle<8||f.integratedMuscleFraction<.4)return null;
    const need=clamp(.35*clamp((.82-s.energy)/.30)+.25*clamp((.22-s.live.reserve)/.22)+.40*clamp(1-Math.max(0,s.live.nav.lastProgress)/.12));
    return {mode:flags.corridorMode,need};
  }
  // R44 research-only passive local tissue remodeling. No live-default,
  // hydration, scheduled work, shared state write or provider-request changes.
  function remodelExperimentPolicy(s,mode){
    if(!["baseline","observe","strict","fixed","adaptive","guarded","isofunctional"].includes(mode))throw Error("Unknown remodeling experiment "+String(mode));
    const prior=developmentPolicy(s);
    return mode==="baseline"?prior:{...prior,remodelMode:mode};
  }
  function remodelPlan(s,flags,dormant,thinking,env){
    if(!["observe","strict","fixed","adaptive","guarded","isofunctional"].includes(flags.remodelMode)||dormant||thinking||env!=="stable"||s.energy<.65||s.live.reserve<.085||s.live.fatigue>.30||s.live.body.remaining||!s.live.body.connective)return null;
    const f=body.capabilities(s.live.body);
    if(f.n<100||f.nutrients<.78||f.waste>.13||f.integratedMuscle<8||f.integratedMuscleFraction<.4)return null;
    const need=clamp(.25*clamp((.82-s.energy)/.30)+.20*clamp((.22-s.live.reserve)/.22)+.30*clamp(1-Math.max(0,s.live.nav.lastProgress)/.12)+.25*f.pressure);
    return {mode:flags.remodelMode,need};
  }
  // The guarded clone arm compares one complete candidate with the same
  // ordinary step from the same unmodified source. The actual rounded
  // ledger is never edited. Reject regressions and retain the ordinary
  // result (except research telemetry). This costs extra local clone CPU;
  // it is not part of the canonical policy or a production-cost guarantee.
  function remodelGate(candidate,control,exact=false,differentiation=false){
    const c=candidate.live,b=control.live;
    if(c.lastCost>b.lastCost)return "expense";
    if(candidate.energy<control.energy||c.reserve<b.reserve||c.fatigue>b.fatigue||c.lastHarvest<b.lastHarvest||c.nav.distance<b.nav.distance||c.nav.lastProgress<b.nav.lastProgress||candidate.discoveries<control.discoveries)return "function";
    const f=body.capabilities(c.body),g=body.capabilities(b.body),cv=body.geometry(c.body),bv=body.geometry(b.body);
    // Actual cell identity, specialization, supply signal and all physical
    // contacts must be retained relative to the matched ordinary step.
    if(cv.net.ids.length!==bv.net.ids.length||cv.net.contacts!==bv.net.contacts||cv.net.ids.some((id,k)=>id!==bv.net.ids[k]||(cv.g[id]>>3)!==(bv.g[id]>>3)||(cv.g[id]&7)<(bv.g[id]&7)||cv.net.adj[id].length!==bv.net.adj[id].length||cv.net.adj[id].some((j,k)=>j!==bv.net.adj[id][k])))return "function";
    const higher=["delivery","metabolism","transport","sensing","repair","motorReach","supportReach","transportReach","integratedMuscle","integratedMuscleFraction","integratedExcitation","integratedNutrients","skeletalLinks","contractileLinks","motorLinks","attachments","conduits","stiffness","nutrients","excitation","flux","clearance","intake","contraction"];
    if(higher.some(k=>Number.isFinite(g[k])&&f[k]<g[k])||["poor","waste","pressure"].some(k=>f[k]>g[k]))return "function";
    const families={
      cns:["competentCells","learnedCells","activeCenters","reachedCells","coverage","motorRecipients"],
      skin:["competentCells","coatedCells","junctions","coverage","meanIntegrity","meanThickness"],
      circulation:["activeGroups","pumpCells","perfusedCarriers","nutrientFlux","wasteFlux"],
      endocrine:["activeGroups","specialists","respondingCells","energySaved"],
      hepatic:["storageCells","reserveStock","activeGroups","wasteProcessed"],
      renal:["outletCells","filteredCells","wasteExcreted","reabsorbedStock"],
      immune:["repairSpecialists","carrierSpecialists","memoryCells","helpedCells","wasteProcessed","activeRepairCells"],
      receptors:["sampledCells","connectedCenters","calibratedCells"],
      cerebellum:["competentCells","learnedCells","routedControllers","motorRecipients"],
      rhythm:["activeOscillators","motorRecipients","learningUpdates"],
      locomotor:["competentCells","workingMuscles","learnedCells","learningUpdates","acceptedStrategies"],
      cellMind:["experiencedCells","learnedCells","valueUpdates"],
      collective:["signalingCells","learnedCooperationCells","learnedRelayCells","cooperationUpdates"],
      connective:["activeCycles","lifetimeDeposits"]
    };
    for(const [o,keys] of Object.entries(families))if(g[o]&&keys.some(k=>Number.isFinite(g[o][k])&&(!Number.isFinite(f[o]?.[k])||f[o][k]<g[o][k])))return "function";
    for(const key of differentiation?["cells","competent","links"]:["cells","competent","links","meanDensity"])if(g.connective[key].some((x,i)=>f.connective[key][i]<x))return "function";
    for(const key of ["competent","routed"])if(g.receptors[key].some((x,i)=>f.receptors[key][i]<x))return "function";
    if(f.connective.lostLinks>g.connective.lostLinks||f.skin.woundedCells>g.skin.woundedCells)return "function";
    if(exact){
      // Stronger clone arm: preserve every serialized biological and
      // cognitive value except coordinates and the genuine deformation
      // record. Even tiny differences in other state veto a trial.
      const {body:cBody,remodelLab:cLab,...cLive}=c,{body:bBody,remodelLab:bLab,...bLive}=b;
      const {mech:cMech,...cBio}=cBody,{mech:bMech,...bBio}=bBody;
      const {p:cp,z:cz,m:cm,...cMatrix}=cMech,{p:bp,z:bz,m:bm,...bMatrix}=bMech;
      const {live:cIgnore,...cState}=candidate,{live:bIgnore,...bState}=control;
      if(JSON.stringify(cLive)!==JSON.stringify(bLive)||JSON.stringify(cBio)!==JSON.stringify(bBio)||JSON.stringify(cMatrix)!==JSON.stringify(bMatrix)||JSON.stringify(cState)!==JSON.stringify(bState))return "function";
      for(const k of ["excitableCells","relayDeliveries","endpointDeliveries","motorDeliveries","lifetimeSpikes","adaptations","adaptedThresholds","insulatedCells"])if(Number.isFinite(g.cns.bioelectric?.[k])&&(!Number.isFinite(f.cns.bioelectric?.[k])||f.cns.bioelectric[k]<g.cns.bioelectric[k]))return "function";
    }
    return "pass";
  }
  // R45 experiments retain ordinary production policy and use disposable
  // matched clones. Local load, active paths and sustained demand select an
  // existing matrix's specialization; no external model or background run.
  function differentiationExperimentPolicy(s,mode){
    if(!["baseline","observe","renewal","adaptive","recycle","isofunctional","horizon","profile","profileAdaptive","profileExact"].includes(mode))throw Error("Unknown differentiation experiment "+String(mode));
    const prior=developmentPolicy(s);
    return mode==="baseline"?prior:{...prior,differentiationMode:mode};
  }
  // Research-only contextual developmental memory; retain the R45
  // exact/horizon safeguards. Memory changes which candidate is evaluated,
  // not what constitutes safety or how any cost is charged.
  function developmentalMemoryPolicy(s,mode){
    if(!root.AriOrganogenesis.developmentalMemory.modes.includes(mode))throw Error("Unknown developmental memory experiment "+String(mode));
    return {...differentiationExperimentPolicy(s,mode.startsWith("material")?"horizon":"profileExact"),developmentMemoryMode:mode};
  }
  function differentiationPlan(s,flags,dormant,thinking,env){
    if(!["observe","renewal","adaptive","recycle","isofunctional","horizon","profile","profileAdaptive","profileExact"].includes(flags.differentiationMode)||dormant||thinking||env!=="stable"||s.energy<.65||s.live.reserve<.085||s.live.fatigue>.30||s.live.body.remaining||!s.live.body.connective)return null;
    const f=body.capabilities(s.live.body);
    if(f.n<100||f.nutrients<.78||f.waste>.13||f.integratedMuscle<8||f.integratedMuscleFraction<.4)return null;
    const need=clamp(.25*clamp((.82-s.energy)/.30)+.20*clamp((.22-s.live.reserve)/.22)+.30*clamp(1-Math.max(0,s.live.nav.lastProgress)/.12)+.25*f.pressure);
    return {mode:flags.differentiationMode,need};
  }
  function differentiationGate(candidate,control,trial,exact=false){
    const gate=remodelGate(candidate,control,false,true);
    if(gate!=="pass")return gate;
    const c=candidate.live,b=control.live,O=root.AriOrganogenesis,CT=O.connective,cv=body.geometry(c.body),bv=body.geometry(b.body);
    if(c.body.material<b.body.material)return "material";
    const cs=CT.read(cv.g,c.body.connective),bs=CT.read(bv.g,b.body.connective);
    // All material units are conserved per cell; preserving every effective
    // baseline connection is stronger than preserving the mean density (a
    // newly created weak link may legitimately reduce the latter).
    if(cv.net.ids.some(i=>cs.density.reduce((sum,h)=>sum+(h[i]||0),0)!==bs.density.reduce((sum,h)=>sum+(h[i]||0),0)))return "material";
    const cl=CT.links(cv.g,cv.p,cv.net,cv.organ,cs).links,bl=CT.links(bv.g,bv.p,bv.net,bv.organ,bs).links;
    for(const [key,e] of bl)if(e.values.some((x,h)=>(cl.get(key)?.values[h]||0)<x))return "material";
    if(!O.differentiation.retained(cv.g,cv.net,cs,trial)||(cl.get(trial.key)?.values[trial.h]||0)<=(bl.get(trial.key)?.values[trial.h]||0))return "material";
    // Preserve individually supplied, sensitive surface tissue and active
    // motor recipients. Stronger arm also freezes ALL non-ECM state, even
    // coordinates and ordinary non-ECM mechanical records.
    for(const i of cv.net.ids){
      if(cv.organ.nut[i]<bv.organ.nut[i]||cv.organ.waste[i]>bv.organ.waste[i]||cv.organ.stiff[i]<bv.organ.stiff[i])return "function";
      if([2,3,4,5,7].includes(cv.g[i]>>3)&&cv.net.exposure[i]+1e-10<bv.net.exposure[i])return "function";
    }
    const cf=body.capabilities(c.body),bf=body.capabilities(b.body);
    for(const k of ["excitableCells","relayDeliveries","endpointDeliveries","motorDeliveries","lifetimeSpikes","adaptations","adaptedThresholds","insulatedCells"])if(Number.isFinite(bf.cns.bioelectric?.[k])&&(!Number.isFinite(cf.cns.bioelectric?.[k])||cf.cns.bioelectric[k]<bf.cns.bioelectric[k]))return "function";
    if(exact){
      const {body:cb,differentiationLab:clab,...cvLive}=c,{body:bb,differentiationLab:blab,...bvLive}=b;
      const {connective:cc,...cbio}=cb,{connective:bc,...bbio}=bb;
      const {live:cignore,...cstate}=candidate,{live:bignore,...bstate}=control;
      if(JSON.stringify(cbio)!==JSON.stringify(bbio)||JSON.stringify(cvLive)!==JSON.stringify(bvLive)||JSON.stringify(cstate)!==JSON.stringify(bstate))return "function";
    }
    return "pass";
  }
  function differentiationProfileGate(candidate,control,profile,exact=false){
    const gate=remodelGate(candidate,control,exact);
    if(gate!=="pass")return {gate,loadGain:0};
    const c=body.geometry(candidate.live.body),b=body.geometry(control.live.body),M=root.AriMechanogenesis;
    if(!profile?.retained||!profile.forceSamples||!c.net.adj[profile.i]?.includes(profile.j)||!b.net.adj[profile.i]?.includes(profile.j))return {gate:"material",loadGain:0};
    const load=v=>{const d=M.dist(v.p[profile.i],v.p[profile.j]);return Math.abs(d-profile.rest)/profile.rest;};
    const gain=load(b)-load(c);
    if(gain<.0001)return {gate:"material",reason:"noLoad",loadGain:0};
    // No material, cellular or whole-body resource sacrifice for reversible
    // passive specialization. Actual geometry (not force alone) must improve.
    if(candidate.live.body.material<control.live.body.material||candidate.live.body.connective.c!==control.live.body.connective.c)return {gate:"material",loadGain:0};
    for(const i of c.net.ids){
      if(c.organ.nut[i]<b.organ.nut[i]||c.organ.waste[i]>b.organ.waste[i]||c.organ.stiff[i]<b.organ.stiff[i])return {gate:"function",loadGain:0};
      if([2,3,4,5,7].includes(c.g[i]>>3)&&c.net.exposure[i]+1e-10<b.net.exposure[i])return {gate:"function",loadGain:0};
    }
    return {gate:"pass",loadGain:round(gain)};
  }
  function differentiationHorizon(candidate,control,trial,options,cycles=8,record=false){
    let x=candidate,y=control,checked=0;const trace=[];
    for(let i=0;i<cycles;i++){
      x=step(x,{...options,improvements:null,now:x.live.lastCycleAt+STEP_MS});
      y=step(y,{...options,improvements:null,now:y.live.lastCycleAt+STEP_MS});
      checked++;
      const failure=differentiationGate(x,y,trial,true);
      if(failure!=="pass")return {gate:"horizon",horizonCycles:checked,horizonFailure:failure};
      if(record)trace.push(root.AriOrganogenesis.developmentalMemory.checkpoint(x,y));
    }
    return {gate:"pass",horizonCycles:checked,...(record?{trace}:{})};
  }
  function step(s,{now=s.live.lastCycleAt+STEP_MS,dormant=false,thinking=false,signalAvailable=true,developmental=true,metabolic=true,circulation=true,endocrine=true,hepatic=true,renal=true,programmed=true,neural=true,immunity=true,sensory=true,integument=true,connective=true,cerebellar=true,spontaneous=true,bioelectric=true,locomotionAdaptive=true,improvements=null}={}){
    // Do not use a validated stock forecast after an outside intervention.
    const history=s.live.learning80;
    const changed=history&&(history.expected!==s.live.eco||s.live.remaining);
    const expired=r=>usesEstimate(r)&&(changed||s.tick+1-r[3]>5);
    if(history&&history.rows.some(expired)){
      const pred=s.live.pred.map((pair,i)=>expired(history.rows[i])?[1,0]:pair);
      s={...s,live:{...s.live,pred}};
    }
    const l=s.live,t=s.tick+1,env=l.remaining>0?l.challenge:"stable",environment=dormant?"stable":env;
    // Explicit improvement flags are experimental arms; omitted flags select
    // the live guard. This preserves true Release 35 matched controls.
    improvements=improvements??developmentPolicy(s,{dormant,thinking,environment:env});
    const eligible=!dormant&&!thinking&&env==="stable"&&!l.body.remaining;
    const economics=eligible&&metabolic&&neural?improvements.economics:null;
    const load=improvements.ecophysiology&&eligible?survivalLoad(s)*(economics?.load??1):0;
    if(improvements.ecophysiology){
      const prior=developmentPolicy(s,{dormant,thinking,environment:env});
      improvements={...improvements,selectionMask:load?15:prior.selectionMask,
        selectionMode:load?"research":prior.selectionMode,environmentPhysics:load?"guarded":prior.environmentPhysics};
    }
    if(improvements.remodelMode&&improvements.differentiationMode){
      throw Error("Use regulationPolicy to serialize structural trials");
    }
    const selectionMask=!dormant&&!thinking&&env==="stable"&&Number.isInteger(improvements.selectionMask)?improvements.selectionMask&15:0,
      intrinsic=intrinsicPlan(s,improvements,dormant,thinking,env),joint=jointPlan(s,improvements,dormant,thinking,env),corridor=corridorPlan(s,improvements,dormant,thinking,env),remodel=remodelPlan(s,improvements,dormant,thinking,env),differentiation=differentiationPlan(s,improvements,dormant,thinking,env),locality=improvements.ecophysiology?load:(!!intrinsic?.pressure||(!!(selectionMask&1)&&improvements.selectionMode==="research"));
    const plan=autonomousPlan(s,!dormant&&!thinking,neural);
    const cognitive=hydrateCx(l.cx),b=cognitive.b.slice();
    if(plan.goal){b[0]=plan.goal;b[1]=1;b[2]=integer(b[2]+1);}
    const working={...s,live:{...l,cx:{...cognitive,b,s:plan.a}}};
    const sensed=senses(s,t,environment,sensory&&!dormant,!dormant,neural,integument),metPlan=metabolic&&!dormant&&body.capabilities(l.body).n>=MET_MIN_CELLS?metabolicPlan(s,sensed,environment,thinking,t,improvements.needCoupling===true?plan.goal:0,locality):null,decisionState=signalAvailable&&!thinking?working:{...working,live:{...working.live,semi:{...l.semi,h:null,p:null}}},choice=dormant?{action:4,forecasts:sensed.cues,activation:l.activation}:act(decisionState,sensed,environment,thinking,t,metPlan?.mode??null,neural,improvements.needCoupling===true,locality,intrinsic,economics);
    const a=choice.action,rest=a===4,actual=rest?0:field(s,t,environment,a);
    if(!dormant&&sensed.receptors){
      // Matched same-decision comparison with the same metabolic mode and
      // existing goals, but no specialist observations or action bias.
      const alternative=sensed.receptors.hasInfluence?act(decisionState,sensed.baseline,environment,thinking,t,metPlan?.mode??null,neural,improvements.needCoupling===true,locality,intrinsic,economics):choice;
      root.AriOrganogenesis.receptors.learn(sensed.receptors,a,actual,a!==alternative.action);
    }
    let p=physiology(s,a,actual,environment,!dormant&&thinking,t,!dormant,metPlan?.mode??null,locality);
    // Capture coefficient for a same-field counterfactual at the accepted
    // destination. Actual harvest remains from the pre-move location.
    if(selectionMask&&a!==4){
      const f=body.capabilities(l.body),access=root.AriOrganogenesis.habitat({h:[f.x,f.y,0,0,0,0,0,0,0,0,f.z]},a,f.n,locality).access;
      p.captureRate=access>0?p.harvest/access:0;
    }
    const comm=communication.step(s,t,{dormant,thinking:thinking||!signalAvailable});
    if(comm.cost){if(metPlan)p=settleEnergy(s,p,p.cost+comm.cost);else{p.energy=round(clamp(p.energy-comm.cost));p.cost=round(p.cost+comm.cost);}}
    const acceptedGoal=choice.embodied?.eligible&&((b[0]===2&&rest)||([1,3].includes(b[0])&&!rest))?b[0]:0;
    // Fund only a local bud from the current surplus. Keep global
    // metabolism, parent selection, crowding, apoptosis and material limits.
    if(eligible&&metPlan&&developmental&&improvements.localGrowth&&
       growthReady(s,p,body.capabilities(l.body)))p.growthBudget=p.net;
    if(eligible&&improvements.sharedMotorProtection===true)p.protectMotor=true;
    if(economics){
      p.economics=true;
      p.protectMotor=improvements.protectMotor===true;
      if(p.growthBudget)p.growthBudget-=.00036;
    }
    if(improvements.ecophysiology)p.locality=load;
    const gait=selectGait(s,t),development=dormant?null:body.develop(s,{...p,crawlTrial:improvements.crawlTrial,regulatoryExpression:improvements.regulatoryExpression===true,structuralRemodel:improvements.structuralRemodel===true,targetedNeural:improvements.targetedNeural===true,embodiedLocomotion:improvements.embodiedLocomotion,environmentPhysics:improvements.environmentPhysics,selectionMask,selectionMode:improvements.selectionMode,biomechMask:selectionMask?improvements.biomechMask:0,biomechMode:improvements.biomechMode,intrinsicAnatomy:intrinsic?.anatomy&&p.energy>.60&&p.reserve>=.085&&p.fatigue<.36?intrinsic.drive:0,jointMode:joint?.mode,jointNeed:joint?.need,corridorMode:corridor?.mode,corridorNeed:corridor?.need,remodelMode:remodel?.mode,remodelNeed:remodel?.need,differentiationMode:differentiation?.mode,differentiationNeed:differentiation?.need,developmentMemoryMode:improvements.developmentMemoryMode,neuralGoal:acceptedGoal,neuralExternal:!!acceptedGoal&&!plan.goal,receptorPlan:sensed.receptors},sensed.cues,environment,thinking,t,a,gait,true,true,true,true,developmental,circulation,endocrine,hepatic,renal,programmed,neural,immunity,sensory,integument,connective,cerebellar,spontaneous,bioelectric,locomotionAdaptive);
    if(development){if(development.locomotion.spontaneous)p.fatigue=round(clamp(p.fatigue+Math.min(.018,development.locomotion.motorCost*5)));const netCost=development.cost-(development.savings||0);if(metPlan)p=settleEnergy(s,p,p.cost+netCost);else{p.energy=round(clamp(p.energy-netCost));p.cost=round(p.cost+netCost);}}
    if(eligible&&metPlan&&improvements.bankSurplus&&(!economics||economics.invest&&p.energy>.75)){
      const banked=bankSurplus(s,p);
      if(economics){
        const transfer=round(Math.min(p.energy-.75,(banked.reserve-p.reserve)*.5));
        p={...p,energy:round(p.energy-transfer),reserve:round(p.reserve+transfer)};
      }else p=banked;
    }
    const before=drive(s.energy,l.reserve,l.fatigue),after=drive(p.energy,p.reserve,p.fatigue);
    const memory=s.memory.slice(),visits=s.visits.slice(),pred=l.pred.map(x=>x.slice());
    let error=l.forecastError,discoveries=s.discoveries;
    if(!rest){
      const e=actual-choice.forecasts[a];error=round(.9*error+.1*Math.abs(e));
      pred[a][0]=round(clamp(pred[a][0]+.09*e*sensed.cues[a],0,1.5));
      pred[a][1]=round(clamp(pred[a][1]+.045*e,-.5,.5));
      memory[a]=round(clamp(memory[a]+.24*(actual-memory[a])));discoveries+=visits[a]===0?1:0;visits[a]++;
    }
    if(development&&l.body.face){
      development.body={...development.body,face:[...(sensed.gaze||[4,0,0,0,0]),...(p.jaw||[0,0])]};
    }
    const comparison={},eco=advanceEcology(s,a,p.harvest,dormant,environment,locality,comparison);
    const learning80=dormant?l.learning80:learn80(s,choice,actual,sensed.cues,pred,eco,environment,comparison.freeStock);
    const live={...l,...(learning80?{learning80}:{}),met:metPlan?learnMet(s,metPlan,p,choice.predictedNet):l.met,eco,...(l.hab?{hab:recordHabitat(s,p,development,dormant,a,locality)}:{}),cx:advanceCx(working.live.cx,p.cognitive,dormant,choice.embodied,after),nav:development?updateNav(s,development,gait,a,p.harvest):l.nav,body:development?.body??l.body,comm:comm.comm,languageEffects:choice.languageEligible?[Math.min(1e7,l.languageEffects[0]+1),Math.min(1e7,l.languageEffects[1]+(choice.languageChanged?1:0))]:l.languageEffects,semi:signs.step(l.semi,s.seed,t,{dormant,available:signalAvailable&&!thinking}),lastCycleAt:now,reserve:p.reserve,fatigue:p.fatigue,drive:round(after),forecastError:error,
      activation:choice.activation,pred,lastChoice:a,lastAmbient:p.ambient,lastHarvest:p.harvest,lastCost:p.cost,
      dormantCycles:l.dormantCycles+(dormant?1:0),activeCycles:l.activeCycles+(dormant?0:1),thinkingCycles:l.thinkingCycles+(!dormant&&thinking?1:0),
      restCycles:l.restCycles+(!dormant&&rest?1:0),forageCycles:l.forageCycles+(!dormant&&!rest?1:0),remaining:dormant?l.remaining:Math.max(0,l.remaining-1)};
    if(p.growthBudget&&development?.body.lastGrowth){
      // Keep the pre-birth floor through successive trials. A failed
      // recovery cannot ratchet the required motor function down.
      live.growthRecovery={
        until:live.activeCycles+Math.ceil(16+32*clamp(1-p.reserve/.20)),
        muscles:Math.max(l.growthRecovery?.muscles||0,body.capabilities(l.body).integratedMuscle),
        stock:round(s.energy+l.reserve),reserve:l.reserve
      };
    }
    if(!live.remaining)live.challenge="stable";
    const next={...s,energy:p.energy,tick:t,updatedAt:Math.max(s.updatedAt+1,now),live,memory,visits,discoveries,direction:rest?s.direction:a,lastAction:rest?"rest":"explore",
      reward:round(actual),predictionError:error,stability:round(clamp(1-after)),curiosity:round(clamp(s.curiosity+(rest?.006:-.005))),
      growth:round(clamp(s.growth+(rest?0:actual*.0007)))};
    if(intrinsic)live.intrinsic=intrinsicOutcome(s,next,intrinsic,choice,p,development);
    if(remodel&&development?.remodelEvidence){
      live.remodelLab=root.AriMechanogenesis.remodelOutcome(l.remodelLab,remodel.mode,development.remodelEvidence,t,a,p.harvest-p.cost,next.energy+live.reserve-s.energy-l.reserve);
    }
    if(corridor&&development?.corridorEvidence){
      live.corridorLab=body.corridors.outcome(l.corridorLab,corridor.mode,development.corridorEvidence,t,a,p.harvest-p.cost,next.energy+live.reserve-s.energy-l.reserve);
    }
    if(joint){
      const evidence=development?.jointEvidence;
      live.jointLab=root.AriOrganogenesis.joints.outcome(l.jointLab,joint.mode,evidence,t,a,p.harvest-p.cost,
        next.energy+live.reserve-s.energy-l.reserve,body.geometry(live.body));
    }
    live.cx.s=autonomousOutcome(plan,next,choice,neural);
    // Local goal reliability reflects the measured need, not generic drive.
    // An unchanged unsuccessful action can reduce confidence, but never
    // receives positive credit for a counterfactual outcome it did not cause.
    if(improvements.needCoupling===true&&plan.goal&&choice.embodied?.eligible){
      const goal=plan.goal,at=5+goal,delta=plan.needs[goal-1]-autonomousNeeds(next,neural)[goal-1];
      const old=cognitive.b[at],target=choice.embodied.changed?50+50*clamp(delta*8,-1,1):delta<.025?Math.max(0,old-10):old;
      live.cx.b[at]=Math.round(clamp(.8*old+.2*target,0,100));
    }
    if(!dormant){
      const nextSense=senses(next,t+1,live.remaining?live.challenge:"stable",sensory,false,neural,integument);
      live.weights=train(l.weights,sensed.features,a,clamp(3*(before-after)+.015*actual-(p.energy<=0?.8:0),-1,1),nextSense.features);
      live.updates=l.updates+1;
      if(env==="stable"&&!thinking&&!p.cognitive.work&&!p.cognitive.gap&&!p.cognitive.memory&&!p.cognitive.novelty&&!p.cognitive.ambiguity&&!p.cognitive.salience&&!p.cognitive.integration)Object.assign(live,adaptTraits(l,s.seed,fitness(next)));
      live.morphology=round(clamp(l.morphology+.013*(clamp(.5*next.growth+.3*(1-live.fatigue)+.2*(1-error))-l.morphology)));
      if(live.activeCycles%4===0)live.observations=[...l.observations,[t,p.energy,p.reserve,p.fatigue,a,ENV.indexOf(env),thinking?1:0]].slice(-10);
    }
    if(economics)live.economics=economicsOutcome(s,next,economics);
    if(differentiation&&development?.differentiationEvidence){
      const e=development.differentiationEvidence,O=root.AriOrganogenesis;
      let chosen=next,evidence=e,memoryResult=null;
      if(e.applied||e.profile){
        const {differentiationMode,developmentMemoryMode,...controlFlags}=improvements;
        const ordinaryOptions={dormant,thinking,signalAvailable,developmental,metabolic,circulation,endocrine,hepatic,renal,programmed,neural,immunity,sensory,integument,connective,cerebellar,spontaneous,bioelectric,locomotionAdaptive,improvements:controlFlags};
        const control=step(s,{...ordinaryOptions,now});
        let result=e.profile?differentiationProfileGate(next,control,e.profile,differentiation.mode==="profileExact"):{gate:differentiationGate(next,control,e.trial,["isofunctional","horizon"].includes(differentiation.mode))};
        if(result.gate==="pass"&&differentiation.mode==="horizon")result=differentiationHorizon(next,control,e.trial,ordinaryOptions,8,!!developmentMemoryMode);
        const gate=result.gate;
        memoryResult=result;
        chosen=gate==="pass"?next:control;
        evidence={...e,...(e.profile?{profile:{...e.profile,loadGain:result.loadGain||0}}:{}),horizonCycles:result.horizonCycles||0,applied:gate==="pass",gate,matchedCostDelta:gate==="pass"?next.live.lastCost-control.live.lastCost:0};
      }
      chosen.live.differentiationLab=O.differentiation.outcome(l.differentiationLab,differentiation.mode,evidence,t,a,chosen.live.lastHarvest-chosen.live.lastCost,chosen.energy+chosen.live.reserve-s.energy-l.reserve,{...body.geometry(chosen.live.body),raw:chosen.live.body.connective});
      if(improvements.developmentMemoryMode)chosen.live.developmentMemoryLab=O.developmentalMemory.outcome(l.developmentMemoryLab,improvements.developmentMemoryMode,t,e.developmentMemory,memoryResult,chosen,{eligible:true,env,dormant,thinking});
      return chosen;
    }
    if(improvements.developmentMemoryMode&&l.developmentMemoryLab){
      next.live.developmentMemoryLab=root.AriOrganogenesis.developmentalMemory.outcome(l.developmentMemoryLab,improvements.developmentMemoryMode,t,null,null,next,{eligible:false,env,dormant,thinking});
    }
    if(["guarded","isofunctional"].includes(remodel?.mode)&&development?.remodelEvidence?.applied){
      const {remodelMode,...controlFlags}=improvements;
      const control=step(s,{now,dormant,thinking,signalAvailable,developmental,metabolic,circulation,endocrine,hepatic,renal,programmed,neural,immunity,sensory,integument,connective,cerebellar,spontaneous,bioelectric,locomotionAdaptive,improvements:controlFlags});
      const gate=remodelGate(next,control,remodel.mode==="isofunctional"),chosen=gate==="pass"?next:control;
      const evidence={...development.remodelEvidence,applied:gate==="pass",gate,matchedCostDelta:gate==="pass"?next.live.lastCost-control.live.lastCost:0};
      chosen.live.remodelLab=root.AriMechanogenesis.remodelOutcome(l.remodelLab,remodel.mode,evidence,t,a,chosen.live.lastHarvest-chosen.live.lastCost,chosen.energy+chosen.live.reserve-s.energy-l.reserve);
      return chosen;
    }
    return next;
  }
  function catchUp(s,now=Date.now()){
    const elapsed=Math.max(0,Math.min(60,Math.floor((now-s.live.lastCycleAt)/STEP_MS)));
    if(!elapsed)return s;let next=s;for(let i=0;i<elapsed;i++)next=step(next,{dormant:true});return {...next,updatedAt:Math.max(s.updatedAt+1,now),live:{...next.live,lastCycleAt:now}};
  }
  function respond(s,kind,now=Date.now()){
    if(!Number.isInteger(kind)||kind<1||kind>4||(kind>=2&&s.live.comm.aid===s.tick+1))return s;
    let next={...s,updatedAt:now,live:{...s.live}};
    if(kind===1){next={...base.touch(s,now),live:{...s.live,fatigue:round(clamp(s.live.fatigue-.025))}};}
    if(kind===2)next.energy=round(clamp(s.energy+.12));
    if(kind===3)next.live.fatigue=round(clamp(s.live.fatigue-.18));
    if(kind===4){
      // Provide labeled examples from the actual synthetic field, then measure post-update residual.
      const env=s.live.remaining?s.live.challenge:"stable",t=s.tick+1,{cues}=senses(s,t,env);
      let total=0;
      next.live.pred=s.live.pred.map(([w,b],i)=>{
        const actual=field(s,t,env,i),e=actual-clamp(w*cues[i]+b),nw=round(clamp(w+.15*e*cues[i],0,1.5)),nb=round(clamp(b+.12*e,-.5,.5));
        total+=Math.abs(actual-clamp(nw*cues[i]+nb));return [nw,nb];
      });
      next.live.forecastError=round(.65*s.live.forecastError+.35*total/4);next.predictionError=next.live.forecastError;
    }
    next.live.drive=round(drive(next.energy,next.live.reserve,next.live.fatigue));
    next.stability=round(clamp(1-next.live.drive));
    next.live.comm=communication.response(s,next,kind);
    next.live.semi=signs.respond(s.live.semi,kind,s.seed,s.tick);
    if(kind>=2)next.live.comm={...next.live.comm,aid:s.tick+1};
    return next;
  }
  function touch(s,now=Date.now()){return respond(s,1,now);}
  function communicationTrial(s,on,now=Date.now()){return {...s,updatedAt:now,live:{...s.live,comm:communication.trial(s.live.comm,on)}};}
  function receiveSign(s,raw,mode=0,now=Date.now()){const semi=signs.hear(s.live.semi,raw,mode);return semi===s.live.semi?s:{...s,updatedAt:now,live:{...s.live,semi}};}
  function revealSign(s,sector,now=Date.now()){const semi=signs.reveal(s.live.semi,sector,s.seed,s.tick);return semi===s.live.semi?s:{...s,updatedAt:now,live:{...s.live,semi}};}
  function suspendCommunication(s,now=Date.now()){const comm=communication.abort(s.live.comm),semi=signs.abort(s.live.semi);return comm===s.live.comm&&semi===s.live.semi&&!semi.h?s:{...s,updatedAt:now,live:{...s.live,comm,semi:{...semi,h:null}}};}
  function thinkingSignal(s,now=Date.now()){return {...s,updatedAt:now,live:{...s.live,thinkingSignals:s.live.thinkingSignals+1,comm:communication.abort(s.live.comm),semi:{...signs.abort(s.live.semi),h:null}}};}
  function challenge(s,kind,now=Date.now()){
    if(!ENV.includes(kind))return s;
    return {...s,updatedAt:now,live:{...s.live,challenge:kind,remaining:kind==="stable"?0:12}};
  }
  function setCapacity(s,limit,now=Date.now()){const next=body.setLimit(s.live.body,limit);return next===s.live.body?s:{...s,updatedAt:now,live:{...s.live,body:next}};}
  function isolate(s,k,now=Date.now()){return {...s,updatedAt:now,live:{...s.live,body:body.isolate(s.live.body,k)}};}
  // Owner diagnostic: a paired single-cycle counterfactual from the same saved state.
  // Never writes, trains, advances, or mutates the account organism.
  function organProbe(s){
    const clean=isolate(s,0,s.updatedAt),t=s.tick+1,env=s.live.remaining?s.live.challenge:"stable",cues=senses(clean,t,env).cues;
    const action=cues.indexOf(Math.max(...cues)),p=physiology(clean,action,field(clean,t,env,action),env,false,t);
    const measure=state=>body.inspect(body.develop(state,{...p},cues,env,false,t,action).body);
    const baseline=measure(clean),metrics=[[6,"Support · link strain","supportStrain"],[6,"Support · deformation","movement"],[7,"Contractile · displacement","lastDistance"],[7,"Contractile · energy work","work"],[3,"Transport · carrier flux","flux"],[4,"Sensory · excitation","excitation"],[4,"Sensory · muscles with all pathways","integratedMuscle"],[4,"Sensory · motor work","work"],[6,"Support · muscles with all pathways","integratedMuscle"],[3,"Transport · muscles with all pathways","integratedMuscle"],[5,"Repair · waste clearance","clearance"]];
    const isolated=new Map();const rows=metrics.map(([role,label,key])=>{
      if(!body.inspect(clean.live.body).counts[role])return {label,available:false};
      if(!isolated.has(role))isolated.set(role,measure(isolate(clean,role,s.updatedAt)));
      return {label,available:true,enabled:baseline[key],suppressed:isolated.get(role)[key]};
    });
    // Same body and actual resource budget: suppress only the new developmental mechanics and regulation.
    const legacyDevelopment=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,true,true,true,false).body);
    for(const [label,key] of [["Developmental feedback · load","load"],["Developmental feedback · motor displacement","lastDistance"],["Developmental feedback · mineral stiffness","stiffness"],["Developmental feedback · integrated muscles","integratedMuscle"]])rows.push({label,available:baseline.n>1,enabled:baseline[key],suppressed:legacyDevelopment[key]});
    // Identical single-cycle body with pressure-assisted perfusion disabled.
    const noPump=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,true,true,true,true,false).body);
    for(const [label,key] of [["Circulation · nutrient carrier flux","flux"],["Circulation · mean nutrient stock","nutrients"],["Circulation · waste clearance","clearance"],["Circulation · mean waste","waste"]])rows.push({label,available:baseline.circulation.candidateGroups>0,enabled:baseline[key],suppressed:noPump[key]});
    // Same initial cells, resources, action and noise; only geometry adaptation differs.
    const noHormones=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,true,true,true,true,true,false).body);
    for(const [label,key] of [["Endocrine · mean nutrient stock","nutrients"],["Endocrine · waste clearance","clearance"],["Endocrine · mean waste","waste"]])rows.push({label,available:baseline.endocrine.respondingCells>0,enabled:baseline[key],suppressed:noHormones[key]});
    const noLiver=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,true,true,true,true,true,true,false).body);
    for(const [label,key] of [["Liver-like tissue · mean mobile nutrient stock","nutrients"],["Liver-like tissue · waste clearance","clearance"],["Liver-like tissue · mean waste","waste"]])rows.push({label,available:baseline.hepatic.activeGroups>0||baseline.hepatic.released>0,enabled:baseline[key],suppressed:noLiver[key]});
    const noKidney=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,true,true,true,true,true,true,true,false).body);
    for(const [label,key] of [["Renal · mean mobile nutrients","nutrients"],["Renal · waste clearance","clearance"],["Renal · mean waste","waste"]])rows.push({label,available:baseline.renal.activeGroups>0,enabled:baseline[key],suppressed:noKidney[key]});
    const noProgrammed=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,true,true,true,true,true,true,true,true,false).body);
    rows.push({label:"Programmed death · surviving cells",available:baseline.apoptosis.candidates>0,enabled:baseline.n,suppressed:noProgrammed.n});
    const noCenters=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,true,true,true,true,true,true,true,true,true,false).body);
    for(const [label,key] of [["Neural centers · carrier flux","flux"],["Neural centers · waste clearance","clearance"],["Neural centers · local stock","nutrients"],["Neural centers · displacement","lastDistance"]])rows.push({label,available:baseline.cns.activeCenters>0,enabled:baseline[key],suppressed:noCenters[key]});
    // Owner-local paired ablation; keep every preexisting organ and the
    // graded CNS enabled. No extra cloud request or live state mutation.
    if(baseline.cns.bioelectric?.endpointDeliveries){
      const withoutPulses=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,...Array(17).fill(true),false).body);
      for(const [label,key] of [["Bioelectric · nutrient stock","nutrients"],["Bioelectric · waste clearance","clearance"],["Bioelectric · muscle work","work"],["Bioelectric · displacement","lastDistance"]])rows.push({label,available:true,enabled:baseline[key],suppressed:withoutPulses[key]});
    }
    if(baseline.locomotor?.workingMuscles){
      const withoutLocomotor=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,...Array(18).fill(true),false).body);
      for(const [label,key] of [["Locomotion · displacement","lastDistance"],["Locomotion · muscle work","work"],["Locomotion · nutrient stock","nutrients"],["Locomotion · deformation","movement"]])rows.push({label,available:true,enabled:baseline[key],suppressed:withoutLocomotor[key]});
    }
    const noImmune=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,true,true,true,true,true,true,true,true,true,true,false).body);
    for(const [label,key] of [["Immunity · nutrients","nutrients"],["Immunity · waste clearance","clearance"],["Immunity · mean waste","waste"],["Immunity · surviving cells","n"]])rows.push({label,available:baseline.immune.helpedCells>0,enabled:baseline[key],suppressed:noImmune[key]});
    rows.push({label:"Immunity · mean damage",available:baseline.immune.helpedCells>0,enabled:baseline.apoptosis.meanDamage,suppressed:noImmune.apoptosis.meanDamage});
    if(clean.live.body.rec){
      const sensedOn=step(clean,{improvements:{},sensory:true}),sensedOff=step(clean,{improvements:{},sensory:false}),on=body.inspect(sensedOn.live.body),off=body.inspect(sensedOff.live.body);
      const available=on.receptors.routed.some(x=>x>0);
      rows.push({label:"Specialized receptors · forecast error",available:available&&sensedOn.live.lastChoice!==4,enabled:sensedOn.forecastError,suppressed:sensedOff.forecastError},{label:"Specialized receptors · harvest",available,enabled:sensedOn.live.lastHarvest,suppressed:sensedOff.live.lastHarvest},{label:"Specialized receptors · displacement",available,enabled:on.lastDistance,suppressed:off.lastDistance},{label:"Specialized receptors · remaining energy",available,enabled:sensedOn.energy,suppressed:sensedOff.energy});
    }
    if(clean.live.body.skin){
      const matchedOn=body.inspect(step(clean,{improvements:{},integument:true}).live.body),matchedOff=body.inspect(step(clean,{improvements:{},integument:false}).live.body),available=matchedOn.skin.coatedCells>0;
      for(const [label,key] of [["Integument · mean nutrient stock","nutrients"],["Integument · mean waste","waste"],["Integument · deformation","movement"],["Integument · waste clearance","clearance"]])rows.push({label,available,enabled:matchedOn[key],suppressed:matchedOff[key]});
      rows.push({label:"Integument · surface wear stock lost",available,enabled:matchedOn.skin.wearLoss,suppressed:matchedOff.skin.wearLoss});
    }
    if(clean.live.body.connective){
      const on=body.inspect(step(clean,{improvements:{},connective:true}).live.body),off=body.inspect(step(clean,{improvements:{},connective:false}).live.body),available=on.connective.links.some(v=>v>0);
      for(const [label,key] of [["Connective tissue · deformation","movement"],["Connective tissue · pressure","pressure"],["Connective tissue · displacement","lastDistance"],["Connective tissue · nutrient stock","nutrients"]])rows.push({label,available,enabled:on[key],suppressed:off[key]});
      on.connective.labels.forEach((label,h)=>rows.push({label:label+" · current local strain",available:on.connective.links[h]>0,enabled:on.connective.meanStrain[h],suppressed:off.connective.meanStrain[h]}));
    }
    if(clean.live.body.cerebellum){
      const enabled=step(clean,{improvements:{},cerebellar:true}),disabled=step(clean,{improvements:{},cerebellar:false}),on=body.inspect(enabled.live.body),off=body.inspect(disabled.live.body),available=on.cerebellum.motorRecipients>0;
      for(const [label,x,y] of [["Motor calibration · actual goal progress",enabled.live.nav.lastProgress,disabled.live.nav.lastProgress],["Motor calibration · displacement",on.lastDistance,off.lastDistance],["Motor calibration · blocked movement",Math.max(0,enabled.live.nav.attempt-on.lastDistance),Math.max(0,disabled.live.nav.attempt-off.lastDistance)],["Motor calibration · remaining energy",enabled.energy,disabled.energy]])rows.push({label,available,enabled:x,suppressed:y});
    }
    if(clean.live.body.rhythm){
      const enabled=step(clean,{improvements:{},spontaneous:true}),disabled=step(clean,{improvements:{},spontaneous:false}),on=body.inspect(enabled.live.body),off=body.inspect(disabled.live.body),available=on.rhythm.activeOscillators>0;
      for(const [label,x,y] of [["Motor rhythms · physical deformation",on.movement,off.movement],["Motor rhythms · distance",on.lastDistance,off.lastDistance],["Motor rhythms · remaining energy",enabled.energy,disabled.energy]])rows.push({label,available,enabled:x,suppressed:y});
    }
    const roundOnly=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,false).body,false);
    for(const [label,key] of [["Membrane · pressure","pressure"],["Membrane · resource delivery","delivery"],["Membrane · waste","waste"]])rows.push({label,available:true,enabled:baseline[key],suppressed:roundOnly[key]});
    const withoutLearning=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,false).body);
    for(const [label,key] of [["Cell learning · nutrient reserves","nutrients"],["Cell learning · waste","waste"],["Cell learning · resource delivery","delivery"]])rows.push({label,available:true,enabled:baseline[key],suppressed:withoutLearning[key]});
    const withoutSociety=body.inspect(body.develop(clean,{...p},cues,env,false,t,action,1,true,true,false).body);
    for(const [label,key] of [["Collective · nutrient reserves","nutrients"],["Collective · waste","waste"],["Collective · carrier flux","flux"]])rows.push({label,available:baseline.n>1,enabled:baseline[key],suppressed:withoutSociety[key]});
    // Repeated flow-only comparison: exact same contacts, starting memory and
    // shifted resource budget. Independent policy learning stays enabled in both arms.
    const O=root.AriOrganogenesis,C=O.cellMind,S=O.collective,v=body.geometry(clean.live.body),genes=O.genetics.read(v.g,clean.live.body.genetics).alleles;
    const run=(enabled,efficient=true,genetic=true)=>{
      let stock=v.organ,cm=clean.live.body.cellMind,cs=clean.live.body.collective,stress=0,cost=0,worst=0,messages=0,coordCost=0;
      for(let k=0;k<12;k++){
        const budget={...p,ambient:p.ambient*(k<6?.35:1),harvest:p.harvest*(k<6?.25:1)};
        const social=S.signal(v.g,v.net,stock,cs,enabled&&p.energy>=.20,p.energy,{efficient,tick:t+k,rest:action===4,cellMind:cm}),plan=C.plan(v.g,v.net,stock,cm,(i,j)=>root.AriLife.noise(s.seed,t+k+i,j),p.energy,true,social);
        const next=O.flow(v.g,v.net,stock,p.energy,budget,cues,env,0,plan.actions,social,genetic?genes:null);
        const individual=C.learn(v.g,v.net,plan,next,next.effort),collective=S.learn(v.g,v.net,plan,social,next,next);
        cm=C.pack(v.g,individual.state);cs=S.pack(v.g,collective.state);stock={...stock,...next};
        const means=v.net.ids.map(i=>.75*(1-stock.nut[i])+.25*stock.waste[i]);
        stress+=means.reduce((a,b)=>a+b,0)/means.length;worst+=Math.max(...means);cost+=individual.cost+collective.cost;messages+=social.messages;coordCost+=collective.cost;
      }
      return [stress/12,worst/12,cost,messages,coordCost];
    };
    if(baseline.n>1){
      const a=run(true),b=run(false),dense=run(true,false);
      ["Collective 12-cycle fixed-body · mean stress","Collective 12-cycle fixed-body · worst-cell stress","Collective 12-cycle fixed-body · learning energy"].forEach((label,i)=>rows.push({label,available:true,enabled:a[i],suppressed:b[i]}));
      ["Neural efficiency · mean stress (sparse / dense)","Neural efficiency · worst-cell stress (sparse / dense)","Neural efficiency · total learning energy (sparse / dense)","Neural efficiency · routed messages (sparse / dense)","Neural efficiency · coordination energy (sparse / dense)"].forEach((label,i)=>rows.push({label,available:true,enabled:a[i],suppressed:dense[i]}));
    }
    if(v.net.ids.some(i=>genes[i])){
      const a=run(true,true,true),b=run(true,true,false);
      ["Genetics · mean cell stress (expressed / neutral)","Genetics · worst-cell stress (expressed / neutral)","Genetics · learning energy (expressed / neutral)"].forEach((label,i)=>rows.push({label,available:true,enabled:a[i],suppressed:b[i]}));
    }
    return rows;
  }
  root.AriLifeRuntime=Object.freeze({learningStatus,vision,bite,DEVELOPMENT_RELEASE,developmentPolicy,economicsPolicy,economicsOutcome,regulationPolicy,survivalLoad,growthReady,bankSurplus,release36Policy,release37Policy,release38Policy,release39Policy,selectionExperimentPolicy,biomechanicsExperimentPolicy,intrinsicExperimentPolicy,jointExperimentPolicy,corridorExperimentPolicy,remodelExperimentPolicy,remodelGate,differentiationExperimentPolicy,developmentalMemoryPolicy,differentiationGate,differentiationProfileGate,differentiationHorizon,habitatStatus,habitatFor,setHabitat,metabolicStatus,autonomousNeeds,autonomousPlan,autonomousStatus,beginAutonomousReview,finishAutonomousReview,conversationEvidence,recordConversation,cognitiveSummary,cognitiveDemand,setCapacity,organProbe,field,ecology,advanceEcology,selectGait,region,receiveSign,revealSign,respond,communicationTrial,suspendCommunication,isolate,VERSION,STEP_MS,RESERVE_MAX,create,hydrate,step,catchUp,touch,thinkingSignal,challenge,drive,senses,physiology,act});
})(globalThis);

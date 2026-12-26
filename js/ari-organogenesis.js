// Bounded, embodied organ analogues. No anatomy template, paid model calls, or age gates.
// The old role grid is retained for backward-safe snapshots; specialist roles are an additive overlay.
(function(root){
  "use strict";
  const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",M=root.AriMechanogenesis;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),r=x=>Math.round(x*10000)/10000||0;
  const finite=(v,a,b,f=0)=>Number.isFinite(v)?clamp(v,a,b):f;
  const code=x=>A[Math.round(clamp(x)*63)],k=v=>v>>3,signal=v=>(v&7)/7;
  const directions=[[1,0],[0,1],[-1,0],[0,-1]],patches=directions.map(([x,y])=>[x*6,y*6]), patchPositions=patches.map(([x,y],i)=>[x,y,[1.2,-1.5,1.0,-1.2][i]]);
  const height=o=>o.h?.[10]||0,targetFor=(o,a)=>o.h?.length>=11?patchPositions[a]:patches[a]?.concat(0);
  const obstacles=[[2.6,2.6,1.05],[-3,1.8,.85],[1.8,-3.2,.9]],GAITS=[{frequency:1.15,wavelength:.72},{frequency:1.65,wavelength:.95},{frequency:2.2,wavelength:1.24}];
  function valid(g,raw){return raw?.v===1&&typeof raw.c==="string"&&raw.c.length===M.ids(g).length*5&&[...raw.c].every(x=>A.includes(x));}
  function effective(g,raw){
    if(!valid(g,raw))return g;
    const out=g.slice();M.ids(g).forEach((i,j)=>{
      const role=A.indexOf(raw.c[j*5])>>3;
      if((role===6&&k(g[i])===5)||(role===7&&k(g[i])===4))out[i]=role*8+(g[i]&7);
    });return out;
  }
  function legacy(g){return g.map(v=>k(v)===6?40+(v&7):k(v)===7?32+(v&7):v);}
  function read(g,raw){
    const ok=valid(g,raw),stiff=[],exc=[],nut=[],waste=[];
    M.ids(g).forEach((i,j)=>{
      stiff[i]=ok?(A.indexOf(raw.c[j*5])&7)/7:0;
      exc[i]=ok?A.indexOf(raw.c[j*5+1])/63:0;
      nut[i]=ok?A.indexOf(raw.c[j*5+2])/63:signal(g[i]);
      waste[i]=ok?(A.indexOf(raw.c[j*5+3])*64+A.indexOf(raw.c[j*5+4]))/4095:0;
    });
    const values=Array.isArray(raw?.h)&&ok?raw.h:[];
    // Habitat x,y, lifetime locomotion, last displacement, work, nutrient flux, clearance, intake, actuation, load.
    const h=[r(finite(values[0],-8,8)),r(finite(values[1],-8,8)),r(finite(values[2],0,1e6)),
      ...Array.from({length:7},(_,i)=>r(finite(values[i+3],0,i===0?2:i===1?.02:i>=5?1:1000))),r(finite(values[10],-8,8))];
    return {stiff,exc,nut,waste,h};
  }
  function pack(g,o){
    let c="";for(const i of M.ids(g)){
      const role=k(g[i]),mineral=role===6?Math.round(clamp(o.stiff[i]||0)*7):0;
      const w=Math.round(clamp(o.waste[i]||0)*4095);c+=A[(role>=6?role*8:0)+mineral]+code(o.exc[i]||0)+code(o.nut[i]||0)+A[w>>6]+A[w&63];
    }return {v:1,c,h:o.h.map(r)};
  }
  // A shared bounded local learning rule, with six base64 characters of individual
  // state per occupied cell: prior stress, trend, three learned action values,
  // and last action + observation count. It uses no external model or chat text.
  const CM_SCALE=.12,CM_ZERO=[32,32,32,32,32,0],CM_LABELS=["conserve","exchange","clear waste"];
  const cmInt=(v,max=1e7)=>Math.floor(finite(v,0,max));
  const cmSigned=(v,range)=>Math.round(clamp(v/range,-1,1)*31)+32;
  const cmValue=(v,range)=>(clamp(v,1,63)-32)/31*range;
  function cmValid(g,raw){return raw?.v===1&&typeof raw.c==="string"&&raw.c.length===M.ids(g).length*6&&/^[A-Za-z0-9_-]+$/.test(raw.c)&&[...raw.c].every((x,i)=>i%6!==5||A.indexOf(x)<48);}
  function cmRead(g,raw){
    const memory=[],ok=cmValid(g,raw);
    M.ids(g).forEach((i,j)=>memory[i]=ok?[...raw.c.slice(j*6,j*6+6)].map(x=>A.indexOf(x)):CM_ZERO.slice());
    const t=Array.isArray(raw?.t)&&ok?raw.t:[];
    return {memory,t:[...Array.from({length:5},(_,i)=>cmInt(t[i])),r(finite(t[5],0,1)),r(finite(t[6],-1,1)),r(finite(t[7],0,.002)),...Array.from({length:3},(_,i)=>cmInt(t[8+i],5000)),r(finite(t[11],0,1))]};
  }
  function cmPack(g,m){
    let c="";for(const i of M.ids(g))c+=(m.memory[i]||CM_ZERO).map((x,j)=>A[cmInt(x,j===5?47:63)]).join("");
    return {v:1,c,t:m.t.slice()};
  }
  function cmObserve(net,stock){
    const out=[];
    for(const i of net.ids){
      const deficit=1-clamp(stock.nut[i]||0),waste=clamp(stock.waste[i]||0),ns=net.adj[i];
      const peer=ns.reduce((a,j)=>a+1-clamp(stock.nut[j]||0),0)/Math.max(1,ns.length);
      out[i]={deficit,waste,peer,stress:clamp(.58*deficit+.25*waste+.17*(ns.length?peer:deficit))};
    }
    return out;
  }
  function cmPlan(g,net,o,raw,noise,energy,enabled=true,social=null,neural=null){
    const next=cmRead(g,raw),seen=cmObserve(net,o),actions=[],cnsChanged=[],predictions=[],errors=[],trend=[],support=[],trials=[],individual=[],counts=[0,0,0];let shared=0,observed=0,naiveError=0,reflexes=0;
    for(const i of net.ids){
      const m=next.memory[i],count=m[5]%16,previous=m[0]/63,oldTrend=cmValue(m[1],.5),actual=seen[i].stress;
      const error=count?Math.abs(actual-clamp(previous+oldTrend)):0;
      errors[i]=error;observed+=count?1:0;naiveError+=count?Math.abs(actual-previous):0;
      // Temper a trend which just performed worse than simply persisting the
      // last observation; retain fast learning on coherent changing conditions.
      trend[i]=count?clamp((error<=Math.abs(actual-previous)+.004?.55:.20)*oldTrend+.45*(actual-previous),-.5,.5):0;
      predictions[i]=clamp(actual+trend[i]);
    }
    for(const i of net.ids){
      const m=next.memory[i],a=seen[i],ns=net.adj[i];
      // Read only the strongest relayed contacts and a small rotating local sample.
      // Physical stock sensing and mechanics still use the complete contact graph.
      const partners=social?.enabled&&social.efficient&&ns.length>4?[...new Set([...(social.sources[i]||[]).filter(j=>j>=0),...Array.from({length:2},(_,k)=>ns[(i+social.tick+k)%ns.length])])]:ns;
      const experienced=partners.filter(j=>next.memory[j][5]%16>=3);
      // Only local contacts transmit compressed forecast and learned action values.
      const warning=experienced.reduce((v,j)=>v+Math.max(0,predictions[j]-seen[j].stress),0)/Math.max(1,experienced.length);
      const peerQ=k=>experienced.reduce((v,j)=>v+cmValue(next.memory[j][2+k],CM_SCALE),0)/Math.max(1,experienced.length);
      if(!enabled||energy<.20){actions[i]=-1;individual[i]=-1;trials[i]=false;support[i]=0;continue;}
      shared+=experienced.length;support[i]=warning;
      const spread=ns.reduce((v,j)=>v+Math.abs(a.deficit-seen[j].deficit),0)/Math.max(1,ns.length);
      // Shared prior scores describe possible actions, while each cell's own values
      // are fitted from observed consequences. No role or body shape is assigned.
      const urgency=Math.max(a.deficit,predictions[i]);
      const priors=[.042*urgency,.045*spread+.021*warning,.10*a.waste];
      const scores=priors.map((v,k)=>v+.78*cmValue(m[2+k],CM_SCALE)+.22*peerQ(k));
      let choice=scores.indexOf(Math.max(...scores));const explore=noise(i,238)<(social?.enabled&&social.efficient&&social.rest?.025:.10);
      if(explore)choice=Math.min(2,Math.floor(noise(i,239)*3));
      individual[i]=choice;
      if(!explore&&social?.enabled&&ns.length){
        const remote=social.remote[i],trust=social.gain[i],surplus=clamp((o.nut[i]-.18)/.55);
        const cooperativity=(.55+.45*trust)*social.throttle;
        // An upstream cell can volunteer exchange despite not being locally stressed.
        scores[1]+=.065*remote[0]*surplus*cooperativity;
        scores[2]+=.055*remote[1]*clamp(a.waste/.15)*cooperativity;
        choice=scores.indexOf(Math.max(...scores));
      }
      // Adaptive coordination centers bias the existing paid cell actions.
      // Individual exploration and emergency reflexes retain precedence.
      let beforeNeural=choice;const command=neural?.directives[i];
      if(command&&!explore){
        scores[1]+=.12*command[0]*clamp((o.nut[i]-.25)/.50);
        scores[2]+=.13*command[1]*clamp((o.waste[i]||0)/.20);
        scores[0]+=.045*command[0]*clamp((.32-o.nut[i])/.32);
        choice=scores.indexOf(Math.max(...scores));
      }
      // Local emergency reflexes do not need a relayed signal or whole-body order.
      // They use the existing paid exchange/clear actions; no free nutrient/energy.
      if(social?.enabled&&social.efficient){
        const reflex=a.waste>.60?2:(o.nut[i]>.45&&ns.some(j=>o.nut[j]<.12)?1:-1);
        if(reflex>=0){choice=beforeNeural=reflex;reflexes++;}
      }
      actions[i]=choice;cnsChanged[i]=Boolean(command&&choice!==beforeNeural);trials[i]=explore;counts[choice]++;
    }
    return {next,seen,actions,cnsChanged,individual,predictions,errors,trend,support,trials,shared,observed,naiveError,counts,noise,reflexes,enabled:enabled&&energy>=.20};
  }
  function cmLearn(g,net,plan,after,effort){
    if(!plan.enabled)return {state:plan.next,cost:0};
    const actual=cmObserve(net,after),n=Math.max(1,net.ids.length),t=plan.next.t;let error=0,reward=0,updates=0,cost=0;
    for(const i of net.ids){
      const m=plan.next.memory[i],choice=plan.actions[i],old=cmValue(m[2+choice],CM_SCALE);
      // Reward comes from measured post-flow nutrient/waste state (including
      // neighbor reserve), minus actual extra substrate expenditure and a role
      // activity opportunity cost. It is not an independently verified causal effect.
      const paid=effort[i]||0,penalty=choice===0&&[4,6,7].includes(k(g[i]))?.006:0;
      const result=clamp(plan.seen[i].stress-actual[i].stress-.35*paid-penalty,-CM_SCALE,CM_SCALE);
      const target=cmSigned(old+.38*(result-old),CM_SCALE);
      updates+=target!==m[2+choice]?1:0;
      m[2+choice]=target;m[0]=Math.round(plan.seen[i].stress*63);m[1]=cmSigned(plan.trend[i],.5);
      m[5]=choice*16+Math.min(15,m[5]%16+1);
      error+=plan.errors[i];reward+=result;cost+=paid;
    }
    const energyCost=r(Math.min(.0007,.055*cost/n+.00008));
    plan.next.t=[Math.min(1e7,t[0]+1),Math.min(1e7,t[1]+net.ids.length),Math.min(1e7,t[2]+updates),Math.min(1e7,t[3]+plan.shared),t[4],r(error/Math.max(1,plan.observed)),r(reward/n),energyCost,...plan.counts,r(plan.naiveError/Math.max(1,plan.observed))];
    return {state:plan.next,cost:energyCost};
  }
  function cmInherit(mind,i,parent){
    const parentMemory=mind.memory[parent]||CM_ZERO;
    // Bounded learned action values (not the parent's observations, context, or age).
    mind.memory[i]=[32,32,...parentMemory.slice(2,5).map(v=>Math.round(32+.65*(v-32))),0];
    mind.t[4]=Math.min(1e7,mind.t[4]+1);
  }
  function cmInspect(g,raw){
    const {memory,t}=cmRead(g,raw),ids=M.ids(g),n=Math.max(1,ids.length),counts=[0,0,0];
    let trained=0,learned=0,forecast=0;
    for(const i of ids){const m=memory[i];if(m[5]%16){trained++;counts[Math.floor(m[5]/16)]++;forecast+=clamp(m[0]/63+cmValue(m[1],.5));}if(m.slice(2,5).some(v=>v!==32))learned++;}
    return {cells:ids.length,experiencedCells:trained,learnedCells:learned,meanForecast:trained?r(forecast/trained):0,cycles:t[0],observations:t[1],valueUpdates:t[2],neighborObservations:t[3],birthTransfers:t[4],lastForecastError:t[5],lastPersistenceError:t[11],lastMeanReward:t[6],lastEnergyCost:t[7],actions:counts,labels:CM_LABELS.slice(),bytes:ids.length*6};
  }
  function cmAffinity(mind,i,role){
    const m=mind.memory[i];if(!m||m[5]%16<3)return 0;
    const action=role===2?0:role===3?1:role===5?2:-1;
    return action<0?0:.035*clamp(cmValue(m[2+action],CM_SCALE)/CM_SCALE,-1,1);
  }
  const cellMind=Object.freeze({affinity:cmAffinity,valid:cmValid,read:cmRead,pack:cmPack,plan:cmPlan,learn:cmLearn,inherit:cmInherit,inspect:cmInspect});
  // Revision 11: two 6-bit request channels and two signed 9-bit learned values
  // in five characters per cell. Fractional quantization uses reproducible
  // stochastic rounding, avoiding the old small-reward dead zone.
  // Contact conductance depends on both endpoints; no dense edge matrix or leader.
  const CS_ZERO=[0,0,256,256],CS_METRICS=24;
  const csValue=q=>(clamp(q,1,511)-256)/255;
  const csCode=(v,u=.5)=>{const q=clamp(256+255*v,1,511),base=Math.floor(q);return base+(u<q-base?1:0);};
  function csValid(g,raw){
    const v=raw?.v,n=M.ids(g).length;
    return (v===1||v===2||v===3)&&typeof raw.c==="string"&&raw.c.length===n*(v===1?3:5)&&/^[A-Za-z0-9_-]+$/.test(raw.c)&&Array.isArray(raw.t)&&raw.t.length===(v===3?CS_METRICS:v===2?14:10)&&raw.t.every(Number.isFinite);
  }
  function csRead(g,raw){
    const ok=csValid(g,raw),memory=[],version=ok?raw.v:0;
    M.ids(g).forEach((i,j)=>{
      if(!ok){memory[i]=CS_ZERO.slice();return;}
      const a=[...raw.c.slice(j*(version===1?3:5),(j+1)*(version===1?3:5))].map(x=>A.indexOf(x));
      if(version===1){memory[i]=[a[0],a[1],csCode(cmValue(a[2],1)),256];return;}
      const packed=a[2]*4096+a[3]*64+a[4];memory[i]=[a[0],a[1],Math.max(1,packed>>9),Math.max(1,packed&511)];
    });
    const t=ok?raw.t:[];
    return {memory,t:[...Array.from({length:5},(_,i)=>cmInt(t[i])),r(finite(t[5],-1,1)),r(finite(t[6],0,.0003)),r(finite(t[7],0,1000)),r(finite(t[8],0,1000)),cmInt(t[9]),cmInt(t[10]),r(finite(t[11],0,1)),r(finite(t[12],0,1)),cmInt(t[13]),...Array.from({length:10},(_,i)=>cmInt(t[14+i]))]};
  }
  function csPack(g,m){return {v:3,c:M.ids(g).map(i=>{
    const [a,b,q,v]=m.memory[i]||CS_ZERO,packed=Math.max(1,cmInt(q,511))*512+Math.max(1,cmInt(v,511));
    return A[cmInt(a,63)]+A[cmInt(b,63)]+A[packed>>12]+A[(packed>>6)&63]+A[packed&63];
  }).join(""),t:m.t.slice()};}
  const csNeed=(o,i)=>[clamp((.55-(o.nut[i]||0))/.55),clamp(((o.waste[i]||0)-.12)/.88)];
  function csSignal(g,net,o,raw,enabled,energy=1,options={}){
    const old=csRead(g,raw),next={memory:old.memory.map(m=>m.slice()),t:old.t.slice()},channels=[],remote=[],gain=[],relay=[],sources=[],relaying=[],emitting=[];
    const efficient=options.efficient!==false,tick=Number.isInteger(options.tick)?options.tick:old.t[13],rest=!!options.rest;
    let relayed=0,messages=0,candidates=0,inhibited=0,pruned=0,warnings=0,senders=0;
    const throttle=enabled?(.20+.80*clamp((energy-.20)/.55))*(efficient&&rest?.68:1):0;
    if(!enabled)return {next,channels,remote,gain,relay,sources,relaying,relayed,messages,candidates,inhibited,pruned,warnings,senders,throttle,efficient,rest,tick,enabled:false};
    const mind=efficient&&options.cellMind?cmRead(g,options.cellMind).memory:null,observations=mind?cmObserve(net,o):null;
    // Event-driven pulses: high-priority messages bypass cadence. Mild requests
    // are refreshed at bounded, staggered intervals rather than repeatedly broadcast.
    for(const i of net.ids){
      const m=old.memory[i],strength=Math.max(m[0],m[1])/63;
      const urgent=strength>=.40,interval=strength>=.18?2:strength>=.06?3:5;
      emitting[i]=strength>0&&(!efficient||urgent||(tick+i)%Math.max(1,interval+(rest?1:0)+(throttle<.45?1:0))===0);
      if(emitting[i])senders++;
    }
    for(const i of net.ids){
      const m=old.memory[i],local=csNeed(o,i),ns=net.adj[i],trust=csValue(m[2]),learnedRelay=csValue(m[3]);
      if(mind){const h=mind[i],actual=observations[i].stress,previous=h[0]/63,trend=cmValue(h[1],.5);
        // A rising, reasonably accurate prior stress forecast advances a
        // near-threshold local request. No imaginary resources or damage.
        if(h[5]%16>=3&&trend>.012&&Math.abs(actual-clamp(previous+trend))<=Math.abs(actual-previous)+.004){
          const k=(1-o.nut[i])*.58>(o.waste[i]||0)*.25?0:1;
          const near=k===0?o.nut[i]<.65:(o.waste[i]||0)>.08;
          if(near){local[k]=clamp(local[k]+Math.min(.12,.55*trend));warnings++;}
        }
      }
      gain[i]=trust;relay[i]=learnedRelay;
      const received=[0,0],from=[-1,-1];let competing=0;
      for(const j of ns){
        const p=old.memory[j],strength=Math.max(p[0],p[1])/63;
        if(!strength)continue;
        candidates++;
        if(!emitting[j])continue;
        const sourceGain=csValue(p[2]),sourceRelay=csValue(p[3]);
        // Functional pruning only: poor endpoints skip weak, nonurgent packets.
        // Emergency requests still travel; no anatomical contact is destroyed.
        if(efficient&&strength<.40&&sourceRelay+learnedRelay<-.48){pruned++;continue;}
        competing++;
        const conductance=clamp((.74+.05*(trust+sourceGain)+.045*(learnedRelay+sourceRelay))*(.82+.18*throttle),.40,.91);
        for(let k=0;k<2;k++){const v=Math.floor(p[k]*conductance)/63;if(v>received[k]){received[k]=v;from[k]=j;}}
        if(!efficient)messages++;
      }
      if(efficient){
        // At most one winning contact per request channel. Duplicate weak traffic
        // is inhibited by local crowding; urgent requests remain unsuppressed.
        const unique=new Set(from.filter(j=>j>=0));messages+=unique.size;
        const competition=clamp((competing-2)/8);
        for(let k=0;k<2;k++)if(received[k]>0&&received[k]<.30&&competition>0){received[k]*=1-.35*competition;inhibited++;}
      }
      remote[i]=received;sources[i]=from;
      // Small decaying trace bridges intermittent pulses without creating new
      // information; source signals still travel only one physical hop per cycle.
      channels[i]=local.map((v,k)=>Math.max(v,received[k],efficient?Math.floor(m[k]*.35)/63:0));
      next.memory[i]=[...channels[i].map(v=>Math.round(v*63)),m[2],m[3]];
      relaying[i]=received.some((v,k)=>v>local[k]+.025);if(relaying[i])relayed++;
    }
    return {next,channels,remote,gain,relay,sources,relaying,relayed,messages,candidates,inhibited,pruned,warnings,senders,throttle,efficient,rest,tick,enabled:true};
  }
  function csLearn(g,net,plan,social,after,flow){
    if(!social.enabled)return {state:social.next,cost:0};
    const t=social.next.t,n=Math.max(1,net.ids.length);let updates=0,relayUpdates=0,cooperators=0,reward=0,changed=0;
    const observed=cmObserve(net,after),improvement=i=>plan.seen[i].stress-observed[i].stress;
    const outcomes=[],credit=[],count=[],noise=plan.noise||(()=>.5);
    for(const i of net.ids){
      if(plan.actions[i]!==plan.individual[i])changed++;
      const a=plan.actions[i],ns=net.adj[i],m=social.next.memory[i];
      if(!ns.length)continue;
      // Extra targeted transport/clearance is credited only when actual flow
      // occurred. Neighborhood relief remains correlational, not causal proof.
      const peer=ns.reduce((v,j)=>v+improvement(j),0)/ns.length,benefit=flow.assistance?.[i]||0;
      const result=clamp((.75*peer+.25*improvement(i)+.45*benefit-.3*(flow.effort[i]||0))*14,-1,1);
      outcomes[i]=result;
      if(!((a===1&&social.remote[i][0]>.08)||(a===2&&social.remote[i][1]>.08)))continue;
      cooperators++;
      const old=csValue(m[2]),q=csCode(old+.30*(result-old),noise(i,241));
      updates+=q!==m[2]?1:0;m[2]=q;reward+=result;
    }
    // A selected contact gets local sender/receiver credit when a message
    // won the synchronous relay; penalize signaling without physiological relief.
    for(const i of net.ids){
      if(!social.relaying[i])continue;
      const value=clamp((outcomes[i]||0)-.008*(1-social.throttle),-1,1);
      credit[i]=(credit[i]||0)+value;count[i]=(count[i]||0)+1;
      for(const j of new Set(social.sources[i].filter((j,k)=>j>=0&&social.remote[i][k]>.025))){
        credit[j]=(credit[j]||0)+value;count[j]=(count[j]||0)+1;
      }
    }
    for(const i of net.ids){if(!count[i])continue;const m=social.next.memory[i],old=csValue(m[3]),target=clamp(credit[i]/count[i],-1,1),q=csCode(old+.24*(target-old),noise(i,242));relayUpdates+=q!==m[3]?1:0;m[3]=q;}
    // Shortage throttles optional cooperation overhead, not core metabolism.
    // Charge modeled energy only for routed messages, actual cooperative activity
    // and a bounded maintenance overhead. Dense control retains revision 11 cost.
    const cost=r(Math.min(.0003,.00003+.00015*social.messages/Math.max(1,n*4)+.00009*cooperators/n)*social.throttle);
    social.next.t=[Math.min(1e7,t[0]+1),Math.min(1e7,t[1]+social.messages),Math.min(1e7,t[2]+social.relayed),Math.min(1e7,t[3]+cooperators),Math.min(1e7,t[4]+updates),r(reward/Math.max(1,cooperators)),cost,r(flow.coordinatedFlux||0),r(flow.coordinatedClearance||0),Math.min(1e7,t[9]+changed),Math.min(1e7,t[10]+relayUpdates),r(social.throttle),r(clamp((flow.coordinatedUtility||0)/n)),Math.min(1e7,t[13]+1),Math.min(1e7,t[14]+(social.efficient?1:0)),Math.min(1e7,t[15]+social.candidates),Math.min(1e7,t[16]+Math.max(0,social.candidates-social.messages)),Math.min(1e7,t[17]+social.inhibited),Math.min(1e7,t[18]+social.pruned),Math.min(1e7,t[19]+social.warnings),Math.min(1e7,t[20]+(plan.reflexes||0)),Math.min(1e7,t[21]+(social.efficient&&social.rest?1:0)),cmInt(social.candidates),cmInt(social.messages)];
    return {state:social.next,cost};
  }
  function csInspect(g,net,raw){
    const {memory,t}=csRead(g,raw),ids=net.ids,n=Math.max(1,ids.length);
    let active=0,learned=0,learnedRelays=0,links=0,resource=0,waste=0,trust=0,relay=0;
    for(const i of ids){const [a,b,c,d]=memory[i];if(a||b)active++;if(c!==256)learned++;if(d!==256)learnedRelays++;resource+=a/63;waste+=b/63;trust+=csValue(c);relay+=csValue(d);for(const j of net.adj[i])if(j>i&&(a||b||memory[j][0]||memory[j][1]))links++;}
    return {cells:ids.length,signalingCells:active,learnedCooperationCells:learned,learnedRelayCells:learnedRelays,signalingContacts:links,meanResourceRequest:r(resource/n),meanWasteRequest:r(waste/n),meanCooperationGain:r(trust/n),meanRelayGain:r(relay/n),cycles:t[0],messages:t[1],relayedCellCycles:t[2],cooperativeActions:t[3],cooperationUpdates:t[4],lastMeanReward:t[5],lastEnergyCost:t[6],lastCoordinatedFlux:t[7],lastCoordinatedClearance:t[8],changedDecisions:t[9],relayUpdates:t[10],lastEnergyThrottle:t[11],lastTargetedBenefit:t[12],precisionCycles:t[13],efficientCycles:t[14],candidateMessages:t[15],suppressedMessages:t[16],inhibitedChannels:t[17],prunedContactAttempts:t[18],predictiveWarnings:t[19],reflexActions:t[20],consolidationCycles:t[21],lastCandidateMessages:t[22],lastTransmittedMessages:t[23],lastSuppressionRatio:t[22]?r(1-t[23]/Math.max(t[22],t[23])):0,bytes:ids.length*5,precisionBits:9};
  }
  function csAffinity(social,i,role){
    if(!social.enabled)return 0;const demand=social.remote[i]||[0,0],g=social.gain[i]||0,v=social.relay[i]||0;
    return role===3?.022*demand[0]*(1+g)*social.throttle:role===5?.022*demand[1]*(1+g)*social.throttle:role===4?(.012*Math.max(...demand)*(1+g)+.045*Math.max(0,v)*(social.relaying[i]?1:.25))*social.throttle:0;
  }
  const collective=Object.freeze({valid:csValid,read:csRead,pack:csPack,signal:csSignal,learn:csLearn,inspect:csInspect,affinity:csAffinity});
  function habitat(o,action,n=1,locality=false){
    if(action===4||!directions[action])return {access:1,traction:1};
    const [x,y]=o.h,z=height(o),patch=targetFor(o,action),d=Math.hypot(x-patch[0],y-patch[1],z-patch[2]);
    // Ambient sector harvesting remains available to immature bodies; movement improves access.
    const diffuse=clamp(1.16-.026*d,.82,1.16),localized=clamp(1.20-.095*d,.30,1.20),dependence=clamp((n-1)/(n+36));
    const access=diffuse*(1-dependence)+localized*dependence;
    // Research: replace part of the long-range floor with a near-field capture
    // envelope. Young bodies still receive their original diffuse protection.
    const proximity=clamp(1-(d-1.25)/6),capture=locality?access*(1-clamp(Number(locality))*dependence*.92*(1-proximity**2)):access;
    return {access:capture,dependence,distance:d,proximity,traction:1-.35*Math.max(0,...obstacles.map(([a,b,c])=>clamp(1-(Math.hypot(x-a,y-b,z)-c)/2)))};
  }
  // Reduced-order overdamped habitat: viscosity and porous substrate contact
  // vary in world coordinates. Local radius scale matches the existing medium.
  // Support is a soft contact load, not a solid floor or a gravity simulation.
  function substrateHeight(x,y){return -.85+.22*Math.sin(.55*x)*Math.cos(.48*y);}
  function environmentContact(o,local,exposure,stiff,grip,resistance,terrain=false){
    const x=clamp(o.h[0]+.065*local[0],-8,8),y=clamp(o.h[1]+.065*local[1],-8,8),z=clamp(height(o)+.065*(local[2]||0),-8,8);
    const surface=clamp(exposure),baseViscosity=clamp(Number.isFinite(resistance)?resistance:rhythmMedium(o,local)),
      // Fixed, spatially heterogeneous roughness and flow resistance. No
      // random teleport, free work, or new physics iterations.
      texture=terrain?.5+.5*Math.sin(1.25*x+.45*z)*Math.cos(1.1*y-.38*z):.5,
      viscosity=terrain?clamp(baseViscosity*(.78+.44*texture)):baseViscosity;
    const porous=clamp(1-Math.abs(z-substrateHeight(x,y))/.70);
    const wall=clamp((Math.max(Math.abs(x),Math.abs(y),Math.abs(z))-7.1)/.9);
    const obstacle=Math.max(0,...obstacles.map(([a,b,c])=>clamp(1-Math.abs(Math.hypot(x-a,y-b,z)-c)/.65)));
    const support=surface*Math.max(porous,wall,obstacle);
    // An exposed surface exchanges momentum with the surrounding medium.
    // Mineralized tissue couples more strongly when bearing substrate load.
    const traction=clamp((surface*(.20+.38*viscosity)+support*(.34+.24*clamp(stiff)))*(terrain?.75+.50*texture:1));
    const mobility=1/(1+viscosity+3*traction*clamp(grip));
    return {support,viscosity,traction,mobility,...(terrain?{texture}:{})};
  }
  // Sense a nearby obstacle, and deflect around its edge rather than teleport past it.
  function steer(o,action){
    const target=targetFor(o,action);if(!target)return [0,0,0];
    const [x,y]=o.h,z=height(o),dx=target[0]-x,dy=target[1]-y,dz=target[2]-z,d=Math.hypot(dx,dy,dz);
    if(d<.12)return [0,0,0];
    let ax=dx/d,ay=dy/d,az=dz/d;
    for(const [a,b,radius] of obstacles){
      const ox=a-x,oy=b-y,oz=-z,dist=Math.hypot(ox,oy,oz);
      if(dist>radius+2.1||dist<.001)continue;
      const ux=ox/dist,uy=oy/dist,uz=oz/dist,forward=ax*ux+ay*uy+az*uz;
      if(forward>.15){
        const side=ax*(-uy)+ay*ux>=0?1:-1,avoid=clamp((radius+2.1-dist)/1.65)*forward;
        ax=ax*(1-avoid)-uy*side*avoid-ux*.28*avoid;
        ay=ay*(1-avoid)+ux*side*avoid-uy*.28*avoid;
        az=az*(1-avoid)-uz*.28*avoid;
        const norm=Math.hypot(ax,ay,az);if(norm>.001){ax/=norm;ay/=norm;az/=norm;}
      }
    }
    return [ax,ay,az];
  }
  function move(o,dx,dy,dz=0){
    const old=o.h;let xx=old[0],yy=old[1],zz=height(o);
    // Sweep the represented center through a volume, with spherical obstacle collisions.
    const steps=Math.min(32,Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.24)));
    const clear=(x,y,z)=>obstacles.every(([a,b,c])=>Math.hypot(x-a,y-b,z)>=c);
    let traveled=0;
    for(let j=0;j<steps;j++){
      const x=clamp(xx+dx/steps,-8,8),y=clamp(yy+dy/steps,-8,8),z=clamp(zz+dz/steps,-8,8),beforeX=xx,beforeY=yy,beforeZ=zz;
      if(clear(x,y,z)){xx=x;yy=y;zz=z;}
      else{if(clear(x,yy,zz))xx=x;if(clear(xx,y,zz))yy=y;if(clear(xx,yy,z))zz=z;}
      traveled+=Math.hypot(xx-beforeX,yy-beforeY,zz-beforeZ);
    }
    return [r(xx),r(yy),r(clamp(old[2]+traveled,0,1e6)),r(traveled),r(zz)];
  }
  // Convert measured local actuation to substrate-coupled thrust in habitat units.
  // There is no waypoint translation: without a contracting body there is no locomotion.
  function locomote(g,p,net,o,prepared,motion,action,isolation){
    const paths=prepared.pathIsolation===isolation&&prepared.paths?prepared.paths:integration(g,net,o,isolation),axis=prepared.axis,dist=Math.hypot(...axis),n=Math.max(1,net.ids.length);
    if(prepared.environmentPhysics==="reaction"&&(!prepared.externalMobility||!motion.externalReaction||prepared.spontaneous))return {movement:move(o,0,0),attempted:0,progress:0,thrust:0,motorCost:prepared.work,external:{reactionMagnitude:0,alignment:0,physicalAccepted:false,physicalThrust:0}};
    if(prepared.spontaneous&&prepared.work>0&&paths.integrated.some(i=>prepared.active[i]>.0001)){
      const medium=rhythmMedium(o),v=motion.drift.map(x=>x*2.5*(1-medium)),mag=Math.hypot(...v),scale=mag>.08?.08/mag:1,d=v.map(x=>x*scale),movement=move(o,...d);
      return {movement,attempted:r(Math.hypot(...d)),progress:0,thrust:0,motorCost:r(prepared.work+.003*movement[3]),spontaneous:true,deformation:r(motion.movement)};
    }
    if(action===4||!prepared.work||dist<.001)return {movement:move(o,0,0),attempted:0,progress:0,thrust:0,motorCost:prepared.work};
    let tension=0;
    for(const i of net.ids)if(k(g[i])===7&&prepared.active[i]>0){
      const neighbors=net.adj[i],alignment=neighbors.reduce((sum,j)=>{
        const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],dz=(p[j][2]||0)-(p[i][2]||0),d=Math.hypot(dx,dy,dz);
        return sum+Math.abs((dx*axis[0]+dy*axis[1]+dz*(axis[2]||0))/Math.max(.001,d));
      },0)/Math.max(1,neighbors.length);
      const fiber=prepared.fiber?.[i],directional=fiber?.length===3?.45+.55*Math.abs(fiber[0]*axis[0]+fiber[1]*axis[1]+fiber[2]*(axis[2]||0)):1;
      const grip=paths.anchored.has(i)?(prepared.stress ? .65+.35*(paths.anchorStrength[i]||0) : 1):.25,relay=paths.motor.has(i)?1:.18,carrier=paths.supplied(i)?1:.50;
      tension+=prepared.active[i]*alignment*directional*grip*relay*carrier;
    }
    const traction=habitat(o,action,n).traction,thrust=Math.min(.33,35*tension/n)*traction;
    const drift=motion.drift.map(v=>v*2.5*traction);
    let direction=axis,reactionAlignment=0;
    if(prepared.locomotorGrip&&motion.contactReaction){
      const v=motion.contactReaction,mag=Math.hypot(...v);
      if(mag>1e-7){reactionAlignment=clamp((v[0]*axis[0]+v[1]*axis[1]+v[2]*axis[2])/mag);
        const blend=motion.practiceDeformation>0?0:.25*reactionAlignment*clamp((motion.contactContrast||0)*3),mix=axis.map((u,j)=>(1-blend)*u+blend*v[j]/mag),norm=Math.hypot(...mix);
        if(norm>.001)direction=mix.map(x=>x/norm);
      }
    }
    // A contact-only arm is an explicit falsification control: no target-axis
    // thrust. The adaptive arm retains the existing directed motor pathway and adds
    // only signed measured mechanical displacement.
    const contactOnly=prepared.embodiedLocomotion==="contact";
    const actualDrift=drift;
    let dx=actualDrift[0]+(contactOnly?0:direction[0]*thrust),dy=actualDrift[1]+(contactOnly?0:direction[1]*thrust),dz=(actualDrift[2]||0)+(contactOnly?0:direction[2]||0)*thrust;
    const magnitude=Math.hypot(dx,dy,dz),scale=magnitude>.42?.42/magnitude:1;dx*=scale;dy*=scale;dz*=scale;
    const target=targetFor(o,action),initialDistance=Math.hypot(o.h[0]-target[0],o.h[1]-target[1],height(o)-target[2]);
    const goalProgress=m=>initialDistance-Math.hypot(m[0]-target[0],m[1]-target[1],m[4]-target[2]);
    let movement=move(o,dx,dy,dz),physicalAccepted=false,physicalThrust=0;
    const rawReaction=motion.externalReaction||[0,0,0],reactionNorm=Math.hypot(...rawReaction),reactionMagnitude=Math.min(.33,35*reactionNorm/n,thrust);
    // Consume only accepted physical force evidence. Transient practice never
    // moves the world. No target vector enters the reaction-only propulsion.
    if(prepared.environmentPhysics&&!(motion.practiceDeformation>0)&&reactionMagnitude>0){
      const v=rawReaction.map(x=>x/reactionNorm*reactionMagnitude);
      if(prepared.environmentPhysics==="reaction"){
        // Drift from moved cells plus a signed traction reaction. Same upper
        // displacement budget; no legacy directed thrust remains in this arm.
        const d=drift.map((x,i)=>x+v[i]),mag=Math.hypot(...d),budget=Math.min(.42,magnitude);
        const q=mag>budget?d.map(x=>x*budget/mag):d;
        [dx,dy,dz]=q;movement=move(o,...q);physicalThrust=reactionMagnitude;physicalAccepted=true;
      }else if(prepared.environmentPhysics==="guarded"){
        // A physically biased proposal can replace an existing motor move only
        // when measured travel/cost does not rise and resource progress improves.
        const blend=.18+.18*(prepared.externalPreference||0),mag=Math.hypot(dx,dy,dz),d=[dx+blend*v[0],dy+blend*v[1],dz+blend*v[2]],dm=Math.hypot(...d);
        if(mag>0&&dm>0){
          const q=d.map(x=>x*Math.min(1,mag/dm)),candidate=move(o,...q);
          const selection=prepared.selection,opportunityOk=!selection||!(selection.mask&1)||habitat({h:[candidate[0],candidate[1],0,0,0,0,0,0,0,0,candidate[4]]},action,n,selection.locality??true).access>=habitat({h:[movement[0],movement[1],0,0,0,0,0,0,0,0,movement[4]]},action,n,selection.locality??true).access;
          if(opportunityOk&&candidate[3]<=movement[3]&&goalProgress(candidate)>goalProgress(movement)+.0001){[dx,dy,dz]=q;movement=candidate;physicalAccepted=true;physicalThrust=blend*reactionMagnitude;}
        }
      }
    }else if(prepared.environmentPhysics==="reaction"){
      // When no usable external reaction exists, do not silently substitute
      // the target-directed motor force in this research arm.
      const mag=Math.hypot(...drift),q=mag>.42?drift.map(x=>x*.42/mag):drift;[dx,dy,dz]=q;movement=move(o,...q);
    }
    // Research-only reduced-order gravity: spatially varying downward load.
    // Apply after the motor proposal; passive settling is not credited as thrust.
    if(prepared.selection?.mode==="research"&&(prepared.selection.mask&2)){
      const gravity=.5+.5*Math.sin(.47*o.h[0]+.31*o.h[1]);
      const floor=substrateHeight(movement[0],movement[1]);
      const drop=Math.min(.035*(prepared.selection.locality??1)*(.5+gravity),Math.max(0,movement[4]-floor));
      if(drop>0){
        const settled=move({h:[movement[0],movement[1],movement[2],0,0,0,0,0,0,0,movement[4]]},0,0,-drop);
        movement=[settled[0],settled[1],movement[2],movement[3],settled[4]];
      }
    }
    const progress=goalProgress(movement);
    return {movement,attempted:r(Math.hypot(dx,dy,dz)),progress:r(progress),thrust:r(contactOnly||prepared.environmentPhysics==="reaction"?physicalThrust:thrust),...(prepared.environmentPhysics?{external:{reactionMagnitude,alignment:reactionNorm?clamp(rawReaction.reduce((a,x,i)=>a+x*axis[i],0)/reactionNorm,-1,1):0,physicalAccepted,physicalThrust}}:{}),...(prepared.locomotorGrip?{reactionAlignment:r(reactionAlignment)}:{}),motorCost:r(prepared.work+.003*movement[3])};
  }
  // All paths use actual contact edges. Role activation can be suppressed without deleting anatomy.
  function integration(g,net,o,isolation=0){
    const motor=new Set(),queue=[],support=new Set(),delivery=new Set();
    for(const i of net.ids){
      const role=k(g[i]);
      if(role===4&&isolation!==4){motor.add(i);queue.push(i);}
      if(role===7&&isolation!==6&&net.adj[i].some(j=>k(g[j])===6))support.add(i);
      if(isolation!==3&&(role===3||net.adj[i].some(j=>k(g[j])===3)))delivery.add(i);
    }
    for(let at=0;at<queue.length;at++)for(const j of net.adj[queue[at]]){
      if((k(g[j])===4||k(g[j])===7)&&!motor.has(j)){motor.add(j);queue.push(j);}
    }
    const muscles=net.ids.filter(i=>k(g[i])===7);
    // Local transport and structural support actually constrain usable muscle output.
    const supplied=i=>delivery.has(i)||net.adj[i].some(j=>delivery.has(j));
    const anchored=new Set(support),chain=[...support],anchorStrength=[];
    for(const i of support)anchorStrength[i]=Math.max(...net.adj[i].filter(j=>k(g[j])===6).map(j=>o.stiff[j]||0));
    for(let at=0;at<chain.length;at++)for(const j of net.adj[chain[at]])if(k(g[j])===7&&!anchored.has(j)){anchored.add(j);chain.push(j);}
    // Transmit the best local mineralized anchor strength across adjacent
    // contractile cells with bounded attenuation; unmineralized support still works weakly.
    for(let pass=0;pass<4;pass++)for(const i of muscles)if(anchored.has(i)){
      anchorStrength[i]=Math.max(anchorStrength[i]||0,...net.adj[i].filter(j=>k(g[j])===7&&anchored.has(j)).map(j=>.78*(anchorStrength[j]||0)));
    }
    const integrated=muscles.filter(i=>motor.has(i)&&anchored.has(i)&&supplied(i)&&isolation!==7);
    const mean=(xs,fn)=>r(xs.reduce((a,i)=>a+fn(i),0)/Math.max(1,xs.length));
    return {motor,anchored,anchorStrength,supplied,integrated,metrics:{
      motorReach:mean(muscles,i=>motor.has(i)?1:0),supportReach:mean(muscles,i=>anchored.has(i)?1:0),transportReach:mean(muscles,i=>supplied(i)?1:0),
      integratedMuscle:integrated.length,integratedMuscleFraction:r(integrated.length/Math.max(1,muscles.length)),
      integratedExcitation:mean(integrated,i=>o.exc[i]||0),
      integratedNutrients:mean(integrated,i=>o.nut[i]||0)
    }};
  }
  // Local contact tensor derives a principal fiber from actual geometry, without a
  // predefined front, joint, spine or target body. The sign is immaterial.
  function principalFiber(g,p,net,i){
    const vectors=net.adj[i].map(j=>{
      const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],dz=(p[j][2]||0)-(p[i][2]||0),d=Math.hypot(dx,dy,dz);
      return d>.001?[dx/d,dy/d,dz/d,k(g[j])===7||k(g[j])===6?1.4:1]:null;
    }).filter(Boolean);
    if(!vectors.length)return {axis:[0,0,0],coherence:0};
    const tensor=[0,0,0,0,0,0,0,0,0];
    for(const v of vectors)for(let a=0;a<3;a++)for(let b=0;b<3;b++)tensor[a*3+b]+=v[a]*v[b]*v[3];
    const multiply=a=>[tensor[0]*a[0]+tensor[1]*a[1]+tensor[2]*a[2],tensor[3]*a[0]+tensor[4]*a[1]+tensor[5]*a[2],tensor[6]*a[0]+tensor[7]*a[1]+tensor[8]*a[2]];
    const strength=a=>multiply(a).reduce((sum,v,i)=>sum+v*a[i],0);
    let best=vectors[0],score=strength(best);for(const v of vectors){const q=strength(v);if(q>score+1e-8){best=v;score=q;}}
    let axis=best.slice(0,3);
    for(let z=0;z<4;z++){const f=multiply(axis),d=Math.hypot(...f);if(d<.001)break;axis=f.map(v=>v/d);}
    const weight=vectors.reduce((a,v)=>a+v[3],0);
    const coherence=clamp(strength(axis)/weight);
    return {axis,coherence};
  }
  function developmentalStress(g,p,net,o,action){
    const ids=net.ids,n=Math.max(1,ids.length),axis=steer(o,action),hab=habitat(o,action,n);
    const meanExposure=ids.reduce((a,i)=>a+net.exposure[i],0)/n;
    const drag=[],load=[],fiber=[],coherence=[],demand=action===4?0:clamp((1.16-hab.access)/.65);
    const size=(n-1)/(n+36);
    for(const i of ids){
      const ns=net.adj[i],strain=ns.length?ns.reduce((a,j)=>a+Math.abs(M.dist(p[i],p[j])-(M.radius(g[i])+M.radius(g[j])-.025)),0)/ns.length:0;
      // Balanced drag differential (zero net external translation) produces real contact strain.
      const resistance=action===4?0:clamp(.16+.65*size+.24*(1-hab.traction))*(net.exposure[i]-meanExposure);
      drag[i]=axis.map(v=>-v*resistance*.23);
      load[i]=clamp(net.pressure[i]*.8+strain*2.7+Math.abs(resistance)*.55);
      const f=principalFiber(g,p,net,i);fiber[i]=f.axis;coherence[i]=f.coherence;
    }
    return {load,drag,fiber,coherence,demand,dependence:hab.dependence||0,access:hab.access};
  }
  // Role choice responds to actual local resources, contact geometry, strained load
  // paths and missing motor/structural functions. Useful tissue is more expensive
  // than an unspecialized cell; unconnected muscle is not rewarded by its category.
  function developmentalAffinity(g,net,stock,stress,i,role,locomotion,action,roleCounts=null){
    const ns=net.adj[i],n=Math.max(1,ns.length),supplied=clamp((stock.nut[i]||0)*1.4),shares=role=>(roleCounts?roleCounts[role]:ns.filter(j=>k(g[j])===role).length)/n;
    const support=shares(6),motor=shares(4),carrier=shares(3),muscle=shares(7),load=stress.load[i]||0;
    const need=action===4?0:clamp(.58*stress.demand+.42*clamp(1-(Math.max(0,locomotion.progress)/.18)));
    const stressRelief=clamp(load*(.35+.65*supplied));
    // Marginal structural benefit falls when a cell already has a supplied support network.
    if(role===6)return .20*stressRelief*(1-support)+.20*muscle*supplied*(1-support)-.18*support*load-.08*(1-supplied);
    if(role===5)return .16*load*(1-shares(5))+.12*(stock.waste[i]||0);
    if(role===7)return need*(.27*supplied*(.25+.75*(stress.coherence[i]||0))+.32*support+.18*motor+.12*carrier)-.14*(1-supplied)-.08*(1-Math.min(1,(support+motor+carrier)*2));
    if(role===3)return .19*muscle*(1-supplied);
    if(role===4)return .17*muscle*need;
    return 0;
  }
  function tissueArchitecture(g,net,o,p){
    const cluster=role=>{
      const ids=net.ids.filter(i=>k(g[i])===role),visited=new Set();let largest=0,clusters=0,span=0;
      for(const i of ids)if(!visited.has(i)){
        const q=[i];visited.add(i);let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
        for(let k0=0;k0<q.length;k0++){const j=q[k0],a=p[j];for(let d=0;d<3;d++){lo[d]=Math.min(lo[d],a[d]||0);hi[d]=Math.max(hi[d],a[d]||0);}for(const h of net.adj[j])if(k(g[h])===role&&!visited.has(h)){visited.add(h);q.push(h);}}
        largest=Math.max(largest,q.length);if(q.length>=3)clusters++;
        span=Math.max(span,Math.hypot(...hi.map((v,d)=>v-lo[d])));
      }return {cells:ids.length,largest,clusters,span:r(span)};
    };
    const support=cluster(6),muscle=cluster(7),fibers=net.ids.filter(i=>k(g[i])===7),coherence=fibers.reduce((a,i)=>a+principalFiber(g,p,net,i).coherence,0)/Math.max(1,fibers.length);
    const mineralized=net.ids.filter(i=>k(g[i])===6&&(o.stiff[i]||0)>=2/7).length;
    const access=Array.from({length:4},(_,a)=>habitat(o,a,net.ids.length).access);
    return {support,muscle,mineralized,meanFiberCoherence:r(coherence),resourceAccess:access.map(r),spatialDependence:r(habitat(o,0,net.ids.length).dependence||0)};
  }
  // Local sensory/contractile excitation and load-dependent mineral deposition.
  function prepare(g,p,net,o,energy,action,t,cues,isolation,gait=1,policy=null,alleles=null,developmental=true,neural=null,motorCalibration=null,rhythmPlan=null,intrinsicAnatomy=0,sharedPaths=null){
    const pattern=GAITS[gait]||GAITS[1],stiff=o.stiff.slice(),exc=o.exc.slice(),active=[],load=[],axis=rhythmPlan?.spontaneous?rhythmPlan.axis:steer(o,action),practice=!!rhythmPlan?.spontaneous,moving=action!==4||practice;
    const ids=net.ids,paths=sharedPaths??integration(g,net,o,isolation),stress=developmental?developmentalStress(g,p,net,o,action):null,deposits=[];let mineralCost=0,work=0,contraction=0;
    for(const i of ids){
      const role=k(g[i]),ns=net.adj[i],s=signal(g[i]),q=o.nut[i]||0,conserving=policy?.[i]===0;
      load[i]=stress?stress.load[i]:clamp(net.pressure[i]*.8+(ns.length?ns.reduce((a,j)=>a+Math.abs(M.dist(p[i],p[j])-(M.radius(g[i])+M.radius(g[j])-.025)),0)/ns.length:0)*2.7);
      const expression=geneExpressionCached(alleles?.[i]||0);
      if(role===6){
        const prev=stiff[i]||0;
        // Quantized material accumulates only where loaded and supplied; underuse permits resorption.
        let next=prev;
        if(isolation!==6&&energy>.45&&q>.20&&load[i]>.075&&(!conserving||load[i]>.16)&&root.AriLife.noise(i,t,142)<clamp(load[i]*1.8*(developmental?expression.mineralResponse:1)+.12))next=clamp(prev+1/7);
        else if(load[i]<.04&&root.AriLife.noise(i,t,143)<.16)next=clamp(prev-1/7);
        stiff[i]=Math.round(next*7)/7;if(stiff[i]>prev)deposits.push({i,prev,cost:(stiff[i]-prev)*.00045,priority:load[i]*q});
      }else stiff[i]=0;
      const linked=ns.filter(j=>k(g[j])===4||k(g[j])===7),relay=isolation===4?0:linked.reduce((a,j)=>a+(o.exc[j]||0),0)/Math.max(1,linked.length);
      const angle=t*pattern.frequency-(p[i][0]*axis[0]+p[i][1]*axis[1]+(p[i][2]||0)*(axis[2]||0))*pattern.wavelength,
        calibration=role===7?motorCalibration?.[i]:null,baseWave=.5+.5*Math.sin(angle),directedWave=calibration?.phase? .5+.5*Math.sin(angle+calibration.phase):baseWave,
        pulse=role===7?rhythmPlan?.motors[i]:rhythmPlan?.neural[i],rhythmic=Number.isFinite(pulse),basis=role===7?rhythmPlan?.basis[i]:null,offset=calibration?.phase||0,adjusted=basis&&offset?clamp(basis[0]+basis[1]*Math.cos(offset)+basis[2]*Math.sin(offset)):pulse,wave=practice?(rhythmic?adjusted:0):rhythmic?.45*directedWave+.55*adjusted:directedWave;
      const local=role===4&&isolation!==4&&moving?wave*(practice?.50:(.35+.65*cues[action]))*(.4+.6*net.exposure[i]):0;
      const motorSignal=moving&&isolation!==4&&paths.motor.has(i)?(neural?.directives[i]?.[2]||0)*.10:0;
      exc[i]=role===4||role===7?clamp(.20*(o.exc[i]||0)+.52*relay+local+motorSignal)*(conserving?.90:1):0;
      if(role===7&&moving&&isolation!==7&&energy>.34&&(!practice||rhythmic)){
        // Intrinsic twitch remains possible; coordinated movement requires sensory relay,
        // nutrient delivery and a load-bearing attachment path.
        const motorDrive=paths.motor.has(i)&&isolation!==4?exc[i]:0;
        const anchor=paths.anchored.has(i)?(developmental?.65+.35*(paths.anchorStrength[i]||0):1):.36,carrier=paths.supplied(i)?1:.60;
        active[i]=clamp((practice?wave*(.24+.48*motorDrive):(motorDrive*.88*(1+.40*(wave-baseWave))+wave*.12))*(calibration?.gain??1)*s*(.15+.85*q)*anchor*carrier*(developmental?expression.motorGain:1));
        work+=active[i]*.00035*(developmental?expression.motorCost:1);contraction+=active[i];
      }else active[i]=0;
    }
    // Clone-only candidate for a compliant joint: relative local loading,
    // repeated motor need, exposed tissue and redundant structural contacts.
    // One quantized step per cycle; no matter credit and no role deletion.
    let intrinsicJointChanges=0;
    if(developmental&&intrinsicAnatomy>.12&&action!==4&&!isolation&&energy>.34){
      let bestJoint=null;
      for(const i of ids){
        if(k(g[i])!==6||(o.stiff[i]||0)<5/7||load[i]>.82||net.exposure[i]<.06||(o.nut[i]||0)<.8)continue;
        const ns=net.adj[i],supports=ns.filter(j=>k(g[j])===6&&(o.stiff[j]||0)>=5/7),muscles=ns.filter(j=>k(g[j])===7&&active[j]>.02);
        if(supports.length<3||!muscles.length||!muscles.every(j=>net.adj[j].filter(h=>h!==i&&k(g[h])===6&&(o.stiff[h]||0)>=5/7).length>=2))continue;
        // Avoid core load paths: flex only where neighboring supports bear
        // greater load. Active neighboring contraction provides local demand.
        const neighborLoad=supports.reduce((a,j)=>a+load[j],0)/supports.length;
        if(neighborLoad<=load[i]+.015)continue;
        const value=intrinsicAnatomy*(neighborLoad-load[i])*net.exposure[i]*muscles.reduce((a,j)=>a+active[j],0);
        if(!bestJoint||value>bestJoint.value)bestJoint={i,value};
      }
      if(bestJoint){const i=bestJoint.i;stiff[i]=Math.round((o.stiff[i]-1/7)*7)/7;const at=deposits.findIndex(d=>d.i===i);if(at>=0)deposits.splice(at,1);intrinsicJointChanges=1;}
    }
    // Allocate the actual bounded mineral budget by measured supplied load,
    // not cell index; unbudgeted deposits never appear.
    for(const d of deposits.sort((a,b)=>b.priority-a.priority||a.i-b.i)){
      if(mineralCost+d.cost<=.002)mineralCost+=d.cost;else stiff[d.i]=d.prev;
    }
    // Hard energy ceiling prevents contraction from draining an organism in one cycle.
    const ceiling=practice?.0012:.004,scale=work>ceiling?ceiling/work:1;if(scale<1)for(const i of ids)active[i]*=scale;
    return {stiff,exc,active,load,stress,paths,...(intrinsicAnatomy>0?{intrinsicJointChanges}:{}),pathIsolation:isolation,fiber:stress?.fiber,drag:stress?.drag,work:work>0?Math.max(.0001,r(Math.min(work,ceiling))):0,mineralCost:r(Math.min(.002,mineralCost)),contraction:r(contraction*scale/Math.max(1,ids.filter(i=>k(g[i])===7).length)),axis,gripPhase:practice?rhythmPlan.gripPhase:Math.sin(t*pattern.frequency)>0?1:-1,spontaneous:practice,environmentDrag:rhythmPlan?.active?rhythmPlan.drag:null};
  }
  // Local, adaptive substrate contacts. Two compact characters per musculoskeletal
  // cell retain learned competence, grip strategy and outcome estimate. No
  // preset feet, limbs, body shape, additional mechanical steps or motor budget.
  const locoRole=i=>i===6||i===7,bioQ=v=>clamp((v-128)/127,-1,1),bioInit=()=>[0,0,0,0,0,0,0,0,0,0,0,0,128,128,128,128,0,0,0],bioResidualDecode=v=>[(v>>3)-4,(v&7)-4],bioResidualEncode=v=>A[(cmInt((v?.[0]||0)+4,7)<<3)|cmInt((v?.[1]||0)+4,7)],selectionQ=v=>clamp((v-128)/127,-1,1),selectionValues=()=>Array(12).fill(128),preciseOpportunity=v=>Math.round(v*1e8)/1e8;
  function locoRead(g,raw){
    const ids=M.ids(g).filter(i=>locoRole(k(g[i]))),level=[],mode=[],value=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===2*ids.length&&/^[A-Za-z0-9_-]*$/.test(raw.c);
    for(let h=0;h<ids.length;h++){const i=ids[h],v=ok?A.indexOf(raw.c[h*2]):0;level[i]=v>>2;mode[i]=v&3;value[i]=ok?A.indexOf(raw.c[h*2+1]):32;}
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===17?raw.t:[];
    const e=ok&&Array.isArray(raw.e)&&[9,13].includes(raw.e.length)?raw.e:null;
    const a39=ok&&Array.isArray(raw.s)&&raw.s.length===21?raw.s:null;
    const a40=ok&&Array.isArray(raw.b)&&[16,19].includes(raw.b.length)?raw.b:null,biomech=a40?[...Array.from({length:5},(_,i)=>cmInt(a40[i])),...Array.from({length:7},(_,i)=>r(finite(a40[5+i],0,1))),...Array.from({length:4},(_,i)=>cmInt(a40[12+i],255)),cmInt(a40[16]),cmInt(a40[17]),r(finite(a40[18],0,1))]:null;
    const residual=[];if(ok&&typeof raw.r==="string"&&raw.r.length===ids.length&&/^[A-Za-z0-9_-]*$/.test(raw.r))for(let i=0;i<ids.length;i++)residual[ids[i]]=bioResidualDecode(A.indexOf(raw.r[i]));
    const selection=a39?[...Array.from({length:5},(_,i)=>cmInt(a39[i])),r(finite(a39[5],0,1)),preciseOpportunity(finite(a39[6],-.12,.12)),r(finite(a39[7],-1,1)),r(finite(a39[8],0,.12)),...Array.from({length:12},(_,i)=>Number.isFinite(a39[9+i])?cmInt(a39[9+i],255):128)]:null;
    return {level,mode,value,...(biomech?{biomech,residual}:{}),...(selection?{selection}:{}),...(e?{environment:[cmInt(e[0]),cmInt(e[1]),r(finite(e[2],0,1)),r(finite(e[3],0,1)),r(finite(e[4],0,1)),r(finite(e[5],0,.33)),r(finite(e[6],-1,1)),cmInt(e[7]),r(finite(e[8],0,1)),...Array.from({length:4},(_,i)=>Number.isFinite(e[i+9])?cmInt(e[i+9],63):32)]}:{}),t:[cmInt(a[0],5000),cmInt(a[1],5000),cmInt(a[2],5000),cmInt(a[3],5000),cmInt(a[4]),cmInt(a[5]),cmInt(a[6]),r(finite(a[7],0,1)),r(finite(a[8],0,1)),r(finite(a[9],-.42,.42)),r(finite(a[10],0,.42)),r(finite(a[11],0,.004)),r(finite(a[12],0,.004)),r(finite(a[13],-1,1)),r(finite(a[14],0,1)),r(finite(a[15],0,1)),r(finite(a[16],0,1))]};
  }
  function locoPack(g,s){return {v:1,c:M.ids(g).filter(i=>locoRole(k(g[i]))).map(i=>A[(cmInt(s.level[i],15)<<2)|cmInt(s.mode[i],3)]+A[Number.isFinite(s.value[i])?cmInt(s.value[i],63):32]).join(""),t:s.t.slice(),...(s.environment?{e:s.environment.slice()}: {}),...(s.selection?{s:s.selection.slice()}: {}),...(s.biomech?{b:s.biomech.slice(),r:M.ids(g).filter(i=>locoRole(k(g[i]))).map(i=>bioResidualEncode(s.residual?.[i])).join("")}: {})};}
  function locoReset(s,i){if(s){s.level[i]=0;s.mode[i]=0;s.value[i]=32;if(s.residual)s.residual[i]=[0,0];}}
  function locoInspect(g,raw){
    const s=locoRead(g,raw),ids=M.ids(g).filter(i=>locoRole(k(g[i]))&&s.level[i]>=2),t=s.t;
    const modes=Array(4).fill(0);for(const i of ids)modes[s.mode[i]]++;
    const e=s.environment,a=s.selection,b=s.biomech;
    return {...(b?{biomechanics:{cycles:b[0],localSamples:b[1],physicalTransitions:b[2],acceptedLocalCycles:b[3],carryApplications:b[4],muscleSynchronization:b[5],coordinatedGroups:b[6]*4,flexibleFraction:b[7],localDeformation:b[8],residualFraction:b[9],anchorContrast:b[10],committedDistance:b[11],patternValues:b.slice(12,16).map(bioQ),rehearsalProposals:b[16],rehearsalAccepted:b[17],rehearsalDeformation:b[18]}}:{}),...(a?{selection:{cycles:a[0],participatingSamples:a[1],reactionCycles:a[2],physicalTransitions:a[3],positiveOpportunityCycles:a[4],terrainContrast:a[5],lastPotentialGain:a[6],lastReward:a[7],lastActualHarvest:a[8],contextValues:a.slice(9).map(selectionQ)}}:{}),...(e?{environment:{sampleCycles:e[0],reactionCycles:e[1],meanTraction:e[2],meanSupport:e[3],meanViscosity:e[4],reactionMagnitude:e[5],reactionAlignment:e[6],acceptedPhysicalTransitions:e[7],localReactionFraction:e[8],strategyValues:e.slice(9,13).map(v=>motorQ(v))}}:{}),competentCells:ids.length,anchorCells:t[0],releasedCells:t[1],workingMuscles:t[2],reallocatedMuscles:t[3],activeCycles:t[4],learningUpdates:t[5],acceptedStrategies:t[6],meanGrip:t[7],contactContrast:t[8],goalProgress:t[9],displacement:t[10],originalWork:t[11],allocatedWork:t[12],reward:t[13],slip:t[14],meanResistance:t[15],reactionAlignment:t[16],strategyCounts:modes,learnedCells:ids.filter(i=>s.value[i]!==32).length};
  }
  function locoPlan(g,pos,net,o,prepared,p,action,raw,isolation,noise,t,enabled=true,alleles=null){
    const state=locoRead(g,raw),prior=state.t.slice(),local=[],grip=[],work={state,local,grip,active:false,need:0,affinity:[]};
    state.t.fill(0);for(const i of [4,5,6])state.t[i]=prior[i];
    if(!enabled||isolation||!prepared.work||p.energy<.40||p.fatigue>.82||!prepared.stress)return work;
    const axis=prepared.axis,norm=Math.hypot(...axis);
    if(norm<.001)return work;
    const paths=prepared.paths||integration(g,net,o,isolation),integrated=new Set(paths.integrated),muscles=[],costs=[],quality=[],weighted=[],baseActive=prepared.active.slice(),act=prepared.active;
    if(!integrated.size)return work;
    const bioMask=Number.isInteger(p.biomechMask)?p.biomechMask&15:0,bio=bioMask&&p.environmentPhysics&&action!==4?{mask:bioMask,mode:p.biomechMode,residual:state.residual||[],groups:[],flex:[],phase:[],shadowScale:[],syncSum:0,syncN:0,groupCounts:[0,0,0,0],anchors:0,releases:0,tracked:0}:null,
      bioArchive=bio?(state.biomech||bioInit()):null;
    if(bio){
      bio.pattern=bio.mode==="practice"?0:noise(t,1003)<.2?Math.floor(noise(t,1004)*4):bioArchive.slice(12,16).reduce((best,v,i,a)=>v>a[best]+1?i:best,0);
      bio.cohort=i=>Math.min(3,Math.max(0,Math.floor(2+2*Math.tanh((pos[i][0]*axis[0]+pos[i][1]*axis[1]+(pos[i][2]||0)*axis[2])*.28))));
      bio.pulse=group=>bio.pattern===0?(prepared.gripPhase||1):bio.pattern===1?(group%2===0?1:-1)*(prepared.gripPhase||1):bio.pattern===2?Math.sin(t*.85-group*Math.PI/2):(group<2?1:-1)*(prepared.gripPhase||1);
    }
    const demand=clamp(.44*prepared.stress.demand+.32*clamp((.16-(o.h[3]||0))/.16)+.16*(p.habitat?.pressure||0)+.08*clamp((.75-p.energy)/.4));
    work.need=demand;
    // Quality derives from the local supply/relay/attachment path and actual
    // fiber alignment; priority is not determined by a prescribed limb index.
    let oldWork=0,desiredWork=0,working=0;
    for(const i of net.ids)if(k(g[i])===7&&act[i]>0){
      muscles.push(i);const unit=.00035*geneExpressionCached(alleles?.[i]||0).motorCost;costs[i]=unit;oldWork+=act[i]*unit;
      const f=prepared.fiber[i],aligned=f?.length?Math.abs(f[0]*axis[0]+f[1]*axis[1]+f[2]*axis[2]):.5,
        strength=paths.anchorStrength[i]||0,stock=o.nut[i]||0;
      quality[i]=integrated.has(i)?clamp(.46+.20*strength+.17*aligned+.12*stock+.05*net.exposure[i]-.12*net.pressure[i]):.12+.12*(paths.motor.has(i)?1:0)+.10*(paths.supplied(i)?1:0);
      const learned=p.embodiedLocomotion&&p.embodiedLocomotion!=="practice"&&integrated.has(i)?clamp(motorQ(state.value[i]??32),-.25,.25):0;
      let coordination=1;
      if(bio&&integrated.has(i)){
        let total=0,count=0;for(const j of net.adj[i])if(integrated.has(j)&&baseActive[j]>0){total+=baseActive[j];count++;}
        const group=bio.cohort(i),mean=count?total/count:act[i],sync=1-clamp(Math.abs(act[i]-mean)/Math.max(.05,act[i],mean));
        bio.groups[i]=group;bio.groupCounts[group]++;bio.syncSum+=sync;bio.syncN++;
        // Research only: coupling of neighbouring active muscles and a
        // learned phase cohort; never activate previously inactive tissue.
        if(bio.mode==="research"&&(bioMask&1))coordination=clamp(.72+.28*mean/Math.max(.02,act[i]),.70,1.30)*(.80+.20*bio.pulse(group));
      }
      weighted[i]=act[i]*(.36+1.46*quality[i]+.20*learned)*coordination;desiredWork+=weighted[i]*unit;
      if(integrated.has(i))working++;
    }
    if(!working||oldWork<=0||desiredWork<=0)return work;
    // Reassign already-paid contractions, not more energy. Preserve every
    // intrinsic twitch with a nonzero floor; capped work is never redistributed
    // into an isolated, disconnected or completely inactive muscle.
    const ratio=Math.min(oldWork,prepared.work)/desiredWork;let actualWork=0,reallocated=0,contraction=0;
    for(const i of muscles){const next=clamp(weighted[i]*ratio);act[i]=next;actualWork+=next*costs[i];contraction+=next;if(Math.abs(next-baseActive[i])>.0001)reallocated++;}
    prepared.contraction=r(contraction/Math.max(1,net.ids.filter(i=>k(g[i])===7).length));
    // Passive, exposure-weighted local grip changes mobility in the existing
    // five mechanical substeps. A support cell ahead of a contracting cell
    // can grip while the moving cell releases; feedback can select other phases.
    // There is intentionally no prescribed body front or fixed foot.
    let anchored=0,released=0,sumGrip=0,meanResistance=0,tracked=0;
    const externalMobility=p.environmentPhysics?[]:null,externalContacts=p.environmentPhysics?[]:null;let tractionSum=0,supportSum=0,viscositySum=0;
    const mask=Number.isInteger(p.selectionMask)?p.selectionMask&15:0,select=mask&&p.environmentPhysics&&action!==4?{mask,mode:p.selectionMode,context:[],pattern:[],terrainMin:1,terrainMax:0,harvest:p.harvest||0,captureRate:p.captureRate||0,locality:p.locality,priorAccess:habitat(o,action,net.ids.length,p.locality??!!(mask&1)).access,action}:null;
    const archive=select?(state.selection||[0,0,0,0,0,0,0,0,0,...selectionValues()]):null;
    for(const i of net.ids){
      const role=k(g[i]);if(!locoRole(role))continue;
      let activity=integrated.has(i)?act[i]||0:0,forward=0,weights=0;
      for(const j of net.adj[i]){
        if(role===6&&integrated.has(j)&&act[j]>0){const dx=pos[i][0]-pos[j][0],dy=pos[i][1]-pos[j][1],dz=(pos[i][2]||0)-(pos[j][2]||0),d=Math.hypot(dx,dy,dz);if(d>.001){forward+=act[j]*(dx*axis[0]+dy*axis[1]+dz*axis[2])/d;weights+=act[j];}activity=Math.max(activity,act[j]);}
        else if(role===7&&integrated.has(i)&&k(g[j])===6){const dx=pos[j][0]-pos[i][0],dy=pos[j][1]-pos[i][1],dz=(pos[j][2]||0)-(pos[i][2]||0),d=Math.hypot(dx,dy,dz);if(d>.001){forward-=activity*(dx*axis[0]+dy*axis[1]+dz*axis[2])/d;weights+=activity;}}
      }
      if(activity<=.0001||!weights||o.nut[i]<.25){state.level[i]=Math.max(0,(state.level[i]||0)-1);continue;}
      const resistance=prepared.environmentDrag?.[i]??rhythmMedium(o,pos[i]),load=prepared.load[i]||0,exposure=net.exposure[i]||0,
        need=clamp(.40*demand+.27*load+.20*resistance+.13*activity);
      state.level[i]=need>.075?Math.min(15,(state.level[i]||0)+1):Math.max(0,(state.level[i]||0)-1);
      const competent=state.level[i]>=2,oldMode=state.mode[i]||0,
        candidate=competent&&noise(i,941)<.16?(oldMode+1+Math.floor(noise(i,942)*3))%4:oldMode,
        align=clamp(forward/weights,-1,1),phase=prepared.gripPhase||0;
      // Four bounded phase responses are available to local learning: contact
      // pull, anticipatory release, inverted phase and compliant/low-slip.
      // Each is regulated by local force orientation, substrate and supply.
      const phaseBias=candidate===1?.22*phase:candidate===2?-.22*phase:0,
        // Local activation relative to the previous oscillator signal
        // changes the contact grip phase without another neural evaluation.
        localPhase=p.embodiedLocomotion&&p.embodiedLocomotion!=="practice"?clamp((activity-(o.exc[i]||0))*.25,-.12,.12):0,
        target=clamp(.50+(candidate===3?.28:.64)*align+phaseBias+localPhase*(role===6?1:-1),.03,.97),
        base=clamp(.50+.48*phase*Math.tanh((pos[i][0]*axis[0]+pos[i][1]*axis[1]+(pos[i][2]||0)*axis[2])*.65)),
        maturity=clamp(state.level[i]/4,.25,1),
        coupling=clamp((.42+.58*exposure)*(.70+.30*resistance)*maturity);
      grip[i]=clamp(base*(1-coupling)+target*coupling);
      if(bio){
        const group=bio.groups[i]??bio.cohort(i),pulse=bio.pulse(group),flex=clamp(.55*exposure+.25*(1-(o.stiff[i]||0))+.20*(1-load));
        bio.groups[i]=group;bio.flex[i]=flex;bio.tracked++;
        // Reciprocal support/contractile grip; phase is derived from local
        // activity, not a prescribed foot or limb position.
        const reciprocal=clamp(.5+.36*pulse*(role===6?1:-1)*(.4+.6*align),.05,.95);
        bio.phase[i]=reciprocal;
        const mobilityRatio=(1-.67*grip[i])/Math.max(.1,1-.67*reciprocal);
        // Rehearse different cooperative phases by throttling already-paid
        // local motion, never amplifying it. Only research changes actual grip.
        bio.shadowScale[i]=clamp((bioMask&1)?.86+.14*pulse:1,.65,1)*clamp((bioMask&8)?1/Math.max(1,mobilityRatio):1,.65,1);
        if(bio.mode==="research"&&(bioMask&8))grip[i]=clamp(.68*grip[i]+.32*reciprocal);
        bio.anchors+=grip[i]>.55?1:0;bio.releases+=grip[i]<.45?1:0;
      }
      if(p.environmentPhysics){
        let sample=environmentContact(o,pos[i],exposure,o.stiff[i]||0,grip[i],resistance,!!(select&&(mask&2)));
        if(select){
          const texture=sample.texture??.5,context=sample.support>.12?2:sample.viscosity>.28||texture>.6?1:0,offset=9+4*context;
          let chosen=candidate;
          if(mask&4){
            if(noise(i,991)<.20)chosen=Math.floor(noise(i,992)*4);
            else for(let j=0;j<4;j++)if(archive[offset+j]>archive[offset+chosen]+1)chosen=j;
            const bias=chosen===1?.22*phase:chosen===2?-.22*phase:0,
              proposed=clamp(.50+(chosen===3?.28:.64)*align+bias+localPhase*(role===6?1:-1),.03,.97),
              physicalGrip=clamp(base*(1-coupling)+proposed*coupling);
            // Keep the established grip/shape solver and its learning separate.
            // The candidate changes the measured external reaction proxy.
            sample.mobility=1/(1+sample.viscosity+3*sample.traction*(bio?.mode==="research"&&(bioMask&8)?(.65*physicalGrip+.35*grip[i]):physicalGrip));
          }
          select.context[i]=context;select.pattern[i]=chosen;
          select.terrainMin=Math.min(select.terrainMin,texture);select.terrainMax=Math.max(select.terrainMax,texture);
        }
        externalMobility[i]=sample.mobility;externalContacts[i]=sample;tractionSum+=sample.traction;supportSum+=sample.support;viscositySum+=sample.viscosity;
      }
      local[i]={i,candidate,oldMode,need,activity,load,align,resistance,grip:grip[i],oldValue:motorQ(state.value[i]??32)};
      sumGrip+=grip[i];meanResistance+=resistance;tracked++;anchored+=grip[i]>.55?1:0;released+=grip[i]<.45?1:0;
    }
    if(!tracked){for(const i of muscles)act[i]=baseActive[i];prepared.contraction=r(muscles.reduce((a,i)=>a+act[i],0)/Math.max(1,net.ids.filter(i=>k(g[i])===7).length));return work;}
    // The charged existing work remains authoritative, even when local
    // reallocation discards some of it. No free motor work or matter.
    work.active=true;prepared.locomotorGrip=grip;
    if(p.environmentPhysics){
      prepared.environmentPhysics=p.environmentPhysics;prepared.externalMobility=externalMobility;prepared.externalPreference=clamp(Math.max(0,...(state.environment?.slice(9,13)||[32]).map(motorQ)));
      work.externalContacts=externalContacts;work.environmentSummary=[tractionSum/tracked,supportSum/tracked,viscositySum/tracked];
      if(select){work.selection=select;prepared.selection=select;}
      if(bio){work.biomech=bio;prepared.biomech=bio;}
    }
    state.t[0]=anchored;state.t[1]=released;state.t[2]=working;state.t[3]=reallocated;state.t[4]=Math.min(1e7,prior[4]+1);state.t[7]=r(sumGrip/tracked);state.t[11]=r(Math.min(prepared.work,oldWork));state.t[12]=r(Math.min(prepared.work,actualWork));state.t[15]=r(meanResistance/tracked);
    return work;
  }
  function locoLearn(work,g,net,prepared,motion,locomotion,flow){
    if(!work.active)return;
    const state=work.state,t=state.t,slip=clamp((locomotion.attempted-locomotion.movement[3])/Math.max(.005,locomotion.attempted)),
      progress=prepared.spontaneous?locomotion.movement[3]:locomotion.progress,
      effort=clamp(prepared.work/.004);
    let updates=0,accepted=0,total=0;const forceAccepted=(motion.contactContrast||0)>0;
    const envReward=work.environmentSummary?[0,0,0,0]:null,envCount=envReward?[0,0,0,0]:null;
    for(const i of net.ids){
      const d=work.local[i];if(!d)continue;
      const practice=motion.practiceDeformation>0,localEvidence=motion.localMotion?(motion.localMotion[i]||0)+Math.max(0,...net.adj[i].map(j=>motion.localMotion[j]||0)):0;
      const load=clamp(Math.max(net.pressure[i]||0,net.shapes[i]?.strain||0)),stock=flow.nut[i]||0,
        actual=clamp(progress/.18,-1,1),reward=clamp(.65*actual+.16*(d.load-load)+.12*clamp((stock-.48)/.52,-1,1)-.15*slip-.10*effort-.09*load,-1,1);
      // Local outcomes are correlated credit, not proof of causal benefit.
      if(forceAccepted&&(!motion.localMotion||localEvidence>0)){
        // Do not replace established local motor strategy or anatomical
        // credit. A separate small archive learns contact response values
        // only from participating cells with measured traction evidence.
        const contact=work.externalContacts?.[i],external=motion.externalCell?.[i]||0;
        if(contact&&external>0){
          const v=clamp(.55*clamp(external/.02)+.20*contact.support+.12*stock-.20*contact.viscosity*d.grip-.12*load,-1,1);
          envReward[d.candidate]+=v;envCount[d.candidate]++;
        }
        if(d.candidate!==d.oldMode&&reward>d.oldValue+.015){state.mode[i]=d.candidate;accepted++;}
        state.value[i]=cmInt(Math.round(32+31*clamp(.83*d.oldValue+.17*reward,-1,1)),63);
        total+=reward;updates++;
      }
      work.affinity[i]=clamp(.50*(forceAccepted&&!practice?Math.max(0,reward):0)+.50*d.need);
    }
    t[5]=Math.min(1e7,t[5]+updates);t[6]=Math.min(1e7,t[6]+accepted);t[8]=r(clamp(motion.contactContrast||0));t[9]=r(clamp(locomotion.progress,-.42,.42));t[10]=r(locomotion.movement[3]);t[13]=r(updates?total/updates:0);t[14]=r(slip);t[16]=r(clamp(locomotion.reactionAlignment||0));
    if(work.biomech){
      const b=work.biomech,a=state.biomech||bioInit(),committed=!!locomotion.external?.physicalAccepted&&!(motion.practiceDeformation>0)&&locomotion.movement[3]>0,
        observed=motion.localMotion?.filter(x=>x>0).length||0,local=motion.biomechanics||{},patterns=a.slice(12,16);
      let forceSamples=0,alignment=0;for(const i of net.ids)if(b.groups[i]!==undefined&&(motion.externalCell?.[i]||0)>0){forceSamples++;alignment+=clamp((motion.externalDirectional?.[i]||0)/motion.externalCell[i],-1,1);}
      // Actual coordinated force/travel outcome, not a reward based on a
      // hypothetical activation pattern. Guarded mode observes old mechanics.
      const rehearsalReward=local.shadowProposals?clamp(local.shadowAccepted/local.shadowProposals*.25-.08,-.25,.25):0,
        reward=committed?clamp(locomotion.progress/.012,-1,1):b.mode==="guarded"?rehearsalReward:forceSamples?clamp(alignment/forceSamples*.5,-.25,.25):0;
      if(b.mode==="guarded"?local.shadowProposals>0:forceSamples>0)patterns[b.pattern]=cmInt(Math.round(128+127*clamp(.75*bioQ(patterns[b.pattern])+.25*reward,-1,1)),255);
      const residual=local.residual||[];if(b.mask&4)state.residual=residual;else state.residual=state.residual||[];
      state.biomech=[Math.min(1e7,a[0]+1),Math.min(1e7,a[1]+forceSamples),Math.min(1e7,a[2]+(committed?1:0)),Math.min(1e7,a[3]+(observed?1:0)),Math.min(1e7,a[4]+(local.carryApplications||0)),
        r(b.syncSum/Math.max(1,b.syncN)),r(b.groupCounts.filter(x=>x>0).length/4),r((local.flexibleCells||0)/Math.max(1,b.tracked)),r(clamp(motion.practiceDeformation||motion.movement||0)),r((local.residualCells||0)/Math.max(1,b.tracked)),r(Math.min(1,Math.min(b.anchors,b.releases)*2/Math.max(1,b.tracked))),r(committed?locomotion.movement[3]:0),...patterns,Math.min(1e7,(a[16]||0)+(local.shadowProposals||0)),Math.min(1e7,(a[17]||0)+(local.shadowAccepted||0)),r((local.shadowDistance||0)/Math.max(1,b.tracked))];
    }
    if(work.selection){
      const q=work.selection,a=state.selection||[0,0,0,0,0,0,0,0,0,...selectionValues()],external=locomotion.external,
        committed=!!external?.physicalAccepted&&!(motion.practiceDeformation>0)&&locomotion.movement[3]>0,
        arrived=locomotion.movement,locality=q.locality??!!(q.mask&1),
        afterAccess=habitat({h:[arrived[0],arrived[1],0,0,0,0,0,0,0,0,arrived[4]]},q.action,net.ids.length,locality).access,
        // Same-field opportunity at actual accepted position vs prior position;
        // this is potential future harvest, NEVER credited as actual intake.
        gain=committed?clamp((afterAccess-q.priorAccess)*q.captureRate,-.12,.12):0,
        useful=committed?(q.mask&8?clamp(gain/Math.max(.0001,locomotion.motorCost)*12,-1,1):clamp(progress/.012,-1,1)):0,
        sums=Array(12).fill(0),counts=Array(12).fill(0);
      let observations=0,totalReward=0;
      for(const i of net.ids){
        const reaction=motion.externalCell?.[i]||0,contact=work.externalContacts?.[i];
        if(!contact||reaction<=0||!Number.isInteger(q.pattern[i]))continue;
        const idx=4*q.context[i]+q.pattern[i],signal=clamp(reaction/.02),alignment=clamp((motion.externalDirectional?.[i]||0)/Math.max(1e-8,reaction),-1,1);
        // Practice may learn which contact exchanges force economically, but
        // only committed reaction-driven motion earns useful-displacement credit.
        const local=clamp(.55*signal*alignment+.18*contact.support-.12*contact.viscosity-.08*slip,-1,1),
          reward=committed?clamp(.75*useful+.25*local,-1,1):clamp(.5*local,-.25,.25);
        sums[idx]+=reward;counts[idx]++;observations++;totalReward+=reward;
      }
      state.selection=[Math.min(1e7,a[0]+1),Math.min(1e7,a[1]+observations),Math.min(1e7,a[2]+(observations>0?1:0)),Math.min(1e7,a[3]+(committed?1:0)),Math.min(1e7,a[4]+(gain>0?1:0)),r(q.terrainMax-q.terrainMin),preciseOpportunity(gain),r(observations?totalReward/observations:0),r(q.harvest),...Array.from({length:12},(_,i)=>counts[i]?cmInt(Math.round(128+127*clamp(.68*selectionQ(a[9+i])+.32*sums[i]/counts[i],-1,1)),255):a[9+i])];
    }
    if(work.environmentSummary){
      const e=state.environment||[0,0,0,0,0,0,0,0,0,32,32,32,32],v=locomotion.external;
      const reacted=Boolean(v?.reactionMagnitude>0),sampled=work.externalContacts.filter(Boolean).length;
      state.environment=[Math.min(1e7,e[0]+1),Math.min(1e7,e[1]+(reacted?1:0)),...work.environmentSummary.map(r),r(v?.reactionMagnitude||0),r(v?.alignment||0),Math.min(1e7,e[7]+(v?.physicalAccepted?1:0)),r(sampled?Math.min(1,(motion.externalCell||[]).filter(x=>x>0).length/sampled):0),...Array.from({length:4},(_,i)=>envCount[i]?cmInt(Math.round(32+31*clamp(.8*motorQ(e[i+9]??32)+.2*envReward[i]/envCount[i],-1,1)),63):e[i+9]??32)];
    }
  }
  function locoAffinity(work,g,net,stock,i,role,counts){
    if(!work.active||!work.need||![3,4,6,7].includes(role))return 0;
    const ns=net.adj[i],n=Math.max(1,ns.length),memo=work.near||(work.near=[]),near=memo[i]??(memo[i]=ns.reduce((v,j)=>Math.max(v,work.affinity[j]||0),work.affinity[i]||0));
    if(!near)return 0;
    const supplied=clamp((stock.nut[i]||0)/.7),muscle=counts[7]/n,support=counts[6]/n,relay=counts[4]/n,carrier=counts[3]/n,
      demand=work.need*near*supplied;
    if(role===6)return .22*demand*muscle*(1-support)*(.4+.6*net.exposure[i]);
    if(role===7)return .20*demand*Math.min(1,2*(support+relay))*Math.min(1,2*carrier)*(1-muscle);
    if(role===4)return .16*demand*muscle*(1-relay);
    return .18*work.need*near*muscle*(1-supplied)*(1-carrier);
  }
  const locomotor=Object.freeze({read:locoRead,pack:locoPack,reset:locoReset,inspect:locoInspect,plan:locoPlan,learn:locoLearn,affinity:locoAffinity});
  // Revision 13: four inheritable regulatory loci, packed into 4 bits per
  // occupied cell (no per-cell objects in persistence). A mutation flips one
  // random locus at division; physiology, not a named genotype, selects parents.
  const GENE_LABELS=["Resource capture","Waste clearance","Conservation","Exchange"];
  const GENE_MUTATION=.25;
  function geneValid(g,raw){
    const n=M.ids(g).length,bits=n*4,pad=(6-bits%6)%6;
    return raw?.v===1&&typeof raw.c==="string"&&raw.c.length===Math.ceil(bits/6)&&/^[A-Za-z0-9_-]+$/.test(raw.c)&&(!pad||(A.indexOf(raw.c.at(-1))&((1<<pad)-1))===0)&&Array.isArray(raw.t)&&raw.t.length===4&&raw.t.every(v=>Number.isInteger(v)&&v>=0&&v<=1e7);
  }
  function geneRead(g,raw){
    const ids=M.ids(g),alleles=[],ok=geneValid(g,raw);let buffer=0,bits=0,at=0;
    for(const i of ids){
      if(!ok){alleles[i]=0;continue;}
      while(bits<4){buffer=(buffer<<6)|A.indexOf(raw.c[at++]);bits+=6;}
      bits-=4;alleles[i]=(buffer>>bits)&15;buffer&=(1<<bits)-1;
    }
    return {alleles,t:ok?raw.t.slice():[0,0,0,0]};
  }
  function genePack(g,raw){
    let c="",buffer=0,bits=0;
    for(const i of M.ids(g)){buffer=(buffer<<4)|cmInt(raw.alleles[i],15);bits+=4;
      while(bits>=6){bits-=6;c+=A[(buffer>>bits)&63];buffer&=(1<<bits)-1;}}
    if(bits)c+=A[(buffer<<(6-bits))&63];
    return {v:1,c,t:raw.t.map(v=>cmInt(v))};
  }
  function geneInherit(state,child,parent,noise,turnover=false){
    let genotype=state.alleles[parent]||0;state.t[0]++;
    if(noise(child,401)<GENE_MUTATION){genotype^=1<<Math.min(3,Math.floor(noise(child,402)*4));state.t[1]++;}
    state.alleles[child]=genotype;if(turnover)state.t[2]++;
  }
  function geneExpression(a=0){
    return {capture:(a&1?1.23:1)*(a&4?.82:1),upkeep:(a&4?.80:1)*(1+(a&1?.17:0)+(a&2?.13:0)+(a&8?.10:0)),clearance:a&2?1.40:1,exchange:a&8?.032:0,mineralResponse:a&4?1.35:1,motorGain:(a&8?1.20:1)*(a&4?.82:1),motorCost:a&8?1.14:1};
  }
  // There are exactly 16 possible four-bit genotypes. Internal expressions are
  // immutable and shared; the public expression function still returns a fresh object.
  const GENE_EXPRESSIONS=Array.from({length:16},(_,a)=>Object.freeze(geneExpression(a)));
  const geneExpressionCached=(a=0)=>GENE_EXPRESSIONS[a&15];
  // Reversible expression of inherited pathways, not a change to the genome.
  // Suppress expenditure only when the existing local stock indicates low demand.
  function regulateGene(a,stock,net,i){
    if(!a)return 0;
    if(stock.nut[i]>.88&&net.exposure[i]<.55)a&=~1;
    if(stock.waste[i]<.045)a&=~2;
    // Keep exchange/conservation expression and all movement alleles intact.
    return a;
  }
  // Parent fitness is measured resource retention and waste, with local mechanical
  // fitness. No allele has a hard-coded reproductive score.
  function geneFitness(stock,net,i){return clamp(.78*(stock.nut[i]||0)-.30*(stock.waste[i]||0)-.18*(net.pressure[i]||0),-.5,1);}
  function geneAffinity(a,role,stock,net,i){
    const exposure=net.exposure[i],waste=stock.waste[i]||0,deficit=1-(stock.nut[i]||0);
    return (role===2&&(a&1)?.045*exposure:0)+(role===5&&(a&2)?.06*waste:0)+(role===6&&(a&4)?.035*net.pressure[i]:0)+(role===3&&(a&8)?.045*deficit:0);
  }
  function geneInspect(g,net,stock,raw){
    const state=geneRead(g,raw),hist=Array(16).fill(0),loci=Array(4).fill(0),sums=Array.from({length:16},()=>[0,0,0]),n=net.ids.length;
    for(const i of net.ids){const a=state.alleles[i]||0;hist[a]++;for(let k=0;k<4;k++)loci[k]+=(a>>k)&1;sums[a][0]+=stock.nut[i]||0;sums[a][1]+=stock.waste[i]||0;sums[a][2]+=geneFitness(stock,net,i);}
    return {loci:GENE_LABELS.map((label,i)=>({label,cells:loci[i],frequency:r(loci[i]/Math.max(1,n))})),genotypes:hist.flatMap((cells,id)=>cells?[{id,cells,meanNutrients:r(sums[id][0]/cells),meanWaste:r(sums[id][1]/cells),meanLocalFitness:r(sums[id][2]/cells)}]:[]),diversity:r(1-hist.reduce((v,c)=>v+(c/Math.max(1,n))**2,0)),variantCells:n-hist[0],reproductions:state.t[0],mutations:state.t[1],replacements:state.t[2],cycles:state.t[3],mutationProbability:GENE_MUTATION,bytes:Math.ceil(n*4/6)};
  }
  const genetics=Object.freeze({valid:geneValid,read:geneRead,pack:genePack,inherit:geneInherit,expression:geneExpression,fitness:geneFitness,affinity:geneAffinity,inspect:geneInspect});
  // Emergent pulsed perfusion: muscle contact groups can power adjacent
  // carrier networks. No heart identity, target location, fluid creation or prescribed anatomy.
  // Last-cycle telemetry only plus bounded learned pacing and lifetime pulse count.
  function circulationRead(raw){
    const x=Array.isArray(raw)&&raw.length===12?raw:null;
    return {candidateGroups:cmInt(x?.[0],5000),activeGroups:cmInt(x?.[1],5000),pumpCells:cmInt(x?.[2],5000),perfusedCarriers:cmInt(x?.[3],5000),
      nutrientFlux:r(finite(x?.[4],0,1000)),wasteFlux:r(finite(x?.[5],0,1000)),underfedDelivery:r(finite(x?.[6],0,1000)),repairDelivery:r(finite(x?.[7],0,1000)),
      cost:r(finite(x?.[8],0,.002)),pulseCycles:cmInt(x?.[9]),pacing:r(finite(x?.[10],0,1,.5)),reward:r(finite(x?.[11],-1,1))};
  }
  const circulationPack=c=>[c.candidateGroups,c.activeGroups,c.pumpCells,c.perfusedCarriers,c.nutrientFlux,c.wasteFlux,c.underfedDelivery,c.repairDelivery,c.cost,c.pulseCycles,c.pacing,c.reward];
  function circulationGroups(g,net){
    const seen=new Set(),groups=[];
    for(const i of net.ids)if(k(g[i])===7&&!seen.has(i)){
      const cells=[i];seen.add(i);
      for(let at=0;at<cells.length;at++)for(const j of net.adj[cells[at]])if(k(g[j])===7&&!seen.has(j)){seen.add(j);cells.push(j);}
      if(cells.length<3)continue;
      const carriers=[...new Set(cells.flatMap(j=>net.adj[j].filter(h=>k(g[h])===3)))];
      if(carriers.length>=2)groups.push({cells,carriers,seed:Math.min(...cells)});
    }
    return groups;
  }
  function perfuse(g,net,o,energy,p,options,isolation,nut,waste){
    const prior=circulationRead(options?.prior),empty={...circulationRead(null),pulseCycles:prior.pulseCycles,pacing:prior.pacing};
    const affinity=[],groups=circulationGroups(g,net),n=Math.max(1,net.ids.length),on=options&&isolation!==3&&isolation!==7&&energy>.24;
    empty.candidateGroups=groups.length;
    if(!on||!groups.length)return {stats:empty,affinity};
    const activity=p.metabolicActivity??1,budget=Math.min(.002,(energy-.24)*.015*activity);
    if(budget<.00015)return {stats:empty,affinity};
    const pressure=[],source=[],members=[],t=options.tick;
    let activated=0,activeCells=0;
    for(const group of groups){
      // Demand propagates only within the bounded carrier neighborhood.
      const reached=new Set(group.carriers);let frontier=group.carriers;
      for(let hop=0;hop<4&&frontier.length;hop++){const next=[];for(const i of frontier)for(const j of net.adj[i])if(k(g[j])===3&&!reached.has(j)){reached.add(j);next.push(j);}frontier=next;}
      const local=[...new Set([...reached].flatMap(i=>[i,...net.adj[i]]))],stock=group.cells.reduce((a,i)=>a+(nut[i]||0),0)/group.cells.length;
      const needs=local.map(i=>Math.max(0,.60-nut[i])+.5*Math.max(0,waste[i]-.12));
      const peak=Math.max(0,...needs),deficit=needs.reduce((a,x)=>a+x,0)/Math.max(1,local.length);
      // Healthy carrier neighborhoods do not spend energy on needless circulation.
      if(peak<.025)continue;
      const gradient=local.reduce((a,i)=>a+net.adj[i].reduce((v,j)=>v+Math.abs(nut[i]-nut[j]),0)/Math.max(1,net.adj[i].length),0)/Math.max(1,local.length);
      // A coherent local oscillator arises from the connected tissue group.
      // Need controls amplitude; the group's phase depends on its actual membership.
      const pulse=Math.max(0,Math.sin(t*Math.PI/3+group.seed*.61803398875));
      const sensed=group.cells.some(i=>net.adj[i].some(j=>k(g[j])===4)),anchor=group.cells.some(i=>net.adj[i].some(j=>k(g[j])===6));
      const amp=clamp(pulse*(.25+.75*stock)*clamp((.7*peak+deficit+.35*gradient)*2)*(.20+.80*prior.pacing)*(.45+.55*activity)*(sensed?1:.75)*(anchor?1:.82));
      if(amp<.015)continue;
      const id=members.length;members.push(group.cells);activated+=amp*group.cells.length;activeCells+=group.cells.length;
      for(const i of group.carriers)if(amp>(pressure[i]||0)){pressure[i]=amp;source[i]=id;}
    }
    if(!members.length)return {stats:empty,affinity};
    // Pressure attenuates down actual contiguous transport contacts, bounded to
    // four local hops. No teleportation or non-contact transfer.
    for(let hop=0;hop<4;hop++){const next=pressure.slice(),owners=source.slice();for(const i of net.ids)if(k(g[i])===3&&(pressure[i]||0)>.012)
      for(const j of net.adj[i])if(k(g[j])===3&&pressure[i]*.70>(next[j]||0)){next[j]=pressure[i]*.70;owners[j]=source[i];}
      for(const i of net.ids){pressure[i]=next[i]||0;source[i]=owners[i];}
    }
    const perfused=net.ids.filter(i=>k(g[i])===3&&(pressure[i]||0)>.012);
    // Work has a resting activation charge and a per-unit pumping charge.
    // The fixed limit is paid from actual global energy by the body runtime.
    const idle=Math.min(budget*.5,.00012+.001*activated/n),unitCost=.018/n;
    let left=Math.max(0,(budget-idle)/unitCost),nutrientFlux=0,wasteFlux=0,underfedDelivery=0,repairDelivery=0;
    const benefit=Array(members.length).fill(0);
    const beforeN=nut.slice(),beforeW=waste.slice();
    for(let pass=0;pass<2&&left>1e-8;pass++)for(const i of net.ids)for(const j of net.adj[i])if(j>i&&left>1e-8&&(k(g[i])===3||k(g[j])===3)){
      const a=pressure[i]||0,b=pressure[j]||0,head=Math.max(a,b);
      if(head<.012)continue;
      const drive=clamp(.23*head+.17*Math.abs(a-b),0,.31),id=a>=b?source[i]:source[j];
      // Selective carrier exchange uses the pressure gradient to increase local
      // conductance, but nutrient and waste still move only down their own
      // concentration gradient. This is a perfusion analogue, not a fluid solver.
      const hi=nut[i]>=nut[j]?i:j,lo=hi===i?j:i,amount=Math.min(left,(nut[hi]-nut[lo])*drive);
      nut[hi]-=amount;nut[lo]+=amount;left-=amount;nutrientFlux+=amount;
      const useful=amount*clamp((.60-beforeN[lo])/.60);underfedDelivery+=useful;
      if(id!==undefined)benefit[id]+=useful;
      const wh=waste[i]>=waste[j]?i:j,wl=wh===i?j:i,moved=Math.min(left,(waste[wh]-waste[wl])*drive*.75);
      waste[wh]-=moved;waste[wl]+=moved;left-=moved;wasteFlux+=moved;
      if(k(g[wl])===5&&k(g[wh])!==5){repairDelivery+=moved;if(id!==undefined)benefit[id]+=.5*moved;}
    }
    // Net stock change (not repeated traversals of the same resource) is the
    // realized benefit. Repair delivery is waste brought to repair tissue, not
    // a claim that it was cleared until the normal clearance step runs.
    underfedDelivery=net.ids.reduce((a,i)=>a+Math.max(0,nut[i]-beforeN[i])*clamp((.60-beforeN[i])/.60),0);
    repairDelivery=net.ids.reduce((a,i)=>a+(k(g[i])===5?Math.max(0,waste[i]-beforeW[i]):0),0);
    const cost=Math.min(budget,idle+unitCost*(nutrientFlux+wasteFlux));
    // Credit only observed delivery into initially depleted tissue or delivery
    // to repair cells; charge work. The learned pacing controller can downregulate.
    const reward=clamp(8*(underfedDelivery+.5*repairDelivery)/n-32*cost,-1,1),pacing=clamp(.9*prior.pacing+.1*clamp(.5+reward*8));
    for(let id=0;id<members.length;id++)for(const i of members[id])affinity[i]=clamp(benefit[id]/Math.max(1,members[id].length)*4);
    for(const i of perfused)affinity[i]=Math.max(affinity[i]||0,.3*pressure[i]);
    const stats={candidateGroups:groups.length,activeGroups:members.length,pumpCells:activeCells,perfusedCarriers:perfused.length,nutrientFlux:r(nutrientFlux),wasteFlux:r(wasteFlux),underfedDelivery:r(underfedDelivery),repairDelivery:r(repairDelivery),cost:r(cost),pulseCycles:Math.min(1e7,prior.pulseCycles+1),pacing:r(pacing),reward:r(reward)};
    return {stats,affinity};
  }
  const circulation=Object.freeze({read:circulationRead,pack:circulationPack,groups:circulationGroups,perfuse});
  // Endocrine overlay: 1 base64 character per occupied cell stores a locally
  // acquired secretory channel (0 = none, 1 conserve, 2 repair, 3 develop)
  // and competence (0..15). No gland coordinates, preset organ or age gate.
  const ENDO_LABELS=["Conservation","Repair","Development"], ENDO_COST=.0015;
  function endocrineRead(g,raw){
    const ids=M.ids(g),m=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===ids.length&&/^[A-Za-z0-9_-]+$/.test(raw.c);
    ids.forEach((i,j)=>{const x=ok?A.indexOf(raw.c[j]):0;m[i]=x>=16&&x%16?x:0;});
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===16?raw.t:[];
    const t=[...Array.from({length:6},(_,i)=>cmInt(a[i],5000)),...Array.from({length:3},(_,i)=>r(finite(a[6+i],0,1))),
      cmInt(a[9],5000),r(finite(a[10],0,ENDO_COST)),r(finite(a[11],0,.008)),r(finite(a[12],0,1000)),cmInt(a[13]),cmInt(a[14]),cmInt(a[15],5000)];
    return {m,t};
  }
  function endocrinePack(g,s){return {v:1,c:M.ids(g).map(i=>A[cmInt(s.m[i],63)]).join(""),t:s.t.slice()};}
  function endocrineInspect(g,raw){
    const {m,t}=endocrineRead(g,raw),specialists=[0,0,0];
    for(const i of M.ids(g))if((m[i]||0)%16>=4)specialists[(m[i]>>4)-1]++;
    return {labels:ENDO_LABELS.slice(),specialists,groups:t.slice(0,3),activeGroups:t.slice(3,6),meanSignals:t.slice(6,9),respondingCells:t[9],cost:t[10],energySaved:t[11],additionalClearance:t[12],signalingCycles:t[13],receptorResponses:t[14],developmentResponses:t[15]};
  }
  function endocrinePlan(g,net,o,p,capacity,material,raw,isolation){
    const fresh=endocrineRead(g,raw),ids=net.ids,n=Math.max(1,ids.length),demand=[],responses=[],sources=[],activity=p.metabolicActivity??1;
    const budget=Math.max(0,Math.min(ENDO_COST,(p.energy-.22)*.012*activity));
    const canDevelop=n<capacity&&material>=1&&p.energy>.60&&p.energy+p.reserve>.74&&activity>=.75;
    const energyStress=clamp((.62-p.energy-p.reserve*.5)/.55);
    const eligible=i=>[2,4,5].includes(k(g[i]))&&k(g[i])!==isolation;
    for(const i of ids){
      const stock=o.nut[i]||0,waste=o.waste[i]||0,ns=net.adj[i],peer=ns.reduce((s,j)=>s+(o.nut[j]||0),0)/Math.max(1,ns.length);
      // Demand comes from observed stock/waste and available developmental
      // resources; local strain/under-delivery makes well-fed frontier tissue
      // a candidate for growth signaling. Nothing creates matter or new energy.
      demand[i]=[clamp(Math.max(0,(.68-stock)/.68)*.86+.30*energyStress),clamp(Math.max(0,(waste-.08)/.48)),
        canDevelop?clamp(Math.max(0,(stock-.62)/.38)*Math.max(0,1-net.pressure[i])*clamp((.78-peer)*2+.35*net.exposure[i])):0];
    }
    // A persistent, reversible specialization accumulates from unmet needs of
    // a cell and its contacts. Well-supplied neighboring cells can specialize
    // even when the requested service is needed elsewhere.
    for(const i of ids){
      const prev=fresh.m[i]||0,old=prev>>4,level=prev%16,ns=net.adj[i];
      if(!eligible(i)||n<4){fresh.m[i]=0;continue;}
      const stock=o.nut[i]||0,local=demand[i].map((x,c)=>Math.max(x,ns.reduce((sum,j)=>sum+demand[j][c],0)/Math.max(1,ns.length),.65*Math.max(0,...ns.map(j=>demand[j][c]))));
      const ranked=local.map((v,c)=>v+(old===c+1?.035:0)),ch=ranked.indexOf(Math.max(...ranked))+1,need=local[ch-1];
      if(stock>.32&&need>.13&&budget>.00005){
        fresh.m[i]=old===ch?ch*16+Math.min(15,level+1):level>1?old*16+level-1:ch*16+1;
      }else fresh.m[i]=level>1?old*16+level-1:0;
      sources[i]=local;
    }
    // At least two contacting competent cells must sustain the same secretion
    // before they form a gland-like candidate. Only current local demand
    // determines activity; competence alone never triggers a pulse.
    const seen=new Set(),groups=[0,0,0],active=[0,0,0],amplitudes=[],emitters=[];
    let emission=0;
    for(const i of ids){
      const val=fresh.m[i]||0,ch=(val>>4)-1;
      if(val%16<4||seen.has(i)||!eligible(i))continue;
      const cluster=[i];seen.add(i);
      for(let a=0;a<cluster.length;a++)for(const j of net.adj[cluster[a]])if(!seen.has(j)&&eligible(j)&&((fresh.m[j]||0)>>4)===ch+1&&(fresh.m[j]||0)%16>=4){seen.add(j);cluster.push(j);}
      if(cluster.length<2)continue;
      groups[ch]++;
      const emitting=cluster.filter(j=>(sources[j]?.[ch]||0)>.13&&(o.nut[j]||0)>.32);
      if(emitting.length<2||budget<.00005)continue;
      active[ch]++;
      for(const j of emitting){
        const amp=clamp((sources[j][ch]-.13)*1.6)*(.45+.55*((fresh.m[j]%16)/15))*activity;
        amplitudes[j]=amp;emitters.push([j,ch]);emission+=amp;
      }
    }
    const unscaled=emission>0?.00005+.003*emission/n:0;
    const scale=unscaled>0?Math.min(1,budget/unscaled):0,fields=Array.from({length:3},()=>[]);
    for(const [i,ch] of emitters)fields[ch][i]=amplitudes[i]*scale;
    // Initial direct release into contacts; subsequent hops relay only through
    // existing transport cells. Fields attenuate and decay each cycle.
    for(let ch=0;ch<3;ch++){
      let f=fields[ch],relay=[];
      for(const [i,c] of emitters)if(c===ch)for(const j of net.adj[i]){
        f[j]=Math.max(f[j]||0,amplitudes[i]*scale*.80);
        if(k(g[j])===3&&isolation!==3)relay[j]=Math.max(relay[j]||0,amplitudes[i]*scale*.80);
      }
      for(let hop=0;hop<3;hop++){
        const next=[];
        for(const i of ids)if((relay[i]||0)>.025)for(const j of net.adj[i]){
          const amp=relay[i]*.68;f[j]=Math.max(f[j]||0,amp);
          if(k(g[j])===3&&isolation!==3)next[j]=Math.max(next[j]||0,amp);
        }relay=next;
      }
    }
    let responding=0,developing=0;const means=[0,0,0];
    for(const i of ids){
      const d=demand[i],conserve=clamp((fields[0][i]||0)*clamp(d[0]*2.4)),
        repair=clamp((fields[1][i]||0)*clamp(d[1]*2.5)*([2,5].includes(k(g[i]))&&k(g[i])!==isolation?1:0)),
        grow=canDevelop?clamp((fields[2][i]||0)*clamp((o.nut[i]-.50)*3)*Math.max(0,1-net.pressure[i])*(1-conserve)*(1-repair)):0;
      responses[i]=[conserve,repair,grow].map(x=>x>=.025?x:0);
      if(responses[i].some(x=>x>0))responding++;
      if(responses[i][2]>0)developing++;
      responses[i].forEach((x,c)=>means[c]+=x/n);
    }
    // Release is inhibited if the available receptor field would not affect
    // any tissue (e.g. local deficiency disappeared, or a carrier was lost).
    // This is a bounded receptor-availability feedback, not free signaling.
    for(let ch=0;ch<3;ch++)if(means[ch]===0)active[ch]=0;
    const usefulEmission=emitters.reduce((sum,[i,ch])=>sum+(active[ch]?amplitudes[i]:0),0);
    const cost=r(usefulEmission>0?Math.min(budget,.00005+.003*usefulEmission/n):0);
    fresh.t=[...groups,...active,...means.map(r),responding,cost,0,0,Math.min(1e7,fresh.t[13]+(responding>0?1:0)),Math.min(1e7,fresh.t[14]+responding),developing];
    return {state:fresh,responses,cost};
  }
  // Cell maintenance saving is a discount on the already-charged cellular
  // energy cost, not intake. Waste work charges actual local nutrient stock.
  const endocrine=Object.freeze({read:endocrineRead,pack:endocrinePack,inspect:endocrineInspect,plan:endocrinePlan});
  // Reversible liver-like tissue: acquired local competence + actual sequestered
  // stock, encoded in two characters per occupied cell. Reserve quanta match
  // the existing mobile nutrient stock encoding (1/63); no new resource source.
  const HEP_UNIT=1/63,HEP_CAP=31,HEP_COST=.0018;
  function hepaticRead(g,raw){
    const ids=M.ids(g),level=[],units=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===ids.length*2&&/^[A-Za-z0-9_-]+$/.test(raw.c);
    ids.forEach((i,j)=>{level[i]=ok?Math.min(15,A.indexOf(raw.c[j*2])):0;units[i]=ok?Math.min(HEP_CAP,A.indexOf(raw.c[j*2+1])):0;});
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===13?raw.t:[];
    return {level,units,t:[cmInt(a[0],5000),cmInt(a[1],5000),...Array.from({length:4},(_,i)=>r(finite(a[2+i],0,1000))),r(finite(a[6],0,HEP_COST)),cmInt(a[7]),cmInt(a[8]),cmInt(a[9]),r(finite(a[10],0,1e7)),cmInt(a[11]),cmInt(a[12],5000)]};
  }
  function hepaticPack(g,h){return {v:1,c:M.ids(g).map(i=>A[cmInt(h.level[i],15)]+A[cmInt(h.units[i],HEP_CAP)]).join(""),t:h.t.slice()};}
  function hepaticInspect(g,raw){
    const h=hepaticRead(g,raw),t=h.t,ids=M.ids(g);
    return {competentCells:ids.filter(i=>[2,5].includes(k(g[i]))&&h.level[i]>=4).length,storageCells:ids.filter(i=>h.units[i]>0).length,
      reserveStock:r(ids.reduce((s,i)=>s+h.units[i]*HEP_UNIT,0)),candidateGroups:t[0],activeGroups:t[1],
      stored:t[2],released:t[3],wasteProcessed:t[4],processingStockUsed:t[5],cost:t[6],activeCycles:t[7],lifetimeStored:r(t[8]*HEP_UNIT),lifetimeReleased:r(t[9]*HEP_UNIT),lifetimeWasteProcessed:t[10],reserveLost:r(t[11]*HEP_UNIT),recipientCells:t[12]};
  }
  function hepaticProcess(g,net,nut,waste,p,isolation,raw,hormones){
    const h=hepaticRead(g,raw),ids=net.ids,n=Math.max(1,ids.length),activity=p.metabolicActivity??1;
    const eligible=i=>[2,5].includes(k(g[i]))&&k(g[i])!==isolation;
    const adjacentCarrier=i=>net.adj[i].some(j=>k(g[j])===3);
    const prior=h.t.slice(),affinity=[],groups=[],seen=new Set();
    const budget=Math.max(0,Math.min(HEP_COST,(p.energy-.12)*.012*(.45+.55*activity)));
    // Coherent local excess stock, repeated shortage buffering or accumulated
    // waste selects viable metabolic/repair cells to acquire competence.
    for(const i of ids){
      if(![2,5].includes(k(g[i]))){h.level[i]=0;continue;}
      if(!eligible(i))continue;
      const ns=net.adj[i],avg=ns.reduce((s,j)=>s+nut[j],0)/Math.max(1,ns.length),nearWaste=Math.max(waste[i],.75*ns.reduce((s,j)=>s+waste[j],0)/Math.max(1,ns.length));
      const supply=nut[i],surplus=supply>.80&&avg>.72&&p.energy>.58,need=nearWaste>.16||h.units[i]>0||surplus;
      // Both roles can become liver-like; continuation depends on actual stock
      // and local demand, not age. Secretory responses can strengthen repair
      // demand but cannot create stock or bypass a physical connection.
      const regulated=(hormones?.responses[i]?.[1]||0)>.10&&nearWaste>.10;
      h.level[i]=n>=4&&supply>.28&&budget>.00005&&(need||regulated)&&(adjacentCarrier(i)||ns.some(j=>eligible(j)))
        ?Math.min(15,h.level[i]+1):Math.max(0,h.level[i]-1);
    }
    for(const i of ids){
      if(!eligible(i)||h.level[i]<4||seen.has(i))continue;
      const cells=[i];seen.add(i);
      for(let z=0;z<cells.length;z++)for(const j of net.adj[cells[z]])if(!seen.has(j)&&eligible(j)&&h.level[j]>=4){seen.add(j);cells.push(j);}
      if(cells.length<2)continue;
      const carriers=[...new Set(cells.flatMap(i=>net.adj[i].filter(j=>k(g[j])===3)))];
      if(carriers.length)groups.push({cells,carriers});
    }
    const recipients=new Set(),members=new Set(groups.flatMap(x=>x.cells));
    let stored=0,released=0,processed=0,used=0,work=0,active=0;
    const idle=.00005,unitPrice=.028/n;
    // Every storage, release and waste-processing operation spends the same
    // conserved bounded work allowance. Charge startup only if work occurs.
    const available=()=>Math.max(0,(budget-idle-work)/unitPrice);
    const remainingUnits=()=>Math.floor((available()+1e-10)/HEP_UNIT);
    for(const group of groups){
      if(isolation===3||budget<=idle)continue;
      const before=stored+released+processed,reach=new Set(group.carriers);let frontier=group.carriers;
      // Endpoints must be connected to this functional tissue through actual
      // carriers (at most two additional carrier hops).
      for(let hop=0;hop<2&&frontier.length;hop++){
        const next=[];for(const i of frontier)for(const j of net.adj[i])if(k(g[j])===3&&!reach.has(j)){reach.add(j);next.push(j);}frontier=next;
      }
      const local=[...new Set([...group.cells,...reach,...[...reach].flatMap(i=>net.adj[i])])];
      const depleted=local.filter(i=>nut[i]<.58).sort((a,b)=>nut[a]-nut[b]||a-b);
      // Negative feedback from depleted tissue inhibits storage in that group.
      // Stored stock is returned only to reachable depleted cells.
      if(depleted.length){
        let dest=0;
        for(const i of group.cells){
          let amount=Math.min(h.units[i],5,remainingUnits());
          while(amount>0&&dest<depleted.length){
            const j=depleted[dest],limit=Math.floor((.65-nut[j]+1e-10)/HEP_UNIT);
            if(limit<=0){dest++;continue;}
            const q=Math.min(amount,limit);h.units[i]-=q;nut[j]+=q*HEP_UNIT;amount-=q;released+=q*HEP_UNIT;work+=q*HEP_UNIT*unitPrice;recipients.add(j);affinity[i]=1;
          }
        }
      }else if(p.energy>.60){
        for(const i of group.cells)if(nut[i]>.85&&waste[i]<.24){
          const q=Math.min(2,HEP_CAP-h.units[i],Math.floor((nut[i]-.83)/HEP_UNIT),remainingUnits());
          if(q<=0)continue;
          nut[i]-=q*HEP_UNIT;h.units[i]+=q;stored+=q*HEP_UNIT;work+=q*HEP_UNIT*unitPrice;affinity[i]=Math.max(affinity[i]||0,.35);
        }
      }
      // Waste is processed at the competent cell or directly touching cells.
      // Consumed nutrient stock creates ordinary byproduct waste on the worker;
      // report the net removal after that byproduct. No free detox or intake.
      for(const i of group.cells){
        const ns=[i,...net.adj[i]].filter(j=>waste[j]>.14).sort((a,b)=>waste[b]-waste[a]||a-b),target=ns[0];
        if(target===undefined||nut[i]<.40)continue;
        const repair=hormones?.responses[i]?.[1]||0,limit=(.025+.025*repair)*(.45+.55*activity);
        const amount=Math.min(limit,Math.max(0,waste[target]-.10),Math.max(0,nut[i]-.36)*3,available());
        if(amount<=1e-7)continue;
        const fuel=amount/3;
        nut[i]-=fuel;waste[target]-=amount;
        const byproduct=Math.min(1-waste[i],fuel*.42);waste[i]+=byproduct;
        processed+=amount-byproduct;used+=fuel;work+=amount*unitPrice;affinity[i]=Math.max(affinity[i]||0,clamp(amount/.04));
      }
      if(stored+released+processed>before+1e-9)active++;
    }
    // A cell whose old secretory/processing role is lost still owns its stock;
    // it can return it to its own depleted pool (never disappear or teleport).
    for(const i of ids)if(!members.has(i)&&h.units[i]>0&&k(g[i])!==isolation&&nut[i]<.65){
      const q=Math.min(5,h.units[i],Math.floor((.65-nut[i])/HEP_UNIT),remainingUnits());
      if(q>0){nut[i]+=q*HEP_UNIT;h.units[i]-=q;released+=q*HEP_UNIT;work+=q*HEP_UNIT*unitPrice;recipients.add(i);}
    }
    const cost=r(work>0?Math.min(budget,idle+work):0);
    h.t=[groups.length,active,r(stored),r(released),r(processed),r(used),cost,Math.min(1e7,prior[7]+(work>0?1:0)),Math.min(1e7,prior[8]+Math.round(stored/HEP_UNIT)),Math.min(1e7,prior[9]+Math.round(released/HEP_UNIT)),r(Math.min(1e7,prior[10]+processed)),prior[11],recipients.size];
    return {state:h,affinity,cost,clearance:processed};
  }
  // Renewal/loss cannot silently replicate or reset a stock reserve. When the
  // actual cell disappears, explicitly record any remaining sequestered stock
  // as a loss. Acquired competence is not a heritable new organ or target shape.
  function hepaticRetire(h,i){if(!h)return;h.t[11]=Math.min(1e7,h.t[11]+(h.units[i]||0));h.units[i]=0;h.level[i]=0;}
  const hepatic=Object.freeze({read:hepaticRead,pack:hepaticPack,inspect:hepaticInspect,process:hepaticProcess,retire:hepaticRetire,UNIT:HEP_UNIT,CAP:HEP_CAP});
  // Reversible neural coordinator competence and learned local gain. Two
  // characters per cell, no all-to-all connection matrix or designated brain.
  const CNS_COST=.0012;
  // Event-driven excitable tissue. Two characters per sensory cell (potential,
  // threshold, insulation, refractory countdown); no per-edge matrices or timers.
  // Pulses share the already-paid CNS envelope. A bounded six-slot queue delivers
  // along real contacts only; one firing per cell per developmental cycle.
  const BIO_SLOTS=6,BIO_SPIKES=64,BIO_EDGES=256,BIO_DEFAULT=16;
  function bioRead(g,raw){
    const ids=M.ids(g).filter(i=>k(g[i])===4),ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===ids.length*2&&/^[A-Za-z0-9_-]*$/.test(raw.c),voltage=[],conf=[];
    for(let h=0;h<ids.length;h++){voltage[ids[h]]=ok?A.indexOf(raw.c[2*h]):0;conf[ids[h]]=ok?A.indexOf(raw.c[2*h+1]):BIO_DEFAULT;}
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===13?raw.t:[];
    return {voltage,conf,t:[cmInt(a[0],BIO_SPIKES),cmInt(a[1],BIO_EDGES),cmInt(a[2],BIO_EDGES),cmInt(a[3],BIO_EDGES),cmInt(a[4],5000),r(finite(a[5],0,BIO_SLOTS)),cmInt(a[6],BIO_EDGES),cmInt(a[7]),cmInt(a[8]),cmInt(a[9]),r(finite(a[10],-1,1)),cmInt(a[11],5000),Math.round(finite(a[12],0,CNS_COST)*1e6)/1e6]};
  }
  function bioPack(g,s){return {v:1,c:M.ids(g).filter(i=>k(g[i])===4).map(i=>A[cmInt(s.voltage[i],63)]+A[Number.isFinite(s.conf[i])?cmInt(s.conf[i],63):BIO_DEFAULT]).join(""),t:s.t.slice()};}
  function bioReset(s,i){if(s){s.voltage[i]=0;s.conf[i]=BIO_DEFAULT;}}
  function bioInspect(g,raw,decoded){
    const s=decoded||bioRead(g,raw),ids=M.ids(g).filter(i=>k(g[i])===4),t=s.t;
    return {excitableCells:t[11],spikes:t[0],relayDeliveries:t[1],endpointDeliveries:t[2],motorDeliveries:t[3],refractoryCells:t[4],meanDelaySlots:t[5],edgeChecks:t[6],lifetimeSpikes:t[7],adaptations:t[8],activeCycles:t[9],reward:t[10],budgetShare:t[12],adaptedThresholds:ids.filter(i=>(s.conf[i]>>4)!==1).length,insulatedCells:ids.filter(i=>((s.conf[i]>>2)&3)>0).length,meanInsulation:r(ids.reduce((n,i)=>n+((s.conf[i]>>2)&3),0)/Math.max(1,ids.length)),maxSpikes:BIO_SPIKES,maxEdgeChecks:BIO_EDGES};
  }
  function bioPlan(g,net,o,local,brain,p,isolation,raw){
    const state=brain.state.bio||bioRead(g,raw),prior=state.t.slice(),queue=Array.from({length:BIO_SLOTS},()=>[]),fired=new Set(),sent=[],credit=[],arrivals=[],active=[],inhibited=new Set();
    let spikes=0,checks=0,relays=0,endpoints=0,motors=0,delayTotal=0;
    const viable=i=>k(g[i])===4&&brain.state.level[i]>=4&&!!brain.directives[i]&&o.nut[i]>.25&&o.waste[i]<.65&&isolation!==4;
    function threshold(i){return 17+5*(state.conf[i]>>4);}
    const cap=Math.min(BIO_SPIKES,Math.floor(brain.cost/CNS_COST*BIO_SPIKES));
    const edgeCap=Math.min(BIO_EDGES,cap*4);
    // Keep the existing graded CNS available under scarcity or sparse activity.
    // Only local physiological inputs can initiate spikes (no global broadcast).
    const seeds=[];
    for(const i of net.ids){
      if(k(g[i])!==4)continue;
      let conf=state.conf[i]??BIO_DEFAULT,cd=conf&3;
      if(cd){inhibited.add(i);conf=(conf&60)|(cd-1);}
      state.conf[i]=conf;state.voltage[i]=Math.floor((state.voltage[i]||0)*.55);
      if(!viable(i)||!cap)continue;
      active.push(i);
      if(inhibited.has(i))continue;
      let value=brain.localMax[i],channel=brain.localChannel[i];
      for(const j of net.adj[i])if(k(g[j])!==4&&k(g[j])!==isolation){
        const v=brain.localMax[j]*.88;
        if(v>value){value=v;channel=brain.localChannel[j];}
      }
      if(value>.10){state.voltage[i]=Math.min(63,state.voltage[i]+Math.round(value*52));if(state.voltage[i]>=threshold(i))seeds.push({i,channel,value});}
    }
    // Highest measured need first; ties use stable cell identities.
    seeds.sort((a,b)=>b.value-a.value||a.i-b.i);
    function fire(i,channel,slot,source=-1){
      if(spikes>=cap||fired.has(i)||inhibited.has(i)||!viable(i)||state.voltage[i]<threshold(i))return;
      if((brain.directives[i]?.[channel]||0)<.035)return;
      fired.add(i);spikes++;state.voltage[i]=0;
      const conf=state.conf[i],insulation=(conf>>2)&3;
      // Longer recovery under low stock, high waste, or high excitability.
      const recovery=o.nut[i]<.50||o.waste[i]>.24?2:(conf>>4)===0?2:1;
      state.conf[i]=(conf&60)|recovery;
      // Digital myelination schedules actual earlier relay deliveries, not a
      // display animation. Distance is always one real cell contact per event.
      const delay=Math.max(1,3-insulation);
      for(const j of net.adj[i]){
        if(checks>=edgeCap)break;checks++;
        if(j===source||!brain.directives[j]||k(g[j])===isolation||(k(g[j])===4&&(!viable(j)||fired.has(j)||inhibited.has(j))))continue;
        if(slot+delay>=BIO_SLOTS)continue;
        queue[slot+delay].push({from:i,to:j,channel,delay});
      }
    }
    for(const x of seeds)fire(x.i,x.channel,0);
    for(let slot=1;slot<BIO_SLOTS;slot++)for(const e of queue[slot]){
      const {from,to,channel,delay}=e;
      if(k(g[to])===4){
        if(fired.has(to)||inhibited.has(to)||!viable(to))continue;
        relays++;delayTotal+=delay;sent[from]=(sent[from]||0)+1;
        state.voltage[to]=Math.min(63,state.voltage[to]+18+((state.conf[from]>>2)&3)*3);
        fire(to,channel,slot,from);
      }else{
        // Endpoints are real tissue with a matching measured need. Retain
        // graded signaling; a pulse can only reinforce an existing directive.
        const v=brain.directives[to],need=local[to][channel];
        if(!v||v[channel]<.035||need<.06)continue;
        const key=to*3+channel;
        if(arrivals[key])continue;arrivals[key]=true;endpoints++;delayTotal+=delay;
        if(channel===2&&k(g[to])===7)motors++;
        const gain=.06+.03*((state.conf[from]>>2)&3);
        v[channel]=clamp(v[channel]*(1+gain));
        (credit[from]??=[]).push([to,channel,channel===0?clamp((.70-o.nut[to])/.70):channel===1?clamp((o.waste[to]-.055)/.40):0]);sent[from]=(sent[from]||0)+1;
      }
    }
    state.t=[spikes,relays,endpoints,motors,inhibited.size,r(delayTotal/Math.max(1,relays+endpoints)),checks,Math.min(1e7,prior[7]+spikes),prior[8],Math.min(1e7,prior[9]+(spikes?1:0)),0,active.length,spikes?Math.round(brain.cost*Math.min(.25,checks/Math.max(1,edgeCap)*.25)*1e6)/1e6:0];
    return {state,fired,credit,sent};
  }
  function bioLearn(g,brain,after,locomotion){
    const work=brain.bio;if(!work)return;
    const {state,fired,credit,sent}=work;let total=0,adapted=0;
    for(const i of fired){
      const conf=state.conf[i],threshold=conf>>4,insulation=(conf>>2)&3,recovery=conf&3;
      const endpoints=credit[i]||[];let reward=0;
      for(const [j,ch,before] of endpoints){
        reward+=ch===0?clamp(4*(before-clamp((.70-after.nut[j])/.70)),-1,1):ch===1?clamp(4*(before-clamp((after.waste[j]-.055)/.40)),-1,1):clamp((locomotion?.progress||0)*5,-1,1);
      }
      // Relays without a terminal delivery receive only the observed domain
      // outcome, discounted; unsuccessful activity does not gain insulation.
      reward=endpoints.length?reward/endpoints.length:sent[i]?brain.state.t[12]*.45:0;
      reward=clamp(reward-.025,-1,1);total+=reward;
      let th=threshold,ins=insulation;
      if(reward>.06){th=Math.max(0,th-1);if(sent[i])ins=Math.min(3,ins+1);}
      else if(reward<-.03){th=Math.min(3,th+1);ins=Math.max(0,ins-1);}
      if(th!==threshold||ins!==insulation)adapted++;
      state.conf[i]=(th<<4)|(ins<<2)|recovery;
    }
    state.t[8]=Math.min(1e7,state.t[8]+adapted);state.t[10]=r(total/Math.max(1,fired.size));
  }
  function cnsRead(g,raw){
    const ids=M.ids(g),level=[],gain=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===ids.length*2&&/^[A-Za-z0-9_-]+$/.test(raw.c);
    ids.forEach((i,j)=>{level[i]=ok?Math.min(15,A.indexOf(raw.c[j*2])):0;gain[i]=ok?A.indexOf(raw.c[j*2+1]):32;});
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===18?raw.t:[];
    return {level,gain,...(raw?.bio?{bio:bioRead(g,raw.bio)}:{}),t:[...Array.from({length:4},(_,i)=>cmInt(a[i],5000)),...Array.from({length:3},(_,i)=>r(finite(a[4+i],0,1))),r(finite(a[7],0,CNS_COST)),cmInt(a[8],5000),cmInt(a[9],5000),cmInt(a[10],3),cmInt(a[11]),r(finite(a[12],-1,1)),cmInt(a[13]),cmInt(a[14],5000),cmInt(a[15]),cmInt(a[16]),cmInt(a[17],1)]};
  }
  function cnsPack(g,s){return {v:1,c:M.ids(g).map(i=>A[cmInt(s.level[i],15)]+A[Number.isFinite(s.gain[i])?cmInt(s.gain[i],63):32]).join(""),t:s.t.slice(),...(s.bio?{bio:bioPack(g,s.bio)}:{})};}
  function cnsInspect(g,raw){
    const s=cnsRead(g,raw),t=s.t,ids=M.ids(g),competentCells=ids.filter(i=>k(g[i])===4&&s.level[i]>=4).length;
    return {competentCells,learnedCells:ids.filter(i=>k(g[i])===4&&s.gain[i]!==32).length,candidateCenters:t[0],activeCenters:t[1],largestCenter:t[2],reachedCells:t[3],coverage:r(clamp(t[3]/Math.max(1,ids.length))),needs:t.slice(4,7),cost:t[7],changedCellActions:t[8],motorRecipients:t[9],cognitiveGoal:t[10],cognitiveGoalCycles:t[11],reward:t[12],activeCycles:t[13],coordinatedCells:t[14],lifetimeChangedActions:t[15],externalGoalCycles:t[16],externalGoalRouted:!!t[17],...(raw?.bio?{bioelectric:bioInspect(g,raw.bio,s.bio)}:{})};
  }
  function cnsPlan(g,net,o,p,action,raw,isolation,bioelectric=true){
    const state=cnsRead(g,raw),prior=state.t.slice(),ids=net.ids,n=Math.max(1,ids.length),directives=[],domains=[],local=[],affinity=[],owner=[],seen=new Set(),localMax=[],localChannel=[];
    const activity=p.metabolicActivity??1,budget=Math.max(0,Math.min(CNS_COST,(p.energy-.20)*.009*(.45+.55*activity))),cog=p.cognitive||{},workload=clamp((cog.work||0)+.5*(cog.gap||0)+.4*(cog.integration||0));
    const practicing=!!p.motorPractice?.spontaneous,moving=action!==4||practicing,goal=Number.isInteger(p.neuralGoal)&&p.neuralGoal>=1&&p.neuralGoal<=3?p.neuralGoal:0,eligible=i=>k(g[i])===4&&isolation!==4;
    for(const i of ids){local[i]=[Math.max(clamp((.70-o.nut[i])/.70),p.receptorAlerts?.[i]?.[0]||0),Math.max(clamp((o.waste[i]-.055)/.40),p.immuneAlerts?.[i]||0,p.receptorAlerts?.[i]?.[1]||0),!moving?0:Math.max(clamp((net.pressure[i]||0)*.55+(k(g[i])===7?.28:0)),p.receptorAlerts?.[i]?.[2]||0,p.motorPractice?.motors[i]||0,p.motorPractice?.neural[i]||0)];localMax[i]=Math.max(...local[i]);localChannel[i]=local[i].indexOf(localMax[i]);}
    for(const i of ids){
      if(k(g[i])!==4){state.level[i]=0;state.gain[i]=32;continue;}
      if(!eligible(i))continue;
      const ns=net.adj[i];let d=Math.max(localMax[i],workload*.42),hasPeer=false;for(const j of ns){d=Math.max(d,localMax[j]*.75);if(eligible(j))hasPeer=true;}
      state.level[i]=n>=4&&budget>.00005&&o.nut[i]>.25&&d>.10&&hasPeer?Math.min(15,state.level[i]+1):Math.max(0,state.level[i]-1);
    }
    let candidates=0,largest=0;
    for(const i of ids){
      if(!eligible(i)||state.level[i]<4||seen.has(i))continue;
      const cells=[i];seen.add(i);
      for(let z=0;z<cells.length;z++)for(const j of net.adj[cells[z]])if(eligible(j)&&state.level[j]>=4&&!seen.has(j)){seen.add(j);cells.push(j);}
      const contacts=[...new Set(cells.flatMap(j=>net.adj[j]))];
      const roles=new Set(contacts.filter(j=>k(g[j])!==4).map(j=>k(g[j])));
      // Multiple sensory cells must contact at least two distinct tissue
      // functions; location is never chosen by code.
      if(cells.length<2||roles.size<2)continue;
      candidates++;largest=Math.max(largest,cells.length);
      if(budget<=.00005)continue;
      const reach=new Set(cells),relays=new Set(cells);let frontier=cells;
      // Afferent and efferent signals use real contact edges. Only sensory
      // relays can extend a route; other cells are endpoints.
      for(let hop=0;hop<3&&frontier.length;hop++){
        const next=[];for(const j of frontier)for(const h of net.adj[j]){
          reach.add(h);if(eligible(h)&&!relays.has(h)){relays.add(h);next.push(h);}
        }frontier=next;
      }
      const targets=[...reach],needs=[0,0,0];let meanStress=0;
      for(const j of targets){for(let channel=0;channel<3;channel++)needs[channel]=Math.max(needs[channel],local[j][channel]);meanStress+=.62*local[j][0]+.38*local[j][1];}
      const trust=cells.reduce((v,j)=>v+(state.gain[j]||0)/63,0)/cells.length;
      const strength=(.45+.55*trust)*(.35+.65*activity);
      if(Math.max(...needs)<.09&&workload<.18)continue;
      const domain={cells,targets,needs,before:meanStress/targets.length,goal:0,motor:0};
      const d=domains.length;domains.push(domain);
      for(const j of targets){
        const own=local[j],v=[needs[0]*strength,needs[1]*strength,needs[2]*strength];
        // Spend the same graded signal budget on the need actually observed at
        // each endpoint. Do not attenuate motor signals or emergency reflexes.
        if(p.targetedNeural&&own[1]>.10&&own[0]<.10){
          const transfer=Math.min(v[0]*.20,Math.max(0,strength-v[1]));
          v[0]-=transfer;v[1]+=transfer;
        }
        // A model suggestion can amplify a matching measured request, not
        // fabricate a need, bypass local physiology or directly command motion.
        if(goal&&needs[goal-1]>.10){v[goal-1]=clamp(v[goal-1]*1.24);domain.goal=goal;}
        if(!moving)v[2]=0;
        if(Math.max(...v)<.06)continue;
        const score=Math.max(...v);
        if(!directives[j]||score>Math.max(...directives[j])){directives[j]=v;owner[j]=d;}
      }
    }
    const reached=ids.filter(i=>directives[i]),unscaled=reached.length?.00005+.0009*reached.length/n:0,scale=unscaled?Math.min(1,budget/unscaled):0;
    let motor=0,goalRouted=0;const readout=[0,0,0],used=new Set();
    for(const i of reached){
      directives[i]=directives[i].map(v=>v*scale);
      const domain=domains[owner[i]];if(scale>0){used.add(owner[i]);if(domain.goal&&directives[i][domain.goal-1]>.05)goalRouted=domain.goal;}
      if(k(g[i])===7&&directives[i][2]>.05){domain.motor++;motor++;}
      for(let j=0;j<3;j++)readout[j]=Math.max(readout[j],domain.needs[j]);
    }
    const cost=r(Math.min(budget,unscaled));
    state.t=[candidates,used.size,largest,reached.length,...readout.map(r),cost,0,motor,goalRouted,Math.min(1e7,prior[11]+(goalRouted?1:0)),0,Math.min(1e7,prior[13]+(used.size?1:0)),0,prior[15],Math.min(1e7,prior[16]+(goalRouted&&p.neuralExternal?1:0)),goalRouted&&p.neuralExternal?1:0];
    const result={state,directives,domains,owner,used,cost,affinity,local,localMax,localChannel};
    if(bioelectric&&(cost>0||raw?.bio)){result.bio=bioPlan(g,net,o,local,result,p,isolation,raw?.bio);state.bio=result.bio.state;}
    return result;
  }
  function cnsLearn(g,net,cns,plan,after,locomotion){
    if(!cns)return null;
    const t=cns.state.t,n=Math.max(1,net.ids.length);let reward=0,changed=0,coordinated=0;
    for(const i of net.ids)if(cns.directives[i]){if(plan.cnsChanged?.[i])changed++;if(plan.actions[i]===1||plan.actions[i]===2)coordinated++;}
    for(const id of cns.used){
      const d=cns.domains[id],stress=d.targets.reduce((v,j)=>v+.62*clamp((.70-after.nut[j])/.70)+.38*clamp((after.waste[j]-.055)/.40),0)/d.targets.length;
      const result=clamp(4*(d.before-stress)+(d.motor?.06*clamp(locomotion?.progress||0,-1,1):0)-12*cns.cost,-1,1);
      for(const i of d.cells){
        const old=cns.state.gain[i]/63,updated=clamp(.88*old+.12*(.5+.5*result));
        cns.state.gain[i]=Math.round(updated*63);cns.affinity[i]=Math.max(0,result);
      }
      reward+=result;
    }
    t[8]=changed;t[12]=r(reward/Math.max(1,cns.used.size));t[14]=coordinated;t[15]=Math.min(1e7,t[15]+changed);
    bioLearn(g,cns,after,locomotion);
    return cns;
  }
  const cns=Object.freeze({read:cnsRead,pack:cnsPack,inspect:cnsInspect,plan:cnsPlan,learn:cnsLearn,reset:(s,i)=>{if(s)bioReset(s.bio,i);}});
  // Motor calibration emerges in connected sensory clusters. Each sensory cell
  // retains five sampled correction forecasts (neutral, early, late, dampen,
  // strengthen) and evidence counts. No predefined limbs or animations.
  const CEREBELLAR_COST=.0008,CEREBELLAR_CHOICES=[[0,1],[-.85,1],[.85,1],[0,.78],[0,1.22]];
  const motorQ=v=>clamp((v-32)/31,-1,1);
  function cerebellarRead(g,raw){
    const ids=M.ids(g).filter(i=>k(g[i])===4),level=[],q=[],samples=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===11*ids.length&&/^[A-Za-z0-9_-]*$/.test(raw.c);
    ids.forEach((i,j)=>{level[i]=ok?cmInt(A.indexOf(raw.c[j*11]),15):0;q[i]=Array.from({length:5},(_,h)=>ok?A.indexOf(raw.c[j*11+1+h]):32);samples[i]=Array.from({length:5},(_,h)=>ok?A.indexOf(raw.c[j*11+6+h]):0);});
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===18?raw.t:[];
    return {level,q,samples,t:[...Array.from({length:5},(_,h)=>cmInt(a[h],5000)),r(finite(a[5],0,CEREBELLAR_COST)),cmInt(a[6]),cmInt(a[7]),r(finite(a[8],0,2)),r(finite(a[9],-1,1)),r(finite(a[10],-.42,.42)),r(finite(a[11],0,.42)),...Array.from({length:5},(_,h)=>cmInt(a[12+h],5000)),cmInt(a[17])]};
  }
  function cerebellarPack(g,s){return {v:1,c:M.ids(g).filter(i=>k(g[i])===4).map(i=>A[cmInt(s.level[i],15)]+Array.from({length:5},(_,h)=>A[cmInt(s.q[i]?.[h]??32,63)]).join("")+Array.from({length:5},(_,h)=>A[cmInt(s.samples[i]?.[h],63)]).join("")).join(""),t:s.t.slice()};}
  function cerebellarReset(s,i){s.level[i]=0;s.q[i]=Array(5).fill(32);s.samples[i]=Array(5).fill(0);}
  function cerebellarInspect(g,raw){
    const s=cerebellarRead(g,raw),ids=M.ids(g).filter(i=>k(g[i])===4),t=s.t,competent=ids.filter(i=>s.level[i]>=4),learned=ids.filter(i=>s.samples[i].some(v=>v>0));
    return {competentCells:competent.length,learnedCells:learned.length,candidateCenters:t[0],activeCenters:t[1],largestCenter:t[2],routedControllers:t[3],motorRecipients:t[4],cost:t[5],activeCycles:t[6],measuredCycles:t[7],predictionError:t[8],reward:t[9],lastProgress:t[10],lastFailedMovement:t[11],corrections:t.slice(12,17),lifetimeUpdates:t[17],learnedCorrections:Array.from({length:5},(_,h)=>learned.filter(i=>s.samples[i][h]>0).length)};
  }
  // Motor signals must originate in an already connected CNS route and end
  // at integrated, supplied muscle cells, never at virtual body coordinates.
  function cerebellarPlan(g,net,o,p,action,raw,brain,nav,isolation,noise,t,enabled=true,practice=null,sharedPaths=null){
    const state=cerebellarRead(g,raw),prior=state.t.slice(),corrections=[],controllers=[],seen=new Set();
    state.t.fill(0);for(const h of [6,7,8,9,10,11,17])state.t[h]=prior[h];
    const moving=action!==4||!!practice?.spontaneous,out={state,corrections,controllers,cost:0,enabled,affinity:[]};
    if(!enabled||isolation||!brain||p.energy<=.43)return out;
    const ids=net.ids,n=Math.max(1,ids.length),integrated=new Set((sharedPaths??integration(g,net,o,isolation)).integrated);
    const budget=Math.floor(Math.min(CEREBELLAR_COST,Math.max(0,(p.energy-.43)*.004))*1e4)/1e4;
    const local=[],eligible=i=>k(g[i])===4&&brain.state.level[i]>=4&&o.nut[i]>.36;
    const previousAttempt=clamp(nav?.attempt||0,0,.42),previousProgress=clamp(nav?.lastProgress||0,-.42,.42),
      failed=clamp((previousAttempt-Math.max(0,previousProgress))/.42),motorDeficit=previousAttempt>.001?clamp((.20-Math.max(0,previousProgress))/.20):0;
    if(!integrated.size||budget<.0001)return out;
    for(const i of ids)if(k(g[i])===4){
      if(!eligible(i)){state.level[i]=Math.max(0,state.level[i]-1);continue;}
      const near=net.adj[i],targets=new Set(near.filter(j=>integrated.has(j)));
      for(const j of near)if(eligible(j))for(const m of net.adj[j])if(integrated.has(m))targets.add(m);
      const motors=[...targets].filter(j=>(brain.directives[j]?.[2]||0)>.035&&o.nut[j]>.32);
      if(!motors.length||!(brain.directives[i]?.[2]>.035)){
        // Rest is not a failed motor trial and does not erase learned tissue.
        if(moving)state.level[i]=Math.max(0,state.level[i]-1);
        continue;
      }
      const strain=motors.reduce((v,j)=>v+clamp(Math.max(net.pressure[j],net.shapes[j]?.strain||0)),0)/motors.length;
      const need=clamp(.42*strain+.33*failed+.15*motorDeficit+.10*(brain.local[i]?.[2]||0));
      local[i]={motors,strain,need};
      if(moving)state.level[i]=need>.09&&near.some(j=>eligible(j))?Math.min(15,state.level[i]+1):Math.max(0,state.level[i]-1);
    }
    const proposals=[];let candidates=0,largest=0;
    for(const i of ids){
      if(!local[i]||state.level[i]<4||seen.has(i))continue;
      const group=[i];seen.add(i);
      for(let at=0;at<group.length;at++)for(const j of net.adj[group[at]])if(local[j]&&state.level[j]>=4&&!seen.has(j)){seen.add(j);group.push(j);}
      const motors=new Set(group.flatMap(j=>local[j].motors));if(group.length<2||motors.size<2)continue;
      const center=candidates++;largest=Math.max(largest,group.length);
      for(const j of group)proposals.push({i:j,center,...local[j]});
    }
    state.t[0]=candidates;state.t[2]=largest;
    if(!moving||!proposals.length)return out;
    let paid=.00005;const accum=[],centers=new Set(),recipientSet=new Set(),price=.00065/n;
    for(const d of proposals.sort((a,b)=>b.need-a.need||a.i-b.i)){
      if(paid+price>budget+1e-10)continue;
      const i=d.i,counts=state.samples[i],total=counts.reduce((v,x)=>v+x,0),q=state.q[i],explore=noise(i,711)<.15;
      // Bounded exploration and confidence from observed outcomes; neutral
      // has a small initial preference, but no fixed scheduling of movement.
      const scores=q.map((v,h)=>motorQ(v)+.13*Math.sqrt(Math.log(total+2)/(counts[h]+1))+(h===0?.015:0)+.005*noise(i,720+h));
      const choice=explore?Math.min(4,Math.floor(noise(i,712)*5)):scores.indexOf(Math.max(...scores)),[phase,gain]=CEREBELLAR_CHOICES[choice],weight=.35+.65*state.level[i]/15;
      for(const j of d.motors){const a=accum[j]||(accum[j]=[0,0,0]);a[0]+=phase*weight;a[1]+=gain*weight;a[2]+=weight;recipientSet.add(j);}
      controllers.push({...d,choice,prediction:motorQ(q[choice])});centers.add(d.center);state.t[12+choice]++;paid+=price;
    }
    for(const i of recipientSet){const a=accum[i];corrections[i]={phase:a[0]/a[2],gain:a[1]/a[2]};}
    state.t[1]=centers.size;state.t[3]=controllers.length;state.t[4]=recipientSet.size;
    out.cost=controllers.length?Math.min(budget,Math.ceil((paid-1e-12)*1e4)/1e4):0;state.t[5]=out.cost;
    if(controllers.length)state.t[6]=Math.min(1e7,prior[6]+1);
    return out;
  }
  function cerebellarLearn(plan,g,net,prepared,locomotion,after){
    if(!plan.controllers.length||locomotion.attempted<=.001&&!(locomotion.spontaneous&&locomotion.deformation>.001))return;
    const {state}=plan,t=state.t,failed=clamp(locomotion.attempted-Math.max(0,locomotion.spontaneous?locomotion.movement[3]:locomotion.progress),0,.42);
    let errors=0,rewards=0,updates=0;
    for(const d of plan.controllers){
      const actual=d.motors.filter(j=>prepared.active[j]>.0001&&net.adj[j]);
      if(!actual.length)continue;
      const stress=actual.reduce((v,j)=>v+clamp(Math.max(net.pressure[j],net.shapes[j]?.strain||0)),0)/actual.length,
        deficit=actual.reduce((v,j)=>v+clamp((.50-after.nut[j])/.50),0)/actual.length;
      // Prediction target is actual goal progress minus wasted motion, motor
      // work, local compression and nutrient deficit. Never reward a rendered animation.
      const value=clamp((locomotion.spontaneous?.14*clamp(locomotion.deformation/.12):.76*locomotion.progress/.42)-.34*failed/.42-.12*locomotion.motorCost/.006-.12*stress+.22*(d.strain-stress)-.08*deficit,-1,1),
        prediction=d.prediction,error=value-prediction,count=state.samples[d.i][d.choice],rate=Math.max(.14,1/(count+1));
      const code=cmInt(Math.round(32+31*clamp(prediction+rate*error,-1,1)),63);
      state.q[d.i][d.choice]=code;state.samples[d.i][d.choice]=Math.min(63,count+1);
      errors+=Math.abs(error);rewards+=value;updates++;plan.affinity[d.i]=clamp((1-Math.abs(error)/2)*Math.max(0,.25+value));
    }
    if(!updates)return;
    t[7]=Math.min(1e7,t[7]+1);t[8]=r(errors/updates);t[9]=r(rewards/updates);t[10]=r(locomotion.progress);t[11]=r(failed);t[17]=Math.min(1e7,t[17]+updates);
  }
  const cerebellum=Object.freeze({read:cerebellarRead,pack:cerebellarPack,reset:cerebellarReset,inspect:cerebellarInspect,plan:cerebellarPlan,learn:cerebellarLearn});
  // Endogenous, contact-coupled sensory oscillators. The stored phase advances
  // from local state, not an animation clock or a resource waypoint.
  const RHYTHM_COST=.0006, TAU=Math.PI*2;
  function rhythmRead(g,raw){
    const ids=M.ids(g).filter(i=>k(g[i])===4),level=[],phase=[],rate=[],gain=[],value=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===5*ids.length&&/^[A-Za-z0-9_-]*$/.test(raw.c);
    ids.forEach((i,j)=>{const a=h=>A.indexOf(raw.c[5*j+h]);level[i]=ok?cmInt(a(0),15):0;phase[i]=ok?a(1):0;rate[i]=ok?cmInt(a(2),60):24;gain[i]=ok?a(3):32;value[i]=ok?a(4):32;});
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===18?raw.t:[];
    return {level,phase,rate,gain,value,t:[cmInt(a[0],5000),cmInt(a[1],5000),cmInt(a[2],5000),cmInt(a[3]),cmInt(a[4]),cmInt(a[5]),cmInt(a[6]),r(finite(a[7],0,RHYTHM_COST)),cmInt(a[8],2),r(finite(a[9],0,2)),r(finite(a[10],0,.10)),r(finite(a[11],-1,1)),r(finite(a[12],0,1)),cmInt(a[13],8),r(finite(a[14],0,.10)),r(finite(a[15],0,1)),cmInt(a[16]),r(finite(a[17],0,1))]};
  }
  function rhythmReset(s,i){s.level[i]=s.phase[i]=0;s.rate[i]=24;s.gain[i]=s.value[i]=32;}
  function rhythmPack(g,s){return {v:1,c:M.ids(g).filter(i=>k(g[i])===4).map(i=>[cmInt(s.level[i],15),cmInt(s.phase[i],63),cmInt(s.rate[i]??24,60),cmInt(s.gain[i]??32,63),cmInt(s.value[i]??32,63)].map(v=>A[v]).join("")).join(""),t:s.t.slice()};}
  function rhythmInspect(g,raw){
    const s=rhythmRead(g,raw),ids=M.ids(g).filter(i=>k(g[i])===4&&s.level[i]>=3),t=s.t;
    const rates=ids.map(i=>s.rate[i]),mean=rates.reduce((a,v)=>a+v,0)/Math.max(1,rates.length);
    return {competentCells:ids.length,activeOscillators:t[0],motorRecipients:t[1],rhythmGroups:t[2],pulseCycles:t[3],spontaneousCycles:t[4],measuredCycles:t[5],learningUpdates:t[6],cost:t[7],mode:t[8],lastDeformation:t[9],lastDisplacement:t[10],reward:t[11],explorationDrive:t[12],cooldown:t[13],lastBlocked:t[14],meanPulse:t[15],rateUpdates:t[16],coherence:t[17],meanRate:r(mean),distinctRates:new Set(rates).size};
  }
  // Smooth position-dependent medium resistance; walls and real obstacles add
  // drag. The synthetic habitat has no input from the user's physical device.
  function rhythmMedium(o,local=[0,0,0]){
    const x=clamp(o.h[0]+.065*local[0],-8,8),y=clamp(o.h[1]+.065*local[1],-8,8),z=clamp(height(o)+.065*(local[2]||0),-8,8);
    const obstacle=Math.max(0,...obstacles.map(([a,b,c])=>clamp(1-(Math.hypot(x-a,y-b,z)-c)/1.7))),wall=clamp((Math.max(Math.abs(x),Math.abs(y),Math.abs(z))-6.7)/1.3);
    return clamp(.12+.24*(.5+.5*Math.sin(.47*x-.38*y+.29*z))+.28*obstacle+.18*wall,0,.8);
  }
  function rhythmPlan(g,pos,net,o,p,env,thinking,action,raw,isolation,noise,t,enabled=true,sharedPaths=null){
    const state=rhythmRead(g,raw),prior=state.t.slice(),neural=[],motors=[],basis=[],drag=[],controllers=[],axis=[0,0,0],out={state,neural,motors,basis,drag,controllers,axis,active:false,spontaneous:false,cost:0,gripPhase:0};
    state.t.fill(0);for(const j of [3,4,5,6,9,10,11,12,13,14,16])state.t[j]=prior[j];
    if(!enabled||isolation)return out;
    state.t[13]=Math.max(0,prior[13]-1);
    const ids=net.ids,n=Math.max(1,ids.length),paths=sharedPaths??integration(g,net,o,isolation),integrated=new Set(paths.integrated),budget=Math.floor(Math.min(RHYTHM_COST,Math.max(0,(p.energy-.44)*.003))*1e4)/1e4;
    const safeRest=!thinking&&env!=="scarcity"&&p.neuralGoal!==2&&p.energy>.59&&p.reserve>.075&&p.fatigue<.34,ready=action!==4?p.energy>.45&&p.fatigue<.82:safeRest;
    if(!integrated.size||!ready||budget<.0001){state.t[12]=r(Math.max(0,prior[12]-.045));return out;}
    const local=[],eligible=i=>k(g[i])===4&&o.nut[i]>.36;
    for(const i of ids)if(eligible(i)){
      const ns=net.adj[i],targets=new Set(ns.filter(j=>integrated.has(j)&&o.nut[j]>.36));
      for(const j of ns)if(eligible(j))for(const m of net.adj[j])if(integrated.has(m)&&o.nut[m]>.36)targets.add(m);
      const recipients=[...targets];
      if(!recipients.length){state.level[i]=Math.max(0,state.level[i]-1);continue;}
      const strain=recipients.reduce((v,j)=>v+clamp(Math.max(net.pressure[j],net.shapes[j]?.strain||0)),0)/recipients.length,
        resistance=clamp(recipients.reduce((v,j)=>v+rhythmMedium(o,pos[j]),0)/recipients.length+.24*(p.habitat?.pressure||0)),
        need=clamp(.45*strain+.32*resistance+.13*(1-(o.h[3]||0)/.42)+.10*(1-(state.gain[i]||0)/63));
      local[i]={i,recipients,strain,resistance,need};
      if(state.level[i]===0&&need>.09){state.phase[i]=Math.floor(noise(i,811)*64)%64;state.rate[i]=12+Math.floor(noise(i,812)*26);state.gain[i]=32;state.value[i]=32;}
      state.level[i]=need>.09?Math.min(15,state.level[i]+1):Math.max(0,state.level[i]-1);
    }
    const eligibleControllers=ids.filter(i=>local[i]&&state.level[i]>=3),meanNeed=eligibleControllers.reduce((s,i)=>s+local[i].need,0)/Math.max(1,eligibleControllers.length);
    state.t[12]=r(clamp(prior[12]+.035+.17*meanNeed-.09*p.fatigue));
    const spontaneous=action===4&&safeRest&&state.t[13]===0&&state.t[12]>.36&&eligibleControllers.length>0;
    if(action===4&&!spontaneous||!eligibleControllers.length)return out;
    const seen=new Set();let groups=0;for(const i of eligibleControllers)if(!seen.has(i)){const group=[i];seen.add(i);for(let at=0;at<group.length;at++)for(const j of net.adj[group[at]])if(local[j]&&state.level[j]>=3&&!seen.has(j)){group.push(j);seen.add(j);}groups++;}
    const oldPhase=state.phase.slice(),sum=[],counts=[],price=.0005/n;let paid=.00005,phaseX=0,phaseY=0,mean=0,slope=0;
    for(const i of eligibleControllers.sort((a,b)=>local[b].need-local[a].need||a-b)){
      if(paid+price>budget+1e-10)continue;
      const d=local[i],old=(oldPhase[i]||0)*TAU/64,peers=net.adj[i].filter(j=>local[j]&&state.level[j]>=3),
        coupling=peers.reduce((v,j)=>v+Math.sin((oldPhase[j]||0)*TAU/64-old),0)/Math.max(1,peers.length),
        perturb=noise(i,813)<.22?(noise(i,814)>.5?2:-2):0,candidate=Math.max(4,Math.min(60,state.rate[i]+perturb)),
        velocity=clamp(.058+candidate*.004+.035*coupling-.025*d.resistance+.013*d.need,.035,.38),
        next=(old/TAU+velocity)%1,phase=next*TAU,strength=(.32+.56*state.gain[i]/63)*(.55+.45*d.need),drive=clamp((.5+.5*Math.sin(phase))*strength);
      state.phase[i]=Math.round(next*64)%64;neural[i]=drive;
      for(const j of d.recipients){sum[j]=(sum[j]||0)+drive;counts[j]=(counts[j]||0)+1;const b=basis[j]||(basis[j]=[0,0,0]);b[0]+=.5*strength;b[1]+=.5*strength*Math.sin(phase);b[2]+=.5*strength*Math.cos(phase);}
      controllers.push({...d,candidate,drive,oldValue:motorQ(state.value[i])});phaseX+=Math.cos(phase);phaseY+=Math.sin(phase);slope+=Math.cos(phase);mean+=drive;paid+=price;
    }
    const recipients=ids.filter(i=>counts[i]);
    for(const i of recipients){motors[i]=sum[i]/counts[i];basis[i]=basis[i].map(v=>v/counts[i]);
      const anchors=net.adj[i].filter(j=>k(g[j])===6);
      if(anchors.length){const vector=[0,1,2].map(a=>(pos[i][a]||0)-anchors.reduce((v,j)=>v+(pos[j][a]||0),0)/anchors.length),norm=Math.hypot(...vector);if(norm>.001)for(let a=0;a<3;a++)axis[a]+=vector[a]/norm*motors[i];}
    }
    const norm=Math.hypot(...axis);if(norm>.001)for(let a=0;a<3;a++)axis[a]/=norm;
    if(!recipients.length)return out;
    for(const i of ids)drag[i]=rhythmMedium(o,pos[i]);
    out.active=true;out.spontaneous=spontaneous;out.gripPhase=clamp(slope/Math.max(1,controllers.length),-1,1);out.cost=Math.min(budget,Math.ceil((paid-1e-12)*1e4)/1e4);
    state.t[0]=controllers.length;state.t[1]=recipients.length;state.t[2]=groups;state.t[3]=Math.min(1e7,prior[3]+1);state.t[7]=out.cost;state.t[8]=spontaneous?2:1;
    state.t[15]=r(mean/Math.max(1,controllers.length));state.t[17]=r(clamp(Math.hypot(phaseX,phaseY)/Math.max(1,controllers.length)));
    if(spontaneous){state.t[12]=r(Math.max(0,state.t[12]-.43));state.t[13]=2;}
    return out;
  }
  function rhythmLearn(plan,g,net,prepared,motion,locomotion,flow){
    if(!plan.active)return;
    const t=plan.state.t,failed=clamp(locomotion.attempted-locomotion.movement[3],0,.10);
    let updates=0,changes=0,reward=0;
    for(const d of plan.controllers){
      const actual=d.recipients.filter(i=>prepared.active[i]>.0001&&net.adj[i]);if(!actual.length)continue;
      // Pressure relief and safe, measured physical motion reward a sampled
      // rhythm. No simulated developmental movement receives resource credit.
      const pressure=actual.reduce((v,i)=>v+clamp(Math.max(net.pressure[i],net.shapes[i]?.strain||0)),0)/actual.length,
        shortage=actual.reduce((v,i)=>v+clamp((.48-flow.nut[i])/.48),0)/actual.length,
        value=clamp(.45*(d.strain-pressure)+.13*clamp(motion.movement/.12)-.16*pressure-.13*shortage-.10*clamp(locomotion.motorCost/.006)-.18*failed/.10,-1,1);
      if(d.candidate!==plan.state.rate[d.i]&&value>=d.oldValue-.015){plan.state.rate[d.i]=d.candidate;changes++;}
      plan.state.value[d.i]=cmInt(Math.round(32+31*clamp(.82*d.oldValue+.18*value,-1,1)),63);
      const before=plan.state.gain[d.i],adjust=value>d.oldValue+.025?1:value<d.oldValue-.025?-1:0;
      plan.state.gain[d.i]=Math.max(12,Math.min(58,before+adjust));updates++;reward+=value;
    }
    if(!updates){t[8]=0;return;}
    t[5]=Math.min(1e7,t[5]+1);t[6]=Math.min(1e7,t[6]+updates);t[16]=Math.min(1e7,t[16]+changes);t[11]=r(reward/updates);
    if(plan.spontaneous){if(motion.movement>.001||locomotion.movement[3]>.0005)t[4]=Math.min(1e7,t[4]+1);t[9]=r(motion.movement);t[10]=r(locomotion.movement[3]);t[14]=r(failed);}
  }
  const rhythm=Object.freeze({read:rhythmRead,pack:rhythmPack,reset:rhythmReset,inspect:rhythmInspect,plan:rhythmPlan,learn:rhythmLearn,medium:rhythmMedium});


  // Renal-like filter competence is acquired from repeated local waste demand,
  // not a prescribed organ shape. One compact character per occupied cell.
  const RENAL_COST=.0015;
  function renalRead(g,raw){
    const ids=M.ids(g),level=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===ids.length&&/^[A-Za-z0-9_-]+$/.test(raw.c);
    ids.forEach((i,j)=>level[i]=ok?Math.min(15,A.indexOf(raw.c[j])):0);
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===13?raw.t:[];
    return {level,t:[cmInt(a[0],5000),cmInt(a[1],5000),cmInt(a[2],5000),...Array.from({length:4},(_,i)=>r(finite(a[3+i],0,1000))),r(finite(a[7],0,RENAL_COST)),cmInt(a[8]),r(finite(a[9],0,1e7)),r(finite(a[10],0,1e7)),cmInt(a[11],5000),r(finite(a[12],0,1e7))]};
  }
  function renalPack(g,s){return {v:1,c:M.ids(g).map(i=>A[cmInt(s.level[i],15)]).join(""),t:s.t.slice()};}
  function renalInspect(g,raw){
    const s=renalRead(g,raw),t=s.t;
    return {competentCells:M.ids(g).filter(i=>[3,5].includes(k(g[i]))&&s.level[i]>=4).length,candidateGroups:t[0],activeGroups:t[1],outletCells:t[2],filteredStock:t[3],reabsorbedStock:t[4],nutrientLost:t[5],wasteExcreted:t[6],cost:t[7],activeCycles:t[8],lifetimeWasteExcreted:t[9],lifetimeNutrientLost:t[10],filteredCells:t[11],lifetimeReabsorbed:t[12]};
  }
  function renalProcess(g,net,nut,waste,p,isolation,raw,hormones){
    const s=renalRead(g,raw),prior=s.t.slice(),ids=net.ids,n=Math.max(1,ids.length),activity=p.metabolicActivity??1;
    const eligible=i=>[3,5].includes(k(g[i]))&&k(g[i])!==isolation;
    const budget=Math.max(0,Math.min(RENAL_COST,(p.energy-.16)*.010*(.45+.55*activity))),idle=.00005,price=.022/n;
    for(const i of ids){
      if(![3,5].includes(k(g[i]))){s.level[i]=0;continue;}
      if(!eligible(i))continue;
      const ns=net.adj[i],local=Math.max(waste[i],.8*ns.reduce((a,j)=>a+waste[j],0)/Math.max(1,ns.length),.6*Math.max(0,...ns.map(j=>waste[j])));
      const demand=local>.12||(local>.075&&(hormones?.responses[i]?.[1]||0)>.1);
      s.level[i]=n>=4&&demand&&nut[i]>.20&&budget>idle&&ns.some(j=>eligible(j))?Math.min(15,s.level[i]+1):Math.max(0,s.level[i]-1);
    }
    const groups=[],seen=new Set(),outlets=new Set(),affinity=[];
    for(const i of ids){
      if(!eligible(i)||s.level[i]<4||seen.has(i))continue;
      const cells=[i];seen.add(i);
      for(let z=0;z<cells.length;z++)for(const j of net.adj[cells[z]])if(!seen.has(j)&&eligible(j)&&s.level[j]>=4){seen.add(j);cells.push(j);}
      // Both carrier and repair-like function, with a real exposed outlet. A
      // sealed interior tissue cannot excrete to an arbitrary distant sink.
      const out=cells.filter(i=>k(g[i])===5&&net.exposure[i]>.10);
      if(cells.length>=2&&cells.some(i=>k(g[i])===3)&&out.length){groups.push({cells,out});out.forEach(i=>outlets.add(i));}
    }
    let filtered=0,reabsorbed=0,lost=0,excreted=0,work=0,active=0;const recipients=new Set();
    for(const group of groups){
      if(isolation===3||isolation===5||budget<=idle)continue;
      const reached=new Set(group.cells),carriers=group.cells.filter(i=>k(g[i])===3);let frontier=carriers;
      for(let hop=0;hop<2&&frontier.length;hop++){
        const next=[];for(const i of frontier)for(const j of net.adj[i])if(k(g[j])===3&&!reached.has(j)){reached.add(j);next.push(j);}frontier=next;
      }
      const local=[...new Set([...reached,...[...reached].flatMap(i=>net.adj[i])])].filter(i=>waste[i]>.115&&!recipients.has(i)).sort((a,b)=>waste[b]-waste[a]||a-b);
      const competence=group.cells.reduce((v,i)=>v+s.level[i]/15,0)/group.cells.length;
      const access=clamp(group.out.reduce((v,i)=>v+net.exposure[i],0)/Math.max(1,group.out.length)*2,.10,1);
      const signal=group.cells.reduce((v,i)=>v+(hormones?.responses[i]?.[1]||0),0)/group.cells.length;
      // Finite mixed filtrate: sample existing solute/waste, return a selective
      // portion of the sampled nutrient to its actual origin, excrete remaining
      // waste and unrecovered solute only through the group's exposed outlet.
      const efficiency=clamp(.90+.085*competence,.90,.985);
      let through=Math.min(local.length*.18,group.cells.length*(.16+.10*competence)*access),groupBenefit=0;
      for(const i of local){
        const left=Math.min(through,Math.max(0,(budget-idle-work)/price));if(left<1e-6)break;
        const volume=nut[i]+waste[i];if(volume<=1e-8)continue;
        const fraction=Math.min(.22,clamp((waste[i]-.115)*(.22+.22*competence+.12*signal))*(.45+.55*activity)*access,left/volume);
        if(fraction<=1e-6)continue;
        const sample=nut[i]*fraction,dirty=waste[i]*fraction,returned=sample*efficiency;
        nut[i]-=sample;nut[i]+=returned;waste[i]-=dirty;
        filtered+=sample;reabsorbed+=returned;lost+=sample-returned;excreted+=dirty;work+=(sample+dirty)*price;through-=sample+dirty;
        recipients.add(i);
        groupBenefit=Math.max(groupBenefit,clamp(dirty*5));
      }
      if(groupBenefit>0){active++;for(const j of group.cells)affinity[j]=Math.max(affinity[j]||0,groupBenefit);}
    }
    const cost=r(work>0?Math.min(budget,idle+work):0);
    s.t=[groups.length,active,outlets.size,r(filtered),r(reabsorbed),r(lost),r(excreted),cost,Math.min(1e7,prior[8]+(work>0?1:0)),r(Math.min(1e7,prior[9]+excreted)),r(Math.min(1e7,prior[10]+lost)),recipients.size,r(Math.min(1e7,prior[12]+reabsorbed))];
    return {state:s,affinity,cost,clearance:excreted};
  }
  const renal=Object.freeze({read:renalRead,pack:renalPack,inspect:renalInspect,process:renalProcess});

  // Apoptosis analogue: local damage evidence persists in one character per
  // cell. Recovering cells reduce that evidence; neither chronological age nor
  // low whole-body energy alone is a trigger. A safe execution needs local
  // viable cleanup neighbors, available energy, and graph connectivity.
  const APO_COST=.0006,APO_TRIGGER=42;
  function apoptosisRead(g,raw){
    const ids=M.ids(g),damage=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===ids.length&&/^[A-Za-z0-9_-]+$/.test(raw.c);
    ids.forEach((i,j)=>damage[i]=ok?A.indexOf(raw.c[j]):0);
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===10?raw.t:[];
    return {damage,t:[cmInt(a[0],3),cmInt(a[1]),cmInt(a[2]),cmInt(a[3],5000),cmInt(a[4],5000),r(finite(a[5],0,1)),r(finite(a[6],0,1)),r(finite(a[7],0,1)),r(finite(a[8],0,APO_COST)),cmInt(a[9],1e7)]};
  }
  function apoptosisPack(g,s){return {v:1,c:M.ids(g).map(i=>A[cmInt(s.damage[i],63)]).join(""),t:s.t.slice()};}
  function apoptosisInspect(g,raw){
    const s=apoptosisRead(g,raw),ids=M.ids(g),t=s.t;
    return {stressedCells:ids.filter(i=>s.damage[i]>=16).length,highDamageCells:ids.filter(i=>s.damage[i]>=APO_TRIGGER).length,
      meanDamage:r(ids.reduce((v,i)=>v+s.damage[i]/63,0)/Math.max(1,ids.length)),cooldown:t[0],programmedDeaths:t[1],recoveries:t[2],candidates:t[3],blockedCandidates:t[4],nutrientRecycled:t[5],nutrientLost:t[6],matterRecycled:t[7],cost:t[8],lastDeathTick:t[9]};
  }
  function connectedAfter(net,id,founder){
    if(id===founder)return false;
    const seen=new Set([founder]),todo=[founder];
    for(let q=0;q<todo.length;q++)for(const j of net.adj[todo[q]]||[])if(j!==id&&!seen.has(j)){seen.add(j);todo.push(j);}
    return seen.size===net.ids.length-1;
  }
  function apoptosisPlan(g,net,stock,p,raw,isolation,founder,tick,enabled=true){
    const s=apoptosisRead(g,raw),a=s.t,ids=net.ids;
    if(!enabled)return {state:s,candidate:null};
    a[0]=Math.max(0,a[0]-1);a[3]=a[4]=a[5]=a[6]=a[7]=a[8]=0;
    if(isolation)return {state:s,candidate:null}; // owner ablation is not a cause of new programmed death
    const severe=[],previous=s.damage.slice();
    for(const i of ids){
      const nut=stock.nut[i]||0,waste=stock.waste[i]||0,critical=nut<.22||waste>.52;
      const strain=net.pressure[i]||0,stress=clamp(.76*Math.max(0,(.28-nut)/.28)+.85*Math.max(0,(waste-.45)/.55)+.12*strain);
      const old=previous[i]||0;
      s.damage[i]=critical?Math.min(63,old+Math.ceil(2+9*stress)):Math.max(0,old-(nut>.50&&waste<.22?8:4));
      if(old>=APO_TRIGGER&&s.damage[i]<APO_TRIGGER&&!critical)a[2]=Math.min(1e7,a[2]+1);
      if(i!==founder&&critical&&s.damage[i]>=APO_TRIGGER)severe.push([i,stress]);
    }
    a[3]=severe.length;
    if(ids.length<=4||a[0]>0||p.energy<.19||!severe.length){a[4]=severe.length;return {state:s,candidate:null};}
    // Check the highest-persistence injuries first. At most one per cycle,
    // never an articulation point; viable direct repair tissue must be able
    // to take all actual waste (otherwise defer rather than delete waste).
    severe.sort((a,b)=>s.damage[b[0]]-s.damage[a[0]]||b[1]-a[1]||a[0]-b[0]);
    for(const [i] of severe.slice(0,12)){
      const neighbors=net.adj[i].filter(j=>(stock.nut[j]||0)>.36&&s.damage[j]<APO_TRIGGER);
      const repair=neighbors.filter(j=>k(g[j])===5);
      const capacity=repair.reduce((v,j)=>v+Math.max(0,.50-stock.waste[j]),0);
      if(!repair.length||capacity+1e-9<stock.waste[i]||!connectedAfter(net,i,founder)){a[4]++;continue;}
      return {state:s,candidate:{i,neighbors,repair,tick}};
    }
    a[4]=severe.length;return {state:s,candidate:null};
  }
  function apoptosisExecute(plan,stock,material){
    const c=plan.candidate;if(!c)return null;
    const {i,neighbors,repair,tick}=c,s=plan.state,a=s.t;
    // Conservative removal: transfer all waste into viable contacting repair
    // cells; nutrient recycling is bounded by measured stock and local capacity.
    // Any unrecycled nutrient is explicitly lost, never credited to energy.
    let waste=stock.waste[i],mobile=stock.nut[i],recovery=mobile*.70,recycled=0;
    for(const j of repair){const q=Math.min(waste,Math.max(0,.50-stock.waste[j]));stock.waste[j]+=q;waste-=q;}
    for(const j of neighbors.slice().sort((a,b)=>stock.nut[a]-stock.nut[b])){const q=Math.min(recovery,Math.max(0,1-stock.nut[j]));stock.nut[j]+=q;recovery-=q;recycled+=q;}
    const matter=Math.min(.35,Math.max(0,12-material));
    stock.nut[i]=0;stock.waste[i]=0;s.damage[i]=0;
    a[0]=3;a[1]=Math.min(1e7,a[1]+1);a[5]=r(recycled);a[6]=r(mobile-recycled);a[7]=r(matter);a[8]=APO_COST;a[9]=cmInt(tick,1e7);
    return {i,matter,cost:APO_COST};
  }
  const apoptosis=Object.freeze({read:apoptosisRead,pack:apoptosisPack,inspect:apoptosisInspect,plan:apoptosisPlan,execute:apoptosisExecute,connectedAfter});
  // Digital immunity: acquired local repair competence, learned recognition of
  // two actual injury classes, and contact-constrained carrier drainage.
  // No new resources, pathogen simulation, killing rule, or fixed anatomy.
  const IMMUNE_COST=.0015;
  function immuneRead(g,raw){
    const ids=M.ids(g),level=[],memory=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===ids.length*3&&/^[A-Za-z0-9_-]+$/.test(raw.c);
    ids.forEach((i,j)=>{level[i]=ok?cmInt(A.indexOf(raw.c[j*3]),15):0;memory[i]=ok?[A.indexOf(raw.c[j*3+1]),A.indexOf(raw.c[j*3+2])]:[0,0];});
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===15?raw.t:[];
    return {level,memory,t:a.length?[...a.slice(0,3).map(x=>cmInt(x,5000)),...a.slice(3,6).map(x=>r(finite(x,0,1000))),r(finite(a[6],0,IMMUNE_COST)),cmInt(a[7]),...a.slice(8,14).map(x=>cmInt(x,5000)),r(finite(a[14],0,1))]:Array(15).fill(0)};
  }
  function immunePack(g,s){return {v:1,c:M.ids(g).map(i=>A[cmInt(s.level[i],15)]+A[cmInt(s.memory[i]?.[0],63)]+A[cmInt(s.memory[i]?.[1],63)]).join(""),t:s.t.slice()};}
  function immuneReset(s,i){if(s){s.level[i]=0;s.memory[i]=[0,0];}}
  function immuneInspect(g,raw){
    const s=immuneRead(g,raw),ids=M.ids(g),t=s.t;
    return {repairSpecialists:ids.filter(i=>k(g[i])===5&&s.level[i]>=4).length,carrierSpecialists:ids.filter(i=>k(g[i])===3&&s.level[i]>=4).length,memoryCells:ids.filter(i=>s.memory[i].some(x=>x>0)).length,
      candidateGroups:t[0],activeGroups:t[1],helpedCells:t[2],wasteProcessed:t[3],nutrientDelivered:t[4],processingStockUsed:t[5],cost:t[6],activeCycles:t[7],memoryResponses:t[8],relayCells:t[9],neuralResponses:t[10],endocrineResponses:t[11],stabilizedCells:t[12],activeRepairCells:t[13],alarm:t[14]};
  }
  function immuneProcess(g,net,stock,p,raw,damageRaw,isolation,hormones,neural,tick){
    const s=immuneRead(g,raw),prior=s.t.slice(),ids=net.ids,n=Math.max(1,ids.length),activity=p.metabolicActivity??1;
    const affinity=[],injury=[],damage=apoptosisRead(g,damageRaw).damage;
    const budget=Math.floor(Math.max(0,Math.min(IMMUNE_COST,(p.energy-.23)*.008*(.35+.65*activity)))*10000)/10000;
    const result={state:s,affinity,cost:0,clearance:0,flux:0};
    s.t.fill(0);s.t[7]=prior[7];
    if(isolation===3||isolation===5)return result;
    const severity=(nut,waste)=>[clamp((waste-.20)/.45),clamp((.43-nut)/.43)];
    for(const i of ids)injury[i]=severity(stock.nut[i],stock.waste[i]);
    const demand=i=>Math.max(...injury[i])*(.7+.3*(damage[i]||0)/63);
    const eligible=i=>[3,5].includes(k(g[i]));
    for(const i of ids){
      if(!eligible(i)){immuneReset(s,i);continue;}
      const ns=net.adj[i],local=Math.max(demand(i),...ns.map(j=>demand(j)));
      // Competence needs repeated real distress and viable neighboring tissue.
      const ready=budget>=.0001&&n>=3&&stock.nut[i]>.35&&local>.05&&ns.some(j=>j!==i);
      s.level[i]=ready?Math.min(15,s.level[i]+1):Math.max(0,s.level[i]-1);
    }
    const seen=new Set(),groupOf=[],groups=[];
    for(const i of ids){
      if(!eligible(i)||s.level[i]<4||seen.has(i))continue;
      const cells=[i];seen.add(i);
      for(let z=0;z<cells.length;z++)for(const j of net.adj[cells[z]])if(eligible(j)&&s.level[j]>=4&&!seen.has(j)){seen.add(j);cells.push(j);}
      if(!cells.some(j=>k(g[j])===5)||!cells.some(j=>k(g[j])===3))continue;
      const group=groups.length;groups.push(cells);for(const j of cells)groupOf[j]=group;
    }
    s.t[0]=groups.length;
    if(budget<.0001)return result;
    let work=0,cleared=0,delivered=0,stockUsed=0,alarm=0,memoryHits=0,neuralHits=0,endocrineHits=0,stabilized=0;
    const helped=new Set(),usedRelays=new Set(),activeGroups=new Set(),activeRepairs=new Set();
    const price=.028/n,base=.0001,repairers=ids.filter(i=>k(g[i])===5&&s.level[i]>=4&&stock.nut[i]>.56&&stock.waste[i]<.45);
    // Rotate priority deterministically rather than always favor the same slot.
    const offset=repairers.length?(tick||0)%repairers.length:0;
    for(const i of [...repairers.slice(offset),...repairers.slice(0,offset)]){
      const routes=new Map([[i,[]]]);for(const j of net.adj[i])routes.set(j,[]);
      // Nearby competent transport cells carry local drainage; at most two
      // actual carrier contacts per path. No global teleportation or all-pairs graph.
      const relays=net.adj[i].filter(j=>k(g[j])===3&&s.level[j]>=4&&stock.nut[j]>.35&&stock.waste[j]<.45);
      for(const j of relays){
        for(const h of net.adj[j])if(!routes.has(h))routes.set(h,[j]);
        for(const h of net.adj[j])if(k(g[h])===3&&s.level[h]>=4&&stock.nut[h]>.35&&stock.waste[h]<.45&&h!==i)
          for(const v of net.adj[h])if(!routes.has(v))routes.set(v,[j,h]);
      }
      const rank=j=>{const m=s.memory[i];return Math.max(injury[j][0]*(1+.4*m[0]/63),injury[j][1]*(1+.4*m[1]/63));};
      const targets=[...routes.keys()].filter(j=>!helped.has(j)&&demand(j)>.05).sort((a,b)=>rank(b)-rank(a)||a-b).slice(0,4);
      for(const j of targets){
        if(work+base>=budget-1e-9)break;
        const [dirty,poor]=severity(stock.nut[j],stock.waste[j]);
        if(Math.max(dirty,poor)<=.05)continue;
        const preCritical=stock.nut[j]<.22||stock.waste[j]>.52;
        const memory=s.memory[i],competence=s.level[i]/15,horm=hormones?.responses[j]?.[1]||0,nerve=neural?.directives[j]?.[1]||0;
        const gain=(.55+.45*competence)*(.45+.55*activity)*(1+.20*horm+.16*nerve);
        const capacity=Math.max(0,(budget-base-work)/price);
        // Surplus stock can move to a deficient neighbor, not create energy.
        // Waste is processed by repair tissue at a measured substrate cost.
        const wanted=Math.min(.35*stock.waste[j],.085*dirty*gain*(1+.40*memory[0]/63));
        const w=Math.min(wanted,Math.max(0,(stock.nut[i]-.56)/.18),capacity);
        const substrate=.18*w;
        const q=j===i?0:Math.min(.43-stock.nut[j],.10*poor*gain*(1+.40*memory[1]/63),Math.max(0,stock.nut[i]-.56-substrate),Math.max(0,capacity-w));
        const moved=Math.max(0,q);
        if(w+moved<.0001)continue;
        stock.waste[j]-=w;stock.nut[i]-=substrate+moved;stock.nut[j]+=moved;
        work+=(w+moved)*price;cleared+=w;delivered+=moved;stockUsed+=substrate;
        helped.add(j);activeRepairs.add(i);alarm=Math.max(alarm,dirty,poor);
        const paths=routes.get(j);for(const h of paths)usedRelays.add(h);
        if(groupOf[i]!==undefined&&paths.length)activeGroups.add(groupOf[i]);
        if((w>0&&memory[0]>0)||(moved>0&&memory[1]>0))memoryHits++;
        if(nerve>0)neuralHits++;if(horm>0)endocrineHits++;
        // Memory strengthens only after measured successful local relief.
        // Old recognition cannot trigger an attack on healthy tissue.
        if(w>.001)memory[0]=Math.min(63,memory[0]+Math.max(1,Math.round(w*40)));
        if(moved>.001)memory[1]=Math.min(63,memory[1]+Math.max(1,Math.round(moved*40)));
        if(preCritical&&stock.nut[j]>=.22&&stock.waste[j]<=.52)stabilized++;
        affinity[i]=Math.max(affinity[i]||0,clamp((w+moved)*10));affinity[j]=Math.max(affinity[j]||0,clamp((w+moved)*10));
      }
    }
    const cost=work>0?Math.min(budget,Math.ceil((base+work-1e-12)*10000)/10000):0;
    s.t=[groups.length,activeGroups.size,helped.size,r(cleared),r(delivered),r(stockUsed),cost,Math.min(1e7,prior[7]+(helped.size?1:0)),memoryHits,usedRelays.size,neuralHits,endocrineHits,stabilized,activeRepairs.size,r(alarm)];
    return {...result,cost,clearance:cleared,flux:delivered};
  }
  function immuneAlerts(g,net,o,raw,damageRaw){
    const a=[];if(!raw)return a;
    const s=immuneRead(g,raw),damage=apoptosisRead(g,damageRaw).damage;
    for(const i of net.ids)if([3,5].includes(k(g[i]))&&s.level[i]>=4){
      const local=[i,...net.adj[i]].map(j=>Math.max(clamp((o.waste[j]-.20)/.45),clamp((.43-o.nut[j])/.43))*(.65+.35*(damage[j]||0)/63));
      a[i]=r(Math.max(...local)*(.6+.4*s.level[i]/15));
    }
    return a;
  }
  const immune=Object.freeze({read:immuneRead,pack:immunePack,inspect:immuneInspect,process:immuneProcess,reset:immuneReset,alerts:immuneAlerts});
  // Receptor specialization in the simulated habitat, not device sensors.
  // Three characters per cell: modality, acquired competence, calibrated gain.
  const SENSE_COST=.0012;
  function receptorRead(g,raw){
    const ids=M.ids(g),mode=[],level=[],gain=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===ids.length*3&&/^[A-Za-z0-9_-]+$/.test(raw.c);
    ids.forEach((i,j)=>{mode[i]=ok?cmInt(A.indexOf(raw.c[j*3]),4):0;level[i]=ok?cmInt(A.indexOf(raw.c[j*3+1]),15):0;gain[i]=ok?A.indexOf(raw.c[j*3+2]):32;if(k(g[i])!==4){mode[i]=level[i]=0;gain[i]=32;}});
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===24?raw.t:[];
    return {mode,level,gain,t:[...Array.from({length:4},(_,j)=>cmInt(a[j],5000)),...Array.from({length:10},(_,j)=>r(finite(a[j+4],0,1))),r(finite(a[14],0,SENSE_COST)),cmInt(a[15]),cmInt(a[16]),cmInt(a[17],1),r(finite(a[18],0,1)),r(finite(a[19],0,1)),cmInt(a[20]),cmInt(a[21],5000),cmInt(a[22],5000),cmInt(a[23])]};
  }
  function receptorPack(g,s){return {v:1,c:M.ids(g).map(i=>A[cmInt(s.mode[i],4)]+A[cmInt(s.level[i],15)]+A[Number.isFinite(s.gain[i])?cmInt(s.gain[i],63):32]).join(""),t:s.t.slice()};}
  function receptorReset(s,i){if(s){s.mode[i]=s.level[i]=0;s.gain[i]=32;}}
  function receptorInspect(g,raw){
    const s=receptorRead(g,raw),ids=M.ids(g),t=s.t,competent=[0,0,0,0];
    for(const i of ids)if(k(g[i])===4&&s.level[i]>=4&&s.mode[i])competent[s.mode[i]-1]++;
    return {competent,routed:t.slice(0,4),resourceCues:t.slice(4,8),obstacleRisk:t.slice(8,12),internalDistress:t[12],bodyStrain:t[13],cost:t[14],activeCycles:t[15],changedChoices:t[16],lastChoiceChanged:!!t[17],lastCueError:t[18],lastBaselineError:t[19],measuredCycles:t[20],sampledCells:t[21],connectedCenters:t[22],calibrationUpdates:t[23],calibratedCells:ids.filter(i=>k(g[i])===4&&s.gain[i]!==32).length};
  }
  function receptorRoutes(g,net,o,brain,isolation){
    const reached=new Set(),seen=new Set(),centers=[];
    if(isolation===4||!brain)return {reached,centers};
    const q=cnsRead(g,brain);if(!q.t[1])return {reached,centers};
    const eligible=i=>k(g[i])===4&&o.nut[i]>.25;
    for(const i of net.ids){
      if(!eligible(i)||q.level[i]<4||seen.has(i))continue;
      const cells=[i];seen.add(i);
      for(let z=0;z<cells.length;z++)for(const j of net.adj[cells[z]])if(eligible(j)&&q.level[j]>=4&&!seen.has(j)){seen.add(j);cells.push(j);}
      const roles=new Set(cells.flatMap(j=>net.adj[j]).filter(j=>k(g[j])!==4).map(j=>k(g[j])));
      if(cells.length<2||roles.size<2)continue;
      const connected=new Set(cells);let frontier=cells;
      for(let h=0;h<3;h++){const next=[];for(const j of frontier)for(const v of net.adj[j])if(eligible(v)&&!connected.has(v)){connected.add(v);next.push(v);}frontier=next;}
      for(const j of connected)reached.add(j);centers.push(connected);
    }
    return {reached,centers};
  }
  function receptorPlan(g,net,pos,o,p,raw,brain,isolation,richness,baseline,noise,tick,advance=true){
    const state=receptorRead(g,raw),prior=state.t.slice(),ids=net.ids,n=Math.max(1,ids.length),alerts=[],affinity=[],samples=[],routed=[0,0,0,0],sums=[0,0,0,0],weights=[0,0,0,0],risk=[0,0,0,0],centersUsed=new Set();
    const budget=Math.floor(Math.min(SENSE_COST,Math.max(0,(p.energy-.23)*.006))*10000)/10000;
    const empty={state,cues:baseline.slice(),baseline:baseline.slice(),risk,alerts,affinity,samples,cost:0,distress:0,strain:0,routed,hasInfluence:false};
    state.t=Array(24).fill(0);for(const j of [15,16,18,19,20,23])state.t[j]=prior[j];
    if(isolation===4||budget<.0001||!ids.some(i=>k(g[i])===4))return empty;
    const {reached,centers}=receptorRoutes(g,net,o,brain,isolation);
    const center=[0,1,2].map(a=>ids.reduce((v,i)=>v+(pos[i]?.[a]||0),0)/n),
      extent=Math.max(1,...ids.map(i=>Math.hypot(...center.map((v,a)=>(pos[i]?.[a]||0)-v))));
    const origin=[o.h[0],o.h[1],height(o)],damage=p.damage||[];
    let sampled=0,distress=0,strain=0;
    // Receptors sample a bounded world-space envelope around the organism's
    // moving center. Cell geometry and substrate coordinates use different scales.
    for(const i of ids){
      if(k(g[i])!==4){receptorReset(state,i);continue;}
      const ns=net.adj[i],ex=clamp(net.exposure[i]),nut=clamp(o.nut[i]),offset=center.map((v,a)=>((pos[i]?.[a]||0)-v)/extent),
        at=origin.map((v,a)=>clamp(v+.8*offset[a],-8,8));
      const localPressure=clamp(Math.max(net.pressure[i]||0,net.shapes[i]?.strain||0)),muscle=ns.filter(j=>k(g[j])===7),mot=muscle.length?Math.max(...muscle.map(j=>o.exc[j]||0),localPressure):0;
      const localStock=Math.max(clamp((.66-nut)/.66),...ns.map(j=>.75*clamp((.66-o.nut[j])/.66)));
      const localWaste=Math.max(clamp((o.waste[i]-.10)/.45),...ns.map(j=>.75*clamp((o.waste[j]-.10)/.45)),(damage[i]||0)/63*.7);
      const obstaclesHere=obstacles.map(([x,y,radius])=>{const delta=[x-at[0],y-at[1],-at[2]],distance=Math.hypot(...delta);return {delta,distance,hazard:clamp((radius+1.8-distance)/1.8)};});
      const hazard=Math.max(0,...obstaclesHere.map(q=>q.hazard));
      const localField=patchPositions.map((q,a)=>{const delta=q.map((v,z)=>v-at[z]),dist=Math.max(.001,Math.hypot(...delta)),dir=delta.map(v=>v/dist),alignment=Math.max(0,offset.reduce((v,x,z)=>v+x*dir[z],0)),attenuation=clamp(1-.055*dist,.20,1);return {a,dir,attenuation,weight:(.18+.82*alignment)*(.35+.65*ex),intensity:richness[a]*attenuation};});
      const gradient=Math.max(...localField.map(q=>q.intensity))-Math.min(...localField.map(q=>q.intensity));
      const demand=[(.12+.40*gradient+.32*(1-p.energy)+.35*(p.error||0))*ex,
        (.10+.55*localPressure+.85*hazard)*(.4+.6*ex),
        muscle.length?(.13+.48*mot+.28*clamp((o.h[3]||0)*3)+.25*localPressure)*Math.min(1,.52+.24*muscle.length):0,
        (.08+.65*Math.max(localStock,localWaste)+.25*Math.min(1,(damage[i]||0)/42))*(1-.55*ex)];
      const best=demand.indexOf(Math.max(...demand))+1,old=state.mode[i],oldDemand=old?demand[old-1]:0;
      if(advance){
        if(nut<.28||demand[best-1]<.09){state.level[i]=Math.max(0,state.level[i]-1);if(!state.level[i])receptorReset(state,i);}
        else if(!old){state.mode[i]=best;state.level[i]=1;}
        else if(best!==old&&demand[best-1]>oldDemand+.10){state.level[i]=Math.max(0,state.level[i]-2);if(!state.level[i]){receptorReset(state,i);state.mode[i]=best;state.level[i]=1;}}
        else if(oldDemand>.09)state.level[i]=Math.min(15,state.level[i]+1);
      }
      const mode=state.mode[i],level=state.level[i];if(!mode||level<4||nut<.28)continue;
      if((mode===1||mode===2)&&ex<.10)continue;
      if(mode===3&&!muscle.length)continue;
      // Charge actual sampling, even before a central pathway is established.
      const price=.0010/n;
      if(.0001+(sampled+1)*price>budget+1e-9)continue;
      sampled++;if(!reached.has(i))continue;
      routed[mode-1]++;const strength=(.45+.55*level/15)*(.50+.50*state.gain[i]/63);
      if(mode===1){
        const selected=localField.slice().sort((a,b)=>b.weight-a.weight||a.a-b.a).slice(0,2),observations={};
        for(const q of selected){
          // No direct access to external services; intensity is sampled in the
          // synthetic patch field and converted using known distance attenuation.
          const reading=clamp(q.intensity+(noise(i,601+q.a)-.5)*(.18-.11*state.gain[i]/63));
          const estimate=clamp(reading/q.attenuation),weight=q.weight*strength*q.attenuation*(p.skinIntake?.[i]??1);
          sums[q.a]+=estimate*weight;weights[q.a]+=weight;observations[q.a]=estimate;
        }
        samples.push({i,observations});
        alerts[i]=[localStock*.6,0,0];
      }else if(mode===2){
        for(const q of localField)for(const obstacle of obstaclesHere){
          const dot=q.dir.reduce((v,x,z)=>v+x*obstacle.delta[z]/Math.max(.001,obstacle.distance),0);
          risk[q.a]=Math.max(risk[q.a],clamp(dot)*obstacle.hazard*strength);
        }
        alerts[i]=[0,localPressure*.45,localPressure*strength];
      }else if(mode===3){const value=clamp((.7*localPressure+.3*mot)*strength);strain=Math.max(strain,value);alerts[i]=[0,value*.45,value];}
      else {const value=Math.max(localStock,localWaste)*strength;distress=Math.max(distress,value);alerts[i]=[localStock*strength,localWaste*strength,0];}
      affinity[i]=demand[mode-1]*strength;
    }
    for(let j=0;j<centers.length;j++)if([...centers[j]].some(i=>alerts[i]))centersUsed.add(j);
    const cues=baseline.map((v,j)=>weights[j]?clamp(v+(sums[j]/weights[j]-v)*Math.min(.45,.25*weights[j])):v);
    const cost=sampled?Math.min(budget,Math.ceil((.0001+sampled*.0010/n-1e-12)*10000)/10000):0;
    state.t=[...routed,...cues.map(r),...risk.map(r),r(distress),r(strain),cost,Math.min(1e7,prior[15]+(sampled?1:0)),prior[16],0,prior[18],prior[19],prior[20],sampled,centersUsed.size,prior[23]];
    return {...empty,state,cues,risk,alerts,affinity,samples,cost,distress,strain,routed,hasInfluence:routed.some(x=>x>0)};
  }
  function receptorLearn(plan,action,actual,changed){
    if(!plan)return;
    const t=plan.state.t;
    t[17]=changed?1:0;t[16]=Math.min(1e7,t[16]+t[17]);
    if(action===4||!plan.samples.some(q=>q.observations[action]!==undefined))return;
    t[18]=r(Math.abs(plan.cues[action]-actual));t[19]=r(Math.abs(plan.baseline[action]-actual));t[20]=Math.min(1e7,t[20]+1);
    for(const {i,observations} of plan.samples){
      if(observations[action]===undefined)continue;
      const error=Math.abs(observations[action]-actual),baseError=Math.abs(plan.baseline[action]-actual),old=plan.state.gain[i];
      // Reinforcement is limited to the resource actually encountered after
      // action selection. Do not train on unvisited sectors or phantom rewards.
      const change=error<=baseError&&error<.18?1:error>.18||error>baseError+.06?-1:0;
      plan.state.gain[i]=cmInt(old+change,63);if(change&&plan.state.gain[i]!==old)t[23]=Math.min(1e7,t[23]+1);
    }
  }
  const receptors=Object.freeze({read:receptorRead,pack:receptorPack,inspect:receptorInspect,plan:receptorPlan,learn:receptorLearn,reset:receptorReset,routes:receptorRoutes});
  // Surface tissue is a reversible, matter-paid overlay on existing cells.
  // An exposed cell can coat itself; actual contacting exposed neighbors form
  // stronger junctions. No prescribed shell geometry or additional cell pool.
  const SKIN_COST=.0012,SKIN_UNIT=.004,SKIN_REPAIR=.002;
  function skinRead(g,raw){
    const ids=M.ids(g),level=[],thickness=[],integrity=[],ok=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===3*ids.length&&/^[A-Za-z0-9_-]+$/.test(raw.c);
    ids.forEach((i,j)=>{level[i]=ok?cmInt(A.indexOf(raw.c[j*3]),15):0;thickness[i]=ok?cmInt(A.indexOf(raw.c[j*3+1]),7):0;integrity[i]=thickness[i]&&ok?cmInt(A.indexOf(raw.c[j*3+2]),15):0;});
    const a=ok&&Array.isArray(raw.t)&&raw.t.length===13?raw.t:[];
    return {level,thickness,integrity,t:[cmInt(a[0],5000),cmInt(a[1],5000),cmInt(a[2],5000),r(finite(a[3],0,.12)),r(finite(a[4],0,SKIN_COST)),...Array.from({length:5},(_,j)=>r(finite(a[5+j],0,1000))),cmInt(a[10]),cmInt(a[11]),cmInt(a[12])]};
  }
  function skinPack(g,s){return {v:1,c:M.ids(g).map(i=>A[cmInt(s.level[i],15)]+A[cmInt(s.thickness[i],7)]+A[cmInt(s.integrity[i],15)]).join(""),t:s.t.slice()};}
  function skinReset(s,i){if(s)s.level[i]=s.thickness[i]=s.integrity[i]=0;}
  function skinGates(g,net,o,s){
    const seal=[],intake=[],outlet=[],protection=[],pore=[];
    for(const i of net.ids){
      const ex=net.exposure[i]||0,base=ex>.17?s.thickness[i]/7*s.integrity[i]/15:0;
      // Local deficit opens nutrient pores; accumulated waste opens
      // excretory pores. Specialized metabolic, sensory and repair surfaces
      // preserve useful exchange even when fortified.
      const nutrientNeed=clamp((.68-o.nut[i])/.68),wasteNeed=clamp((o.waste[i]-.08)/.35);
      const port=[2,4,5].includes(k(g[i]))?.6:.32;
      pore[i]=clamp(port+.60*Math.max(nutrientNeed,wasteNeed));seal[i]=base;
      intake[i]=1-.22*base*(1-Math.max(port,nutrientNeed));
      outlet[i]=1-.18*base*(1-Math.max(port,wasteNeed));
    }
    for(const i of net.ids){
      const peers=net.adj[i].filter(j=>seal[j]>.04),junction=peers.length?Math.max(...peers.map(j=>Math.min(seal[i],seal[j]))):0;
      protection[i]=clamp((.65*seal[i]+.25*junction)*(1-.20*pore[i]),0,.80);
    }
    return {seal,intake,outlet,protection,pore};
  }
  function skinInspect(g,net,o,raw){
    const s=skinRead(g,raw),t=s.t,ids=net.ids,surface=ids.filter(i=>net.exposure[i]>.17),gates=skinGates(g,net,o,s),coated=surface.filter(i=>gates.seal[i]>.03),marked=new Set(coated),seen=new Set();let links=0,groups=0,largest=0;
    for(const i of coated){for(const j of net.adj[i])if(j>i&&marked.has(j))links++;if(seen.has(i))continue;const cells=[i];seen.add(i);for(let z=0;z<cells.length;z++)for(const j of net.adj[cells[z]])if(marked.has(j)&&!seen.has(j)){seen.add(j);cells.push(j);}if(cells.length>=3)groups++;largest=Math.max(largest,cells.length);}
    const weight=surface.reduce((v,i)=>v+net.exposure[i],0);
    return {surfaceCells:surface.length,competentCells:surface.filter(i=>s.level[i]>=4).length,coatedCells:coated.length,junctions:links,groups,largestGroup:largest,coverage:r(coated.reduce((v,i)=>v+net.exposure[i],0)/Math.max(.001,weight)),
      meanThickness:r(coated.reduce((v,i)=>v+s.thickness[i]/7,0)/Math.max(1,coated.length)),meanIntegrity:r(coated.reduce((v,i)=>v+s.integrity[i]/15,0)/Math.max(1,coated.length)),meanPermeability:r(surface.reduce((v,i)=>v+gates.intake[i],0)/Math.max(1,surface.length)),meanWastePermeability:r(surface.reduce((v,i)=>v+gates.outlet[i],0)/Math.max(1,surface.length)),reinforcedCells:coated.filter(i=>s.thickness[i]>=4).length,woundedCells:coated.filter(i=>s.integrity[i]<12).length,
      deposited:t[0],repaired:t[1],shed:t[2],matterUsed:t[3],cost:t[4],wearLoss:t[5],wearPrevented:t[6],intakeRestricted:t[7],clearanceRestricted:t[8],substrateUsed:t[9],activeCycles:t[10],lifetimeDeposits:t[11],lifetimeRepairs:t[12]};
  }
  function skinPlan(g,net,o,p,raw,material,loads,isolation,enabled=true,continuous=false){
    const state=skinRead(g,raw),prior=state.t.slice(),ids=net.ids,affinity=[],work=[],budget=Math.max(0,Math.min(continuous ? .10 : .12,material,(p.energy-.40)*.35));
    state.t.fill(0);for(const j of [10,11,12])state.t[j]=prior[j];
    if(!enabled||isolation||ids.length<4)return {state,affinity,work,cost:0,matter:0,gates:null,enabled:false};
    const requests=[];
    for(const i of ids){
      const ex=net.exposure[i]||0,ns=net.adj[i],nut=o.nut[i]||0,load=clamp(loads?.[i]||net.pressure[i]||0);
      const demand=ex*(.16+.68*load+.18*(1-nut)),old=state.level[i];
      const viable=ex>.17&&nut>.40&&p.energy>.40;
      state.level[i]=viable&&demand>.09?Math.min(15,old+1):Math.max(0,old-1);
      if(ex<.12&&state.thickness[i]){state.thickness[i]--;if(!state.thickness[i])state.integrity[i]=0;state.t[2]++;continue;}
      if(!viable||state.level[i]<4)continue;
      const neighbors=ns.filter(j=>net.exposure[j]>.17&&state.thickness[j]>0),repair=(k(g[i])===5?1:0)+ns.filter(j=>k(g[j])===5&&o.nut[j]>.44).length;
      const target=Math.max(1,Math.min(7,Math.ceil(1+5*load+1.2*ex)));
      if(state.thickness[i]&&state.integrity[i]<12&&repair)requests.push({i,repair:true,priority:2+(15-state.integrity[i])/15+load,price:SKIN_REPAIR});
      // Paid repairs take precedence. Favor uncovered sites with existing junctions before adding depth.
      else if(state.thickness[i]<target&&(state.thickness[i]===0||state.integrity[i]>=12))requests.push({i,repair:false,priority:(continuous&&!state.thickness[i]?1.5+.1*Math.min(3,neighbors.length):0)+demand+.12*Math.min(3,neighbors.length)+.08*state.level[i]/15,price:SKIN_UNIT});
      // Coating benefits are tied to actual exposure, not the cell's slot or role.
      affinity[i]=clamp(demand);
    }
    let used=0;
    for(const q of requests.sort((a,b)=>b.priority-a.priority||a.i-b.i)){
      if(used+q.price>budget+1e-9)continue;
      if(q.repair){state.integrity[q.i]=Math.min(15,state.integrity[q.i]+4);state.t[1]++;}
      else{state.thickness[q.i]++;state.integrity[q.i]=15;state.t[0]++;}
      used+=q.price;work[q.i]=(work[q.i]||0)+q.price*.8;
    }
    const cost=used>0?Math.min(SKIN_COST,Math.ceil((used*.010-1e-12)*10000)/10000):0;
    state.t[3]=r(used);state.t[4]=cost;state.t[11]=Math.min(1e7,prior[11]+state.t[0]);state.t[12]=Math.min(1e7,prior[12]+state.t[1]);
    return {state,affinity,work,cost,matter:r(used),gates:skinGates(g,net,o,state),enabled:true};
  }
  function skinFinish(g,net,o,flow,plan,loads,action,locomotion,isolation){
    if(!plan||isolation||net.ids.length<4)return plan;
    const s=plan.state,t=s.t,gates=plan.enabled?skinGates(g,net,o,s):null;
    let loss=0,prevented=0,used=0;
    // Boundary wear represents mechanical work dissipated at exposed cells;
    // nutrient stock is converted to modeled waste, never added or removed
    // silently. An identical unprotected arm has the same exposure mechanism.
    for(const i of net.ids){
      const substrate=Math.min(flow.nut[i],plan.work[i]||0);flow.nut[i]-=substrate;used+=substrate;
      const ex=net.exposure[i]||0,pressure=Math.max(net.pressure[i]||0,net.shapes[i]?.strain||0),load=clamp(Math.max(loads?.[i]||0,pressure));
      const motion=action===4&&!locomotion?.spontaneous?0:clamp((locomotion?.attempted||0)*3),stress=clamp(.68*load+.32*motion);
      const wear=Math.min(flow.nut[i],Math.max(0,1-flow.waste[i]),.014*ex*clamp((stress-.16)/.84));
      const shield=gates?.protection[i]||0,actual=wear*(1-shield);
      flow.nut[i]-=actual;flow.waste[i]+=actual;loss+=actual;prevented+=wear-actual;
      if(plan.enabled&&s.thickness[i]&&stress>.58&&wear>.001){s.integrity[i]=Math.max(0,s.integrity[i]-(stress>.85?2:1));if(!s.integrity[i]){s.thickness[i]--;s.integrity[i]=s.thickness[i]?8:0;t[2]++;}}
    }
    t[5]=r(loss);t[6]=r(prevented);t[7]=r(flow.skinRestrictedIntake||0);t[8]=r(flow.skinRestrictedClearance||0);t[9]=r(used);
    if(plan.enabled&&(t[0]||t[1]||prevented>0))t[10]=Math.min(1e7,t[10]+1);
    return plan;
  }
  const skin=Object.freeze({read:skinRead,pack:skinPack,inspect:skinInspect,plan:skinPlan,finish:skinFinish,gates:skinGates,reset:skinReset});
  // Adaptive extracellular matrix, not programmed joints. Three compact six-bit
  // counters per cell encode repeated local demand and paid matrix thickness.
  const CONNECTIVE_LABELS=["Ligament-like","Tendon-like","Cartilage-like"], CONNECTIVE_UNIT=.004, CONNECTIVE_CAP=.06;
  function connectiveRead(g,raw){
    const ids=M.ids(g),level=[[],[],[]],density=[[],[],[]],valid=raw?.v===1&&typeof raw.c==="string"&&raw.c.length===3*ids.length&&/^[A-Za-z0-9_-]+$/.test(raw.c);
    ids.forEach((i,j)=>{for(let h=0;h<3;h++){const v=valid?A.indexOf(raw.c[j*3+h]):0;level[h][i]=v>>3;density[h][i]=v&7;}});
    const a=valid&&Array.isArray(raw.t)&&raw.t.length===13?raw.t:[];
    return {level,density,t:[cmInt(a[0],5000),cmInt(a[1],10000),r(finite(a[2],0,CONNECTIVE_CAP)),r(finite(a[3],0,.0006)),cmInt(a[4]),cmInt(a[5]),cmInt(a[6],500000),...Array.from({length:6},(_,j)=>r(finite(a[7+j],0,2)))]};
  }
  function connectivePack(g,s){return {v:1,c:M.ids(g).map(i=>[0,1,2].map(h=>A[(cmInt(s.level[h][i],7)<<3)|cmInt(s.density[h][i],7)]).join("")).join(""),t:s.t.slice()};}
  function connectiveReset(s,i){for(let h=0;h<3;h++)s.level[h][i]=s.density[h][i]=0;}
  const connectiveKey=M.pairKey;
  function connectiveContacts(g,p,net,o,prepared=null){
    const edges=[],roles=g.map(k),motors=[];
    for(const i of net.ids)if(roles[i]===7)motors[i]=prepared?.active?.[i]??o.exc[i]??0;
    // A repair cell can bridge an actual support/muscle pair, but isolated
    // cells and arbitrary coordinates cannot create virtual attachments.
    const bridge=[],bridgeMotor=[];for(const i of net.ids)if(roles[i]===5){bridge[i]=net.adj[i].some(j=>roles[j]===6)&&net.adj[i].some(j=>roles[j]===7);if(bridge[i])bridgeMotor[i]=Math.max(0,...net.adj[i].map(j=>motors[j]||0));}
    for(const i of net.ids)for(const j of net.adj[i])if(j>i){
      const a=roles[i],b=roles[j],support=a===6||b===6,lig=a===6&&b===6||support&&(a===5||b===5),
        tendon=support&&(a===7||b===7)||bridge[i]&&[6,7].includes(b)||bridge[j]&&[6,7].includes(a),
        cartilage=support&&[5,6,7].includes(a)&&[5,6,7].includes(b);
      if(!lig&&!tendon&&!cartilage)continue;
      const d=M.dist(p[i],p[j]),rest=M.radius(g[i])+M.radius(g[j])-.025,tension=clamp((d-rest)/.27),compression=clamp((rest-d)/.22);
      const motor=Math.max(motors[i]||0,motors[j]||0,bridgeMotor[i]||0,bridgeMotor[j]||0),
        load=clamp(((prepared?.load?.[i]??net.pressure[i])+(prepared?.load?.[j]??net.pressure[j]))/2);
      const eligible=[!!lig,!!tendon,!!cartilage],demand=[lig?clamp(tension*(.65+.35*load)):0,tendon?clamp(motor*(.55+.45*tension)):0,cartilage?clamp(compression*(.75+.25*load)):0];
      edges.push({i,j,key:connectiveKey(i,j),eligible,demand,rest,tension,compression,tensionFraction:clamp((d-rest)/rest),compressionFraction:clamp((rest-d)/rest)});
    }
    return edges;
  }
  function connectiveLinks(g,p,net,o,s,prepared=null,edges=connectiveContacts(g,p,net,o,prepared)){
    const links=new Map();
    for(const e of edges){const values=e.eligible.map((ok,h)=>ok?Math.min(s.density[h][e.i]||0,s.density[h][e.j]||0)/7:0);if(values.some(v=>v>0))links.set(e.key,{...e,values});}
    return {edges,links};
  }
  function connectivePlan(g,p,net,o,prepared,phys,raw,material,isolation,t,enabled=true){
    const state=connectiveRead(g,raw),prior=state.t.slice(),ids=net.ids;state.t.fill(0);state.t[4]=prior[4];state.t[5]=prior[5];
    if(!enabled||isolation||ids.length<3)return {state,links:new Map(),measureLinks:new Map(),matter:0,cost:0,enabled:false};
    const edges=connectiveContacts(g,p,net,o,prepared),demand=[[],[],[]],supported=[[],[],[]],work=[],deposited=new Set();
    for(const e of edges)for(let h=0;h<3;h++)if(e.eligible[h])for(const i of [e.i,e.j]){supported[h][i]=true;demand[h][i]=Math.max(demand[h][i]||0,e.demand[h]);}
    const viable=i=>phys.energy>.44&&o.nut[i]>.42;
    for(let h=0;h<3;h++)for(const i of ids){
      const need=demand[h][i]||0,old=state.level[h][i];
      state.level[h][i]=viable(i)&&need>.09?Math.min(7,old+1):Math.max(0,old-1);
      // Reinforcement remodels rather than accumulating endlessly. Stable
      // connections retain matrix longer; absent contacts shed it faster.
      if(state.density[h][i]&&state.level[h][i]===0&&(!supported[h][i]||t%6===i%6)){state.density[h][i]--;state.t[1]++;}
    }
    const requests=[[],[],[]];
    for(const e of edges)for(let h=0;h<3;h++)if(e.eligible[h]&&e.demand[h]>.09&&[e.i,e.j].every(i=>viable(i)&&state.level[h][i]>=4)){
      const target=Math.min(7,Math.ceil(1+6*e.demand[h]));requests[h].push({e,h,target,priority:e.demand[h]+.02*Math.min(state.level[h][e.i],state.level[h][e.j])});
    }
    let spent=0;const budget=Math.max(0,Math.min(CONNECTIVE_CAP,material,(phys.energy-.44)*.20)),cursor=[0,0,0];
    // Round-robin among *eligible* needs prevents a large compression field
    // monopolizing material. Each queue still orders by measured local demand;
    // unused capacity goes to other requests, not predetermined body regions.
    requests.forEach(q=>q.sort((a,b)=>b.priority-a.priority||a.e.key-b.e.key));
    let progress=true;while(progress&&spent+CONNECTIVE_UNIT<=budget+1e-9){progress=false;
      for(let offset=0;offset<3;offset++){const h=(t+offset)%3;
        while(cursor[h]<requests[h].length){const {e,target}=requests[h][cursor[h]++];
          const ends=[e.i,e.j].filter(i=>state.density[h][i]<target&&!deposited.has(h*8192+i));
          if(!ends.length||spent+ends.length*CONNECTIVE_UNIT>budget+1e-9)continue;
          for(const i of ends){state.density[h][i]++;deposited.add(h*8192+i);work[i]=(work[i]||0)+CONNECTIVE_UNIT*.6;spent+=CONNECTIVE_UNIT;}
          progress=true;break;
        }
      }
    }
    const cost=spent?Math.min(.0006,Math.ceil((spent*.01-1e-12)*1e4)/1e4):0;
    // Density changed during deposition, but geometry, excitation and
    // eligibility did not. Re-price links from this plan's contact list.
    const measureLinks=connectiveLinks(g,p,net,o,state,prepared,edges).links;
    state.t[0]=deposited.size;state.t[2]=r(spent);state.t[3]=cost;state.t[5]=Math.min(1e7,prior[5]+deposited.size);
    return {state,links:measureLinks,measureLinks,work,depositedUnits:deposited,matter:r(spent),cost,enabled:true};
  }
  function connectiveFinish(g,p,net,flow,plan){
    if(!plan.enabled)return;
    for(const i of net.ids){const use=Math.min(flow.nut[i],plan.work[i]||0);flow.nut[i]-=use;}
    const {state,measureLinks}=plan,a=[0,0,0],b=[0,0,0],count=[0,0,0];
    for(const e of measureLinks.values()){
      const d=M.dist(p[e.i],p[e.j]);if(!net.adj[e.i].includes(e.j))state.t[6]++;
      for(let h=0;h<3;h++)if(e.values[h]>0){a[h]+=h===2?e.compressionFraction:e.tensionFraction;b[h]+=h===2?clamp((e.rest-d)/e.rest):clamp((d-e.rest)/e.rest);count[h]++;}
    }
    for(let h=0;h<3;h++){state.t[7+h]=r(a[h]/Math.max(1,count[h]));state.t[10+h]=r(b[h]/Math.max(1,count[h]));}
    if(measureLinks.size||state.t[0])state.t[4]=Math.min(1e7,state.t[4]+1);
  }
  function connectiveInspect(g,p,net,o,raw){
    const s=connectiveRead(g,raw),{edges,links}=connectiveLinks(g,p,net,o,s),cells=[0,0,0],competent=[0,0,0],candidate=[0,0,0],counts=[0,0,0],mean=[0,0,0],load=[0,0,0];
    for(const e of edges)for(let h=0;h<3;h++)if(e.eligible[h])candidate[h]++;
    for(let h=0;h<3;h++)for(const i of net.ids){if(s.density[h][i])cells[h]++;if(s.level[h][i]>=4)competent[h]++;}
    for(const e of links.values())for(let h=0;h<3;h++)if(e.values[h]){counts[h]++;mean[h]+=e.values[h];load[h]+=h===2?e.compressionFraction:e.tensionFraction;}
    return {labels:CONNECTIVE_LABELS.slice(),cells,competent,candidateLinks:candidate,links:counts,meanDensity:mean.map((v,h)=>r(v/Math.max(1,counts[h]))),meanStrain:load.map((v,h)=>r(v/Math.max(1,counts[h]))),deposited:s.t[0],shed:s.t[1],matterUsed:s.t[2],cost:s.t[3],activeCycles:s.t[4],lifetimeDeposits:s.t[5],lostLinks:s.t[6],beforeStrain:s.t.slice(7,10),afterStrain:s.t.slice(10,13)};
  }
  const connective=Object.freeze({read:connectiveRead,pack:connectivePack,reset:connectiveReset,plan:connectivePlan,finish:connectiveFinish,inspect:connectiveInspect,links:connectiveLinks,key:connectiveKey});
  // R46 clone-only contextual developmental memory. A bounded recent episode
  // buffer replaces unbounded logs and is used only for selecting research
  // candidates, never for modifying the ordinary physiology or safety gate.
  const MEMORY_CAP=32,MEMORY_TTL=64;
  const memoryModes=["materialRecord","materialRecall","materialExplore","profileRecord","profileRecall","profileExplore"];
  const memoryOutcomes=["expense","function","material","horizon","noLoad","provisional","confirmed","unconfirmed","immediate"];
  function memoryRead(raw,mode,t){
    const valid=raw?.v===1&&raw.mode===mode;
    const entries=(valid&&Array.isArray(raw.entries)?raw.entries.slice(-MEMORY_CAP*2):[]).filter(e=>Array.isArray(e)&&e.length===6&&Number.isSafeInteger(e[0])&&e[0]<=t&&t-e[0]<=MEMORY_TTL&&typeof e[1]==="string"&&e[1].length<=128&&Number.isInteger(e[2])&&e[2]>=0&&e[2]<19597152&&memoryOutcomes.includes(e[3])&&Number.isInteger(e[4])&&e[4]>=0&&e[4]<=8&&typeof e[5]==="string"&&e[5].length<=128).slice(-MEMORY_CAP).map(e=>e.slice());
    return {entries,prior:valid?raw:{}};
  }
  const memoryBand=(value,step,max=9)=>Math.min(max,Math.max(0,Math.floor((Number.isFinite(value)?value:0)/step)));
  function memoryContext(g,net,phys,need,action,env){
    const stage=net.ids.length<350?0:net.ids.length<650?1:2;
    // Existing state only: developmental size, metabolic safety margin,
    // habitat stress, resource cue, locomotor action and intrinsic pressure.
    // Broad contexts intentionally exclude a global time or fixed anatomy.
    return [env==="stable"?"s":"x",stage,memoryBand(phys.energy,.20),memoryBand(phys.reserve,.17),memoryBand(phys.habitat?.pressure,.25),memoryBand(need,.34),action].join(".");
  }
  function memorySignature(kind,row,ctx,net){
    const pair=row.roles.slice().sort((a,b)=>a-b).join(""),degree=memoryBand((net.adj[row.i].length+net.adj[row.j].length)/2,8);
    const local=kind==="profile"?[row.option,memoryBand(row.load,.08),memoryBand(row.tension+row.compression,.85)]:[row.h,memoryBand(row.demand,.25),memoryBand(row.before,2),row.moves.map(x=>x.from).sort().join("")];
    // Exact key also includes local contact size/density, so reused cell
    // indices or substantially changed neighborhoods don't inherit blindly.
    const group=[kind==="profile"?"p":"m",ctx,pair,degree,...local].join(".");
    const exact=[group,net.adj[row.i].length,net.adj[row.j].length,row.i,row.j].join(".");
    return {group,exact,key:row.key};
  }
  function memoryChoose(rows,start,kind,memory,net){
    const normal=rows[start],base={considered:0,deferred:0,revisited:0,alternative:0,preferred:0,suppressed:0,exactHits:0,groupHits:0,signature:null};
    if(!normal||!memory||!memoryModes.includes(memory.mode))return {row:normal,meta:base};
    const {entries}=memoryRead(memory.raw,memory.mode,memory.tick),recall=!memory.mode.endsWith("Record"),explore=memory.mode.endsWith("Explore");
    const describe=row=>memorySignature(kind,row,memory.context,net);
    if(!recall)return {row:normal,meta:{...base,signature:describe(normal)}};
    const oldest=memory.tick-24,probe=memory.tick%7===0,failed=e=>["expense","function","material","horizon","noLoad"].includes(e[3]);
    function evaluate(row){
      const sig=describe(row),same=entries.filter(e=>e[5]===sig.exact),last=same[same.length-1],confirmed=last?.[3]==="confirmed",directPass=["confirmed","provisional","immediate"].includes(last?.[3]);
      const exact=!!(last&&failed(last)&&memory.tick-last[0]<=16);
      // Transfer only repeated no-load-relief evidence across distinct
      // contacts. Expense/functional failures are never generalized.
      const group=kind==="profile"&&new Set(entries.filter(e=>e[0]>=oldest&&e[1]===sig.group&&e[3]==="noLoad").map(e=>e[2])).size>=2;
      base.considered++;base.exactHits+=exact?1:0;base.groupHits+=group?1:0;
      return {row,sig,blocked:!directPass&&(exact||group),confirmed};
    }
    const first=evaluate(normal);
    if(!first.blocked){
      // Only confirmed later actual outcomes may give a different candidate
      // preference. Re-probe the ordinary proposal periodically.
      if(!probe&&!first.confirmed&&entries.some(e=>e[3]==="confirmed")){
        for(let z=1;z<rows.length;z++){
          const pick=evaluate(rows[(start+z)%rows.length]);
          if(pick.confirmed&&!pick.blocked)return {row:pick.row,meta:{...base,preferred:1,alternative:1,signature:pick.sig}};
        }
      }
      return {row:normal,meta:{...base,signature:first.sig}};
    }
    if(probe)return {row:normal,meta:{...base,revisited:1,signature:first.sig}};
    base.deferred++;
    if(!explore&&!entries.some(e=>e[3]==="confirmed"))return {row:null,meta:{...base,suppressed:1,signature:first.sig}};
    // Conservative recall continues the ordinary cycle unless an actually
    // confirmed alternative exists. Explore may try a novel feasible one.
    // Both re-probe periodically and never exceed one actual trial per cycle.
    let next=null;
    for(let z=1;z<rows.length;z++){
      const pick=evaluate(rows[(start+z)%rows.length]);
      if(pick.blocked){base.deferred++;continue;}
      if((explore||pick.confirmed)&&(!next||pick.confirmed&&!next.confirmed))next=pick;
      if(next.confirmed)break;
    }
    if(next)return {row:next.row,meta:{...base,alternative:1,signature:next.sig}};
    return {row:null,meta:{...base,suppressed:1,signature:first.sig}};
  }
  // Two independent fixed-width diagnostic digests. The forecast already
  // checked complete states, not hashes; the digest only verifies whether the
  // later real cloned trajectory recurs without storing full body snapshots.
  function memoryDigest(value){
    const s=JSON.stringify(value);let a=2166136261,b=0x9e3779b9;
    for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b+c,0x85ebca6b);b^=b>>>13;}
    return (a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0");
  }
  function memoryStateDigest(s){
    const {developmentMemoryLab,differentiationLab,lastCycleAt,...live}=s.live,{updatedAt,live:unused,...state}=s;
    return memoryDigest({...state,live});
  }
  function memoryCheckpoint(candidate,control){
    return [candidate.tick,candidate.live.lastChoice,candidate.live.challenge,memoryStateDigest(candidate),control.live.lastCost,control.energy,control.live.reserve,control.live.lastHarvest,control.live.nav.distance];
  }
  function memoryOutcome(raw,mode,t,meta,result,chosen,{eligible=true,env="stable",dormant=false,thinking=false}={}){
    const {entries,prior}=memoryRead(raw,mode,t),add=(k,v)=>Math.min(1e9,(Number.isFinite(prior[k])?prior[k]:0)+v);
    const push=(sig,out,checked=0)=>{if(sig&&typeof sig.group==="string"&&typeof sig.exact==="string"&&Number.isInteger(sig.key))entries.push([t,sig.group,sig.key,out,checked,sig.exact]);};
    const old=prior.pending,trace=old?.trace,matched=result?.gate==="pass";
    const validTrace=Array.isArray(trace)&&trace.length===8&&trace.every(e=>Array.isArray(e)&&e.length===9&&Number.isSafeInteger(e[0])&&typeof e[3]==="string"&&/^[a-f0-9]{16}$/.test(e[3]));
    let pending=old&&validTrace&&old.signature&&typeof old.signature.exact==="string"&&old.signature.exact.length<=128?old:null,confirm=0,unconfirmed=0,followups=0;
    if(pending){
      const at=trace.find(e=>e[0]===t);
      // Another actual anatomical trial overlaps the forecast, or the
      // user's environment/action changed: no causal attribution.
      if(!at||matched||dormant||thinking||env!=="stable"||chosen.live.lastChoice!==at[1]||chosen.live.challenge!==at[2]||memoryStateDigest(chosen)!==at[3]){
        push(pending.signature,"unconfirmed",pending.index||0);pending=null;unconfirmed=1;
      }else{
        followups=1;
        if(t===trace[trace.length-1][0]){push(pending.signature,"confirmed",trace.length);pending=null;confirm=1;}
        else pending={...pending,index:(pending.index||0)+1};
      }
    }
    const sig=meta?.signature;
    let recorded=0,provisional=0,immediate=0,noLoad=0;
    if(result?.gate&&sig){
      const out=matched?Array.isArray(result.trace)&&result.trace.length===8?"provisional":"immediate":result.reason==="noLoad"?"noLoad":result.gate;
      if(memoryOutcomes.includes(out)){push(sig,out,result.horizonCycles||0);recorded=1;}
      if(out==="provisional"){pending={signature:sig,trace:result.trace,index:0};provisional=1;}
      if(out==="immediate")immediate=1;
      if(out==="noLoad")noLoad=1;
    }
    return {v:1,mode,entries:entries.slice(-MEMORY_CAP),pending,cycles:add("cycles",eligible?1:0),recorded:add("recorded",recorded),noLoad:add("noLoad",noLoad),considered:add("considered",meta?.considered||0),exactHits:add("exactHits",meta?.exactHits||0),groupHits:add("groupHits",meta?.groupHits||0),deferred:add("deferred",meta?.deferred||0),revisited:add("revisited",meta?.revisited||0),alternatives:add("alternatives",meta?.alternative||0),preferred:add("preferred",meta?.preferred||0),suppressed:add("suppressed",meta?.suppressed||0),provisional:add("provisional",provisional),immediate:add("immediate",immediate),confirmed:add("confirmed",confirm),unconfirmed:add("unconfirmed",unconfirmed),followups:add("followups",followups)};
  }
  const developmentalMemory=Object.freeze({modes:Object.freeze(memoryModes.slice()),context:memoryContext,signature:memorySignature,choose:memoryChoose,read:memoryRead,outcome:memoryOutcome,digest:memoryStateDigest,checkpoint:memoryCheckpoint,capacity:MEMORY_CAP,ttl:MEMORY_TTL});
  // R45: mechanobiological differentiation of actual paid ECM. Reassign at
  // most two existing units to a persistent local load demand. A recent
  // ordinary deposition can be redirected at identical per-cell work; older
  // material conversion is explicitly charged separately. A donor must be
  // redundant at EVERY existing compatible contact, not just the target.
  // The ordinary solver consumes the resulting real linkage coefficients.
  const DIFFERENTIATION_MODES=["observe","renewal","adaptive","recycle","isofunctional","horizon"];
  function differentiationPlan(g,p,net,o,prepared,phys,plan,prior,mode,t,need,developmentMemory=null){
    const evidence={eligible:0,proposals:0,renewal:0,recycle:0,applied:false,trial:null};
    if(!DIFFERENTIATION_MODES.includes(mode)||!plan?.enabled||!plan.work||!prepared.work||need<.08||phys.energy<.60||phys.reserve<.085||phys.fatigue>.36)return evidence;
    const {state}=plan,edges=connectiveContacts(g,p,net,o,prepared),maxAdjacent=[[],[],[]],maxDemand=[[],[],[]];
    const motor=new Set(prepared.paths?.integrated||[]),viable=[],nearMotor=[];
    for(const i of net.ids){
      viable[i]=[5,6,7].includes(k(g[i]))&&(o.nut[i]||0)>=.80&&(o.waste[i]||0)<.13&&net.adj[i].length>=3;
      nearMotor[i]=(motor.has(i)&&(prepared.active[i]||0)>.01)||net.adj[i].some(j=>motor.has(j)&&(prepared.active[j]||0)>.01);
    }
    for(const e of edges)for(let h=0;h<3;h++)if(e.eligible[h])for(const [i,j] of [[e.i,e.j],[e.j,e.i]]){
      maxAdjacent[h][i]=Math.max(maxAdjacent[h][i]||0,state.density[h][j]||0);
      maxDemand[h][i]=Math.max(maxDemand[h][i]||0,e.demand[h]);
    }
    const allowRecycle=["observe","recycle","isofunctional"].includes(mode),old=prior?.mode===mode?prior:{},q=[0,1,2].map(h=>finite(old.q?.[h],-1,1,0)),trials=[0,1,2].map(h=>cmInt(old.trials?.[h],255));
    const best=[];
    function donor(i,h,demand){
      let selected=null;
      for(let from=0;from<3;from++)if(from!==h&&state.density[from][i]>=2&&state.density[from][i]>Math.min(7,maxAdjacent[from][i]||0)){
        const paid=plan.depositedUnits?.has(from*8192+i)||false,low=maxDemand[from][i]||0;
        // Avoid repurposing an actively demanded reservoir or starving its
        // own future renewal. The missing unit was not needed for any link.
        if((!paid&&!allowRecycle)||(!paid&&demand<low+.035))continue;
        const score=(paid?2:0)+demand-low+.01*(state.density[from][i]-(maxAdjacent[from][i]||0));
        if(!selected||score>selected.score)selected={i,from,to:h,paid,score};
      }
      return selected;
    }
    for(const e of edges){
      const {i,j}=e;
      if(!viable[i]||!viable[j]||!(nearMotor[i]||nearMotor[j]))continue;
      for(let h=0;h<3;h++){
        const demand=e.demand[h],a=state.density[h][i]||0,b=state.density[h][j]||0,min=Math.min(a,b);
        if(!e.eligible[h]||min>=7||demand<=.13||state.level[h][i]<4||state.level[h][j]<4||min>=Math.ceil(1+6*demand))continue;
        evidence.eligible++;
        const ends=[i,j].filter(x=>(state.density[h][x]||0)===min),moves=ends.map(x=>donor(x,h,demand));
        if(moves.some(x=>!x))continue;
        const fresh=moves.filter(x=>x.paid).length,recycled=moves.length-fresh;
        if(recycled&&mode==="renewal")continue;
        evidence.proposals++;evidence.renewal+=fresh;evidence.recycle+=recycled;
        // Learning selects among real load-supported mechanical roles, never
        // a target anatomy. No reinforcement for predicted gain alone.
        const learned=["adaptive","recycle","isofunctional","horizon"].includes(mode)?q[h]+.035/Math.sqrt(1+trials[h]):0;
        const score=need*demand*(1+.1*(7-min))+.06*learned+.02*fresh-.025*recycled;
        const row={key:e.key,i,j,h,roles:[k(g[i]),k(g[j])],demand:r(demand),before:min,after:min+1,moves,fresh,recycled,score};
        if(best.length<12||score>best[best.length-1].score){best.push(row);best.sort((a,b)=>b.score-a.score||a.key-b.key||a.h-b.h);if(best.length>12)best.pop();}
      }
    }
    if(!best.length||mode==="observe")return evidence;
    const selected=developmentMemory?developmentalMemory.choose(best,0,"material",developmentMemory,net):{row:best[0]},chosen=selected.row;
    if(selected.meta)evidence.developmentMemory=selected.meta;
    if(!chosen)return evidence;
    const density=state.density.map(a=>a.slice()),replacement={...state,density};
    for(const {i,from,to} of chosen.moves){density[from][i]--;density[to][i]++;}
    const links=connectiveLinks(g,p,net,o,replacement,prepared).links;
    for(const [key,base] of plan.links)if(base.values.some((x,h)=>(links.get(key)?.values[h]||0)<x))return evidence;
    if((links.get(chosen.key)?.values[chosen.h]||0)!==chosen.after/7)return evidence;
    // One unit of pre-existing matrix conversion requires the same local
    // nutrient work and rounded expense as an ordinary paid deposition.
    // No new matter is synthesized; if the full matched cycle costs more it
    // will be vetoed. Fresh redirection uses the already-paid work.
    const fee=chosen.recycled?Math.ceil((chosen.recycled*CONNECTIVE_UNIT*.01-1e-12)*1e4)/1e4:0;
    plan.state=replacement;plan.links=links;plan.measureLinks=links;
    for(const x of chosen.moves)if(!x.paid)plan.work[x.i]=(plan.work[x.i]||0)+CONNECTIVE_UNIT*.6;
    evidence.applied=true;evidence.trial={...chosen,fee,addedCoefficient:r((chosen.h===0?1.6:chosen.h===1?1.35:1.8)/7)};
    return evidence;
  }
  function differentiationRetained(g,net,ct,trial){
    return !!trial&&k(g[trial.i])===trial.roles[0]&&k(g[trial.j])===trial.roles[1]&&net.adj[trial.i]?.includes(trial.j)&&Math.min(ct.density[trial.h][trial.i]||0,ct.density[trial.h][trial.j]||0)>=trial.after;
  }
  function differentiationOutcome(prior,mode,evidence,t,action,netReturn,stock,view){
    const old=prior?.mode===mode?prior:{},q=[0,1,2].map(h=>finite(old.q?.[h],-1,1,0)),trials=[0,1,2].map(h=>cmInt(old.trials?.[h],255)),pending=old.pending,trial=evidence?.applied?evidence.trial:null,profile=evidence?.applied?evidence.profile:null;
    const ct=connectiveRead(view.g,view.raw),adaptive=["adaptive","recycle","isofunctional","horizon"].includes(mode);
    let update=0,credit=0;
    if(adaptive&&pending?.tick===t-1&&pending.action===action&&action!==4&&[0,1,2].includes(pending.h)){
      const retained=differentiationRetained(view.g,view.net,ct,pending),delta=netReturn-pending.netReturn;
      credit=clamp(!retained?-.16:delta<=0?delta*8:stock>=-.002?delta*8:0,-1,1);
      q[pending.h]=r(.8*q[pending.h]+.2*credit);update=1;
    }
    if(trial&&adaptive)trials[trial.h]=Math.min(255,trials[trial.h]+1);
    const add=(k,v)=>Math.min(1e9,(old[k]||0)+v);
    const counts=[0,1,2].map(h=>(old.counts?.[h]||0)+(trial?.h===h?1:0)),profileQ=[0,1,2,3].map(h=>finite(old.profileQ?.[h],-1,1,0)),profileTrials=[0,1,2,3].map(h=>cmInt(old.profileTrials?.[h],255)),pp=old.profilePending;
    let profileUpdate=0,profileCredit=0;
    if(["profileAdaptive","profileExact"].includes(mode)&&pp?.tick===t-1&&pp.action===action&&action!==4&&[0,1,2,3].includes(pp.option)){
      const retained=k(view.g[pp.i])===pp.roles[0]&&k(view.g[pp.j])===pp.roles[1]&&view.net.adj[pp.i]?.includes(pp.j),delta=netReturn-pp.netReturn;
      profileCredit=clamp(!retained?-.16:delta<=0?delta*8:stock>=-.002&&pp.loadGain>0?delta*8:0,-1,1);
      profileQ[pp.option]=r(.8*profileQ[pp.option]+.2*profileCredit);profileUpdate=1;
    }
    if(profile)profileTrials[profile.option]=Math.min(255,profileTrials[profile.option]+1);
    return {v:1,mode,q,trials,counts,profileQ,profileTrials,cycles:add("cycles",1),eligible:add("eligible",evidence?.eligible||0),proposals:add("proposals",evidence?.proposals||0),renewalCandidates:add("renewalCandidates",evidence?.renewal||0),recycleCandidates:add("recycleCandidates",evidence?.recycle||0),
      profileEligible:add("profileEligible",evidence?.profileEligible||0),profileProposals:add("profileProposals",evidence?.profileProposals||0),profileApplied:add("profileApplied",profile?1:0),profileForceSamples:add("profileForceSamples",profile?.forceSamples||0),profileForceDelta:r(add("profileForceDelta",profile?.forceDelta||0)),profileLoadGain:r(add("profileLoadGain",profile?.loadGain||0)),profileUpdates:add("profileUpdates",profileUpdate),profilePositive:add("profilePositive",profileCredit>0?1:0),profileNegative:add("profileNegative",profileCredit<0?1:0),checks:add("checks",evidence?.gate?1:0),costRejected:add("costRejected",evidence?.gate==="expense"?1:0),functionRejected:add("functionRejected",evidence?.gate==="function"?1:0),materialRejected:add("materialRejected",evidence?.gate==="material"?1:0),horizonRejected:add("horizonRejected",evidence?.gate==="horizon"?1:0),horizonCycles:add("horizonCycles",evidence?.horizonCycles||0),
      applied:add("applied",trial?1:0),renews:add("renews",trial?.fresh||0),recycles:add("recycles",trial?.recycled||0),fee:r(add("fee",trial?.fee||0)),matchedCostDelta:r((old.matchedCostDelta||0)+(evidence?.matchedCostDelta||0)),coefficientGain:r(add("coefficientGain",trial?.addedCoefficient||0)),
      updates:add("updates",update),positive:add("positive",credit>0?1:0),negative:add("negative",credit<0?1:0),
      lastProfile:profile?{...profile,tick:t}:old.lastProfile||null,profilePending:profile&&["profileAdaptive","profileExact"].includes(mode)?{...profile,tick:t,action,netReturn}:null,last:trial?{...trial,tick:t}:old.last||null,pending:trial&&adaptive?{...trial,tick:t,action,netReturn}:null};
  }
  // Reversible strain-responsive specialization of an existing mixed ECM
  // contact. Redistribution of the passive tensile/compression coefficients
  // uses the same matrix; it does not synthesize or consume material. The
  // normal movement/strain ledger pays for all resulting deformation.
  function differentiationProfile(g,p,net,o,prepared,phys,plan,prior,mode,t,need,developmentMemory=null){
    const evidence={profileEligible:0,profileProposals:0,profile:null};
    if(!["observe","profile","profileAdaptive","profileExact"].includes(mode)||!plan?.enabled||!prepared.work||need<.08||phys.energy<.60||phys.reserve<.085||phys.fatigue>.36)return evidence;
    const motor=new Set(prepared.paths?.integrated||[]),eligible=[],active=[];
    for(const i of net.ids){
      eligible[i]=[5,6].includes(k(g[i]))&&(o.nut[i]||0)>=.80&&(o.waste[i]||0)<.13&&net.adj[i].filter(j=>k(g[j])===6&&(prepared.stiff[j]||0)>=4/7).length>=3;
      active[i]=Math.max(0,...net.adj[i].filter(j=>motor.has(j)).map(j=>prepared.active[j]||0));
    }
    const memory=prior?.mode===mode?prior:{},q=[0,1,2,3].map(h=>finite(memory.profileQ?.[h],-1,1,0)),n=[0,1,2,3].map(h=>cmInt(memory.profileTrials?.[h],255));
    const best=[];
    for(const e of plan.links.values()){
      const {i,j}=e,lig=e.values[0],cart=e.values[2],tendon=e.values[1];
      if(!eligible[i]||!eligible[j]||lig<2/7||cart<2/7||!(active[i]+active[j]>.015)||Math.max(net.exposure[i],net.exposure[j])<.015)continue;
      // Repeated load is evidenced by the same paid material and persistence
      // counters. At least two other rigid support paths remain at both ends.
      if(plan.state.level[0][i]<3||plan.state.level[0][j]<3||plan.state.level[2][i]<3||plan.state.level[2][j]<3)continue;
      if(e.compressionFraction>.30||e.tensionFraction>.18)continue;
      const tension=1.6*lig+1.35*tendon,compression=1.8*cart,delta=.16*Math.min(tension,compression);
      if(delta<.04)continue;
      evidence.profileEligible++;
      // A loaded regime may yield for articulation or harden for support;
      // in either case the other regime receives the opposite coefficient.
      const h=e.compressionFraction>.015&&e.tensionFraction===0?0:e.tensionFraction>.015&&e.compressionFraction===0?1:-1;
      if(h<0)continue;
      const load=h===0?e.compressionFraction:e.tensionFraction;
      for(const harden of mode==="profile"?[true]:[false,true]){
        // Passive strain hardening and strain yielding are alternatives:
        // the sum of ECM moduli is preserved. The strength stays bounded by
        // existing paid ligaments/cartilage. No active force is added.
        const option=h+(harden?2:0),learned=["profileAdaptive","profileExact"].includes(mode)?q[option]+.035/Math.sqrt(1+n[option]):0;
        const score=need*load*(.3+Math.max(active[i],active[j]))*(.4+Math.max(net.exposure[i],net.exposure[j]))+.02*learned;
        const row={key:e.key,i,j,roles:[k(g[i]),k(g[j])],h,harden,option,delta:r(delta),tension,compression,rest:e.rest,load:r(load),score};
        evidence.profileProposals++;
        if(best.length<24||score>best[best.length-1].score){best.push(row);best.sort((a,b)=>b.score-a.score||a.key-b.key||a.option-b.option);if(best.length>24)best.pop();}
      }
    }
    if(best.length&&mode!=="observe"){
      const selected=developmentMemory?developmentalMemory.choose(best,t%best.length,"profile",developmentMemory,net):{row:best[t%best.length]};
      evidence.profile=selected.row||null;if(selected.meta)evidence.developmentMemory=selected.meta;
    }
    return evidence;
  }
  function differentiationProfileFinish(g,p,net,evidence,motion){
    const profile=evidence?.profile;
    if(!profile)return evidence;
    const {i,j,h,rest}=profile,retained=k(g[i])===profile.roles[0]&&k(g[j])===profile.roles[1]&&net.adj[i]?.includes(j);
    const d=retained?M.dist(p[i],p[j]):0,loadAfter=retained?(h===0?Math.max(0,(rest-d)/rest):Math.max(0,(d-rest)/rest)):1;
    return {...evidence,profile:{...profile,retained,loadAfter:r(loadAfter),forceSamples:motion.differentiationSamples||0,forceDelta:r(motion.differentiationForceDelta||0)},applied:!!(retained&&motion.differentiationSamples&&motion.differentiationForceDelta>1e-10)};
  }
  const differentiation=Object.freeze({plan:differentiationPlan,profile:differentiationProfile,profileFinish:differentiationProfileFinish,retained:differentiationRetained,outcome:differentiationOutcome});
  // R42 clone-only adaptive joint contacts. Existing paid ligament/cartilage
  // material stays intact; one real support-support interface may become
  // directionally compliant without altering either cell's mineral stock.
  const JOINT_LEVELS=[0,.18,.35],JOINT_MAX=16;
  function jointArchive(raw){
    if(!Array.isArray(raw))return [];
    return raw.slice(0,JOINT_MAX).filter(e=>Array.isArray(e)&&(e.length===8||e.length===10)&&Number.isInteger(e[0])&&e[0]>=0&&e[0]<19597152&&e.every(Number.isFinite))
      .map(e=>[e[0],...e.slice(1,4).map(v=>r(clamp(v,-1,1))),...e.slice(4,7).map(v=>cmInt(v,255)),cmInt(e[7],1e9),r(finite(e[8],-1/128,1/128,0)),r(finite(e[9],-1/128,1/128,0))]);
  }
  function jointAngle(p,a,i,j){
    const u=p[a].map((v,d)=>v-p[i][d]),v=p[j].map((x,d)=>x-p[i][d]),den=Math.hypot(...u)*Math.hypot(...v);
    return den>.001?Math.acos(clamp(u.reduce((sum,x,d)=>sum+x*v[d],0)/den,-1,1)):0;
  }
  function jointRetained(g,net,e){
    return [e.i,e.j,e.a,e.b].every(i=>k(g[i])===6)&&net.adj[e.i]?.includes(e.j)&&net.adj[e.i]?.includes(e.a)&&net.adj[e.j]?.includes(e.b);
  }
  function jointPlan(g,p,net,o,prepared,phys,links,prior,mode,action,t,need){
    if(!["observe","fixed","adaptive","flex","protected","protectedAdaptive"].includes(mode)||action===4||!prepared.work||need<.08||phys.energy<.60||phys.reserve<.085||phys.fatigue>.36||!links?.size)return null;
    const archive=jointArchive(prior?.archive),memory=new Map(archive.map(e=>[e[0],e])),valid=[],sup=[],motor=[],maxActive=[];
    // Read each neighborhood once. Contact eligibility is based on paid
    // tissue, real support structure, supplied active muscle and relative load.
    for(const i of net.ids)if(k(g[i])===6&&(prepared.stiff[i]||0)>=5/7&&(o.nut[i]||0)>=.8&&(o.waste[i]||0)<.16){
      const ns=net.adj[i],supports=ns.filter(j=>k(g[j])===6&&(prepared.stiff[j]||0)>=5/7),muscles=ns.filter(j=>k(g[j])===7&&(prepared.active[j]||0)>.01&&prepared.paths.integrated.includes(j));
      // Keep two other mineralized anchors for every muscle served by an end.
      if(supports.length<3||muscles.some(j=>net.adj[j].filter(h=>h!==i&&k(g[h])===6&&(prepared.stiff[h]||0)>=5/7).length<2))continue;
      valid[i]=true;sup[i]=supports;motor[i]=muscles;maxActive[i]=Math.max(0,...muscles.map(j=>prepared.active[j]));
    }
    const best=[];
    for(const e of links.values()){
      const {i,j}=e;
      if(!valid[i]||!valid[j]||e.values[0]<=0||e.values[2]<=0||!(maxActive[i]+maxActive[j])||Math.max(net.exposure[i],net.exposure[j])<.04||e.compressionFraction>.35||e.tensionFraction>.20)continue;
      // No useful joint if both ends are braced by exactly the same supports.
      if(sup[i].length<3||sup[j].length<3)continue;
      const relative=Math.abs(maxActive[i]-maxActive[j]),load=1-.5*((prepared.load[i]||0)+(prepared.load[j]||0)),exposure=Math.max(net.exposure[i],net.exposure[j]);
      const learned=["adaptive","protectedAdaptive"].includes(mode)?Math.max(0,...(memory.get(e.key)?.slice(1,4)||[])):0;
      const score=need*(.65*relative+.35*Math.max(maxActive[i],maxActive[j]))*(.3+.7*exposure)*(.4+.6*load)+.025*learned;
      // Keep only eight candidates for more expensive angle/reference checks.
      if(best.length<8||score>best[best.length-1].score){best.push({e,score});best.sort((a,b)=>b.score-a.score||a.e.key-b.e.key);if(best.length>8)best.pop();}
    }
    let chosen=null;
    for(const {e} of best){
      // Choose different rigid reference neighbors, physically attached to
      // opposite ends. A real bend is angle change relative to these struts,
      // not translation or whole-body rotation.
      const {i,j}=e;
      const pick=(x,y)=>{let best=-1,quality=0;for(const h of sup[x])if(h!==y&&!net.adj[y].includes(h)){
        const angle=jointAngle(p,h,x,y),q=Math.sin(angle);if(q>.35&&q>quality){quality=q;best=h;}
      }return best;};
      const a=pick(i,j),b=pick(j,i);if(a<0||b<0||a===b)continue;
      chosen={i,j,a,b,key:e.key,rest:e.rest,angleA:jointAngle(p,a,i,j),angleB:jointAngle(p,b,j,i),
        strain:r(Math.abs(M.dist(p[i],p[j])-e.rest)/e.rest)};break;
    }
    if(!chosen)return {archive,contact:null,candidates:best.length};
    const row=memory.get(chosen.key)||[chosen.key,0,0,0,0,0,0,t];
    let level=["fixed","flex","protected"].includes(mode)?2:0;
    if(["adaptive","protectedAdaptive"].includes(mode)){
      // Explore the least-sampled safe level; prefer actual delayed-return
      // estimates once all levels have observations. A level of zero is the
      // local rigid control, not an additional solver invocation.
      const n=row.slice(4,7),q=row.slice(1,4),total=n.reduce((a,b)=>a+b,0);
      const scores=JOINT_LEVELS.map((_,h)=>q[h]+.09*Math.sqrt(Math.log(total+2)/(1+n[h])));
      level=total<3?[1,2,0].find(h=>n[h]===0)??scores.indexOf(Math.max(...scores)):scores.indexOf(Math.max(...scores));
    }
    return {archive,candidates:best.length,contact:{...chosen,level,compliance:JOINT_LEVELS[level],...(mode==="flex"?{flex:true,residual:t-row[7]<=3?row.slice(8,10):[0,0]}:{}),...(["protected","protectedAdaptive"].includes(mode)?{protected:true}:{})}};
  }
  function jointFinish(g,p,net,plan,motion){
    if(!plan?.contact)return {archive:plan?.archive||[],candidates:plan?.candidates||0,contact:null};
    const e=plan.contact,retained=jointRetained(g,net,e),bend=retained?(Math.abs(jointAngle(p,e.a,e.i,e.j)-e.angleA)+Math.abs(jointAngle(p,e.b,e.j,e.i)-e.angleB))/2:0,
      strain=retained?Math.abs(M.dist(p[e.i],p[e.j])-e.rest)/e.rest:1;
    return {archive:plan.archive,candidates:plan.candidates,contact:{...e,retained,bend:r(bend),strainAfter:r(strain),
      forceSamples:motion.jointForceSamples||0,forceDelta:r(motion.jointForceDelta||0),flexProposed:!!motion.jointFlex?.proposed,flexAccepted:!!motion.jointFlex?.accepted,nextResidual:motion.jointFlex?.residual||[0,0]}};
  }
  function jointOutcome(prior,mode,evidence,now,action,netReturn,stockChange,bodyView){
    const old=prior?.mode===mode?prior:{},archive=jointArchive(old.archive),p=old.pending,e=evidence?.contact;
    let updates=0,positive=0,negative=0,credit=0;
    // Harvest is received before movement. Train only on the next actual
    // same-resource action after a retained contact trial; never pay for
    // travel, angle or predicted resource gain. This is observational credit,
    // not an isolated causal effect. Discard unmatched or stale outcomes.
    if(["adaptive","protectedAdaptive"].includes(mode)&&p&&p.tick===now-1&&p.action===action&&action!==4&&Number.isInteger(p.level)&&p.level>=0&&p.level<3&&Number.isFinite(p.netReturn)){
      const retained=p.retained&&jointRetained(bodyView.g,bodyView.net,p),delta=netReturn-p.netReturn;
      credit=r(clamp(!retained?-.25:delta<=0?delta*8:p.bend>.002&&p.strainAfter<=p.strain+.02&&stockChange>=-.002?delta*8:0,-1,1));
      let row=archive.find(a=>a[0]===p.key);
      if(!row){row=[p.key,0,0,0,0,0,0,now,0,0];archive.push(row);}
      const h=p.level;row[h+1]=r(.75*row[h+1]+.25*credit);row[h+4]=Math.min(255,row[h+4]+1);row[7]=now;
      updates=1;positive=credit>0?1:0;negative=credit<0?1:0;
    }
    if(mode==="flex"&&e){
      let row=archive.find(a=>a[0]===e.key);
      if(!row){row=[e.key,0,0,0,0,0,0,now,0,0];archive.push(row);}
      row[7]=now;row[8]=r(e.nextResidual[0]);row[9]=r(e.nextResidual[1]);
    }
    archive.sort((a,b)=>b[7]-a[7]||a[0]-b[0]);archive.length=Math.min(archive.length,JOINT_MAX);
    const add=(name,x)=>cmInt((old[name]||0)+x,1e9);
    return {v:1,mode,archive,cycles:add("cycles",1),candidates:add("candidates",evidence?.candidates||0),selected:add("selected",e?1:0),
      applied:add("applied",e?.compliance&&e.forceSamples?1:0),forceSamples:add("forceSamples",e?.forceSamples||0),
      flexProposed:add("flexProposed",e?.flexProposed?1:0),flexAccepted:add("flexAccepted",e?.flexAccepted?1:0),bends:add("bends",e?.retained&&e.bend>.002?1:0),appliedBends:add("appliedBends",e?.compliance&&e.retained&&e.bend>.002?1:0),
      lost:add("lost",e&&!e.retained?1:0),creditUpdates:add("creditUpdates",updates),positive:add("positive",positive),negative:add("negative",negative),
      bendTotal:r(Math.min(1e9,(old.bendTotal||0)+(e?.bend||0))),lastCredit:credit,lastContact:e?{key:e.key,level:e.level,bend:e.bend,strain:e.strainAfter,forceDelta:e.forceDelta}:null,
      pending:e?{...e,action,tick:now,netReturn}:null};
  }
  const joints=Object.freeze({plan:jointPlan,finish:jointFinish,outcome:jointOutcome,retained:jointRetained,levels:JOINT_LEVELS.slice()});
  function flow(g,net,o,energy,p,cues,env,isolation,policy=null,social=null,alleles=null,circulationOptions=null,hormones=null,hepaticOptions=null,renalOptions=null,surface=null){
    const activity=p.metabolicActivity??1,ids=net.ids,nut=o.nut.slice(),waste=o.waste.slice(),n=ids.length,effort=[],assistance=[],exchangeWork=[];let intake=0,flux=0,clearance=0,coordinatedFlux=0,coordinatedClearance=0,coordinatedUtility=0,endocrineClearance=0,maintenanceSaved=0,skinRestrictedIntake=0,skinRestrictedClearance=0,environmentalWear=0;
    // Local carrier stock is a separate normalized delivery pool, not additional global energy.
    const expression=[];for(const i of ids)expression[i]=geneExpressionCached(p.regulatoryExpression?regulateGene(alleles?.[i]||0,o,net,i):alleles?.[i]);
    const weights=ids.map(i=>net.exposure[i]*(k(g[i])===2&&isolation!==2?2.4:1)*expression[i].capture);
    const total=weights.reduce((a,x)=>a+x,0),incoming=(p.ambient+p.harvest)*n*.9;
    for(let j=0;j<n;j++){
      const i=ids[j],share=incoming*weights[j]/Math.max(.001,total),supply=Math.min(1-(nut[i]||0),share*(surface?.intake[i]??1));
      skinRestrictedIntake+=Math.min(1-(nut[i]||0),share)-supply;
      nut[i]=clamp((nut[i]||0)+supply);intake+=supply;waste[i]=clamp(waste[i]||0);
    }
    // Pairwise conservative transfer; transport cells increase conductance along real contacts.
    for(let pass=0;pass<2;pass++)for(const i of ids)for(const j of net.adj[i])if(j>i){
      const conduit=isolation!==3&&(k(g[i])===3||k(g[j])===3);
      const boosted=isolation!==3&&((policy?.[i]===1&&nut[i]>.10)||(policy?.[j]===1&&nut[j]>.10));
      const high=nut[i]>=nut[j]?i:j,low=high===i?j:i;
      const demand=social?.enabled&&isolation!==3&&policy?.[high]===1?(social.channels[low]?.[0]||0):0;
      const bonus=.045*demand*(social?.throttle||0)*(social?.enabled?(.75+.25*(social.gain[high]||0)):0);
      const heritableExchange=isolation!==3?(expression[i].exchange+expression[j].exchange)/2:0;
      const rate=(conduit?.22:.035)+(boosted?.045:0)+bonus+heritableExchange;
      const assist=Math.abs(nut[i]-nut[j])*bonus,utility=assist*(1-nut[low]);
      coordinatedFlux+=assist;coordinatedUtility+=utility;
      assistance[high]=(assistance[high]||0)+utility;assistance[low]=(assistance[low]||0)+utility*.5;
      const delta=(nut[i]-nut[j])*rate;
      if(boosted){const work=Math.abs(nut[i]-nut[j])*.045;if(policy?.[i]===1)exchangeWork[i]=(exchangeWork[i]||0)+work;if(policy?.[j]===1)exchangeWork[j]=(exchangeWork[j]||0)+work;}
      const wd=(waste[i]-waste[j])*(conduit?.35:.07);
      nut[i]-=delta;nut[j]+=delta;waste[i]-=wd;waste[j]+=wd;flux+=Math.abs(delta);
    }
    const pumped=circulationOptions?perfuse(g,net,o,energy,p,circulationOptions,isolation,nut,waste):null;
    if(pumped)flux+=pumped.stats.nutrientFlux;
    const liver=hepaticOptions?hepaticProcess(g,net,nut,waste,p,isolation,hepaticOptions.prior,hormones):null;
    if(liver)clearance+=liver.clearance;
    const kidney=renalOptions?renalProcess(g,surface?{...net,exposure:net.exposure.map((x,i)=>x*(surface.outlet[i]??1))}:net,nut,waste,p,isolation,renalOptions.prior,hormones):null;
    if(kidney)clearance+=kidney.clearance;
    // Internal hepatic and immune processing does not enter the habitat.
    let excreted=kidney?.clearance||0;
    for(const i of ids){
      const choice=policy?.[i],exchange=choice===1&&isolation!==3&&net.adj[i].length>0,clear=choice===2&&isolation!==5&&waste[i]>.015;
      const response=hormones?.responses[i]||[0,0,0],conserve=response[0],repairDrive=response[1];
      const upkeep=(.018+(k(g[i])===7?.018:0)+(k(g[i])===6?.006:0))*(choice===0?.92:1)*expression[i].upkeep*(.40+.60*activity)*(1-.24*conserve);
      maintenanceSaved+=.000045*(.20+.80*activity)*.24*conserve;
      const workFactor=social?.enabled&&social.efficient?clamp((exchangeWork[i]||0)/.025,.10,1):1;
      const extra=Math.min(Math.max(0,nut[i]-upkeep),((exchange?.005*workFactor:0)+(clear?.006:0))*activity*(1-.35*conserve));
      const regulatedWork=Math.min(Math.max(0,nut[i]-upkeep-extra),waste[i]*.35,.012*repairDrive*activity);effort[i]=extra+regulatedWork;
      const used=Math.min(nut[i],upkeep+extra+regulatedWork);
      nut[i]-=used;waste[i]=clamp(waste[i]+used*.42);
      const repair=k(g[i])===5&&isolation!==5,metab=k(g[i])===2&&isolation!==2;
      const surfaceClear=net.exposure[i]*(.025+(repair?.09:0)+(metab?.045:0)),factor=expression[i].clearance*(.65+.35*activity)*(1-.20*conserve),baseClear=(.003+surfaceClear*(surface?.outlet[i]??1)+(clear?extra*2:0))*factor;
      const coordinated=clear&&social?.enabled?extra*.7*(social.remote[i]?.[1]||0)*social.throttle:0;
      const ordinary=Math.min(waste[i],baseClear+coordinated);skinRestrictedClearance+=Math.max(0,Math.min(waste[i],baseClear+coordinated+surfaceClear*(1-(surface?.outlet[i]??1))*factor)-ordinary);const regulatedClear=Math.min(Math.max(0,waste[i]-ordinary),regulatedWork*3);
      const cleared=ordinary+regulatedClear;endocrineClearance+=regulatedClear;
      const additional=Math.max(0,ordinary-Math.min(waste[i],baseClear));coordinatedClearance+=additional;coordinatedUtility+=additional;assistance[i]=(assistance[i]||0)+additional;
      waste[i]-=cleared;clearance+=cleared;excreted+=cleared;
      // Environmental strain converts existing local nutrient stock into waste.
      // Exposed tissue bears the load; its actual learned surface protection reduces loss.
      if(p.habitat?.pressure>0){
        const wear=Math.min(nut[i],1-waste[i],.016*p.habitat.pressure*net.exposure[i]*(1-(surface?.protection[i]||0)));
        nut[i]-=wear;waste[i]+=wear;environmentalWear+=wear;
      }
    }
    return {nut,waste,excreted:r(excreted),environmentalWear:r(environmentalWear),flux:r(flux),intake:r(intake),clearance:r(clearance),effort,assistance,hepatic:liver,renal:kidney,endocrineClearance:r(endocrineClearance),maintenanceSaved:r(maintenanceSaved),circulation:pumped?.stats,circulationAffinity:pumped?.affinity,coordinatedFlux:r(coordinatedFlux),coordinatedClearance:r(coordinatedClearance),coordinatedUtility:r(coordinatedUtility),skinRestrictedIntake:r(skinRestrictedIntake),skinRestrictedClearance:r(skinRestrictedClearance)};
  }
  function inspect(g,net,o,isolation,p){
    const ids=net.ids,n=Math.max(1,ids.length),support=ids.filter(i=>k(g[i])===6),muscle=ids.filter(i=>k(g[i])===7);
    const supportPairs=support.flatMap(i=>net.adj[i].filter(j=>j>i&&k(g[j])===6).map(j=>[i,j]));
    const supportStrain=p?r(supportPairs.reduce((a,[i,j])=>a+Math.abs(M.dist(p[i],p[j])-(M.radius(g[i])+M.radius(g[j])-.025)),0)/Math.max(1,supportPairs.length)):0;
    const skeletalLinks=support.reduce((a,i)=>a+net.adj[i].filter(j=>j>i&&k(g[j])===6).length,0);
    const contractileLinks=muscle.reduce((a,i)=>a+net.adj[i].filter(j=>j>i&&k(g[j])===7).length,0);
    const motorLinks=muscle.reduce((a,i)=>a+net.adj[i].filter(j=>k(g[j])===4).length,0);
    const attachments=muscle.reduce((a,i)=>a+net.adj[i].filter(j=>k(g[j])===6).length,0);
    const stiffness=isolation===6?0:support.reduce((a,i)=>a+(o.stiff[i]||0)*Math.min(1,net.adj[i].length/3),0)/Math.max(1,support.length);
    const transport=ids.filter(i=>k(g[i])===3),conduits=transport.reduce((a,i)=>a+net.adj[i].filter(j=>j>i&&k(g[j])===3).length,0);
    return {...integration(g,net,o,isolation).metrics,...(p?{architecture:tissueArchitecture(g,net,o,p)}:{}),supportStrain,skeletalLinks,contractileLinks,motorLinks,attachments,conduits,stiffness:r(stiffness),nutrients:r(ids.reduce((a,i)=>a+(o.nut[i]||0),0)/n),waste:r(ids.reduce((a,i)=>a+(o.waste[i]||0),0)/n),excitation:r(ids.reduce((a,i)=>a+(o.exc[i]||0),0)/n),x:o.h[0],y:o.h[1],z:height(o),distance:o.h[2],lastDistance:o.h[3],work:o.h[4],flux:o.h[5],clearance:o.h[6],intake:o.h[7],contraction:o.h[8],load:o.h[9]};
  }
  root.AriOrganogenesis=Object.freeze({cellMind,collective,genetics,circulation,endocrine,hepatic,renal,apoptosis,cns,cerebellum,rhythm,locomotor,immune,receptors,skin,connective,differentiation,developmentalMemory,joints,developmentalStress,developmentalAffinity,principalFiber,tissueArchitecture,effective,legacy,read,pack,integration,prepare,flow,inspect,habitat,environmentContact,substrateHeight,move,steer,locomote,patches,patchPositions,obstacles,GAITS});
})(globalThis);

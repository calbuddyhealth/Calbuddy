// ARI Genesis v1 — bounded, deterministic artificial-life research, no network or user data.
(function(root) {
  "use strict";
  const VERSION=1, INPUTS=5, HIDDEN=8, ACTIONS=5, WEIGHTS=HIDDEN*(INPUTS+1)+ACTIONS*(HIDDEN+1);
  const names=["Scan sector 1","Scan sector 2","Scan sector 3","Scan sector 4","Rest"];
  const treatments=["instinct","adaptive","neural","evolution","cue","untrained"];
  const worlds=["stable","shift","scarcity","novel"];
  const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
  const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
  const bounded=(n,lo,hi,fallback)=>Number.isFinite(+n)?Math.floor(clamp(+n,lo,hi)):fallback;
  function hash(value){let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0||1;}
  function rng(seed){let v=hash(seed); return ()=>{v^=v<<13;v^=v>>>17;v^=v<<5;return (v>>>0)/4294967296;};}
  function noise(seed,t,channel){let v=(seed^Math.imul(t+1,0x9e3779b1)^Math.imul(channel+1,0x85ebca6b))>>>0;v^=v>>>16;v=Math.imul(v,0x7feb352d);v^=v>>>15;v=Math.imul(v,0x846ca68b);return ((v^(v>>>16))>>>0)/4294967296;}
  function maxIndex(xs){let best=0;for(let i=1;i<xs.length;i++)if(xs[i]>xs[best])best=i;return best;}
  function options(raw={}){
    return {seed:String(raw.seed||"genesis-001").trim().slice(0,40)||"genesis-001", scenario:worlds.includes(raw.scenario)?raw.scenario:"novel",
      generations:bounded(raw.generations,3,20,10),population:bounded(raw.population,6,16,12),
      cycles:bounded(raw.cycles,60,180,120),replicates:bounded(raw.replicates,3,12,8)};
  }
  // A synthetic world exposes noisy, contemporaneous resource cues, never future values.
  // Novel = irregular relocation, alternating abundance, and noisier sensors; excluded from training.
  function field(seed,t,scenario){
    const period=scenario==="shift"?24:scenario==="novel"?13:90,epoch=Math.floor(t/period);
    const preferred=scenario==="novel"?Math.floor(noise(seed,epoch,20)*4):(seed+epoch)%4;
    const scale=scenario==="scarcity"?.48:scenario==="novel"?(epoch%3===1?.46:.90):1;
    return Array.from({length:4},(_,i)=>clamp(((i===preferred?.83:.13+noise(seed,epoch,i+40)*.14)+.11*noise(seed,t,i))*scale));
  }
  function sensors(seed,t,scenario,energy){
    const values=field(seed,t,scenario), error=scenario==="novel"?.36:.20;
    return [energy,...values.map((v,i)=>clamp(v+(noise(seed,t,i+8)-.5)*error))];
  }
  function initWeights(random){return Array.from({length:WEIGHTS},()=> (random()-.5)*.8);}
  function forward(w,input){
    const h=Array(HIDDEN),q=Array(ACTIONS);
    for(let j=0;j<HIDDEN;j++){let s=w[j*(INPUTS+1)+INPUTS];for(let i=0;i<INPUTS;i++)s+=w[j*(INPUTS+1)+i]*input[i];h[j]=Math.tanh(s);}
    const base=HIDDEN*(INPUTS+1);
    for(let a=0;a<ACTIONS;a++){let s=w[base+a*(HIDDEN+1)+HIDDEN];for(let j=0;j<HIDDEN;j++)s+=w[base+a*(HIDDEN+1)+j]*h[j];q[a]=s;}
    return {h,q};
  }
  // Semi-gradient TD Q-learning: one hidden layer, clipped updates, bounded weights.
  function learn(w,input,selected,reward,next,terminal){
    const current=forward(w,input),target=reward+(terminal?0:.90*Math.max(...forward(w,next).q));
    const delta=clamp(target-current.q[selected],-1,1),rate=.026,offset=HIDDEN*(INPUTS+1)+selected*(HIDDEN+1);
    for(let j=0;j<HIDDEN;j++){
      const gradient=delta*w[offset+j]*(1-current.h[j]*current.h[j]);
      for(let i=0;i<INPUTS;i++){const p=j*(INPUTS+1)+i;w[p]=clamp(w[p]+rate*gradient*input[i],-4,4);}
      const b=j*(INPUTS+1)+INPUTS;w[b]=clamp(w[b]+rate*gradient,-4,4);
      w[offset+j]=clamp(w[offset+j]+rate*delta*current.h[j],-4,4);
    }
    w[offset+HIDDEN]=clamp(w[offset+HIDDEN]+rate*delta,-4,4);
  }
  function episode({seed,scenario,cycles,kind,weights=null,training=false,epsilon=0,policySeed=seed,trace=false}){
    const env=hash(seed),random=rng(policySeed),memory=[.5,.5,.5,.5],visits=[0,0,0,0],actions=Array(ACTIONS).fill(0);
    let energy=.72,yieldTotal=0,score=0,energyTotal=0,stress=0,rests=0,failures=0,errors=0,scans=0,steps=0;
    const trajectory=[];
    for(let t=0;t<cycles;t++){
      const input=sensors(env,t,scenario,energy);
      let a;
      if(kind==="instinct")a=energy<.28?4:Math.floor(random()*4);
      else if(kind==="cue")a=energy<.28?4:maxIndex(input.slice(1));
      else if(kind==="adaptive")a=energy<.28?4:maxIndex(memory.map((v,i)=>v+.32*Math.sqrt(Math.log(t+2)/(visits[i]+1))));
      else a=training&&random()<epsilon?Math.floor(random()*ACTIONS):maxIndex(forward(weights,input).q);
      actions[a]++;steps++;
      const actual=a===4?0:field(env,t,scenario)[a];
      if(a===4){rests++;energy=clamp(energy+.055);}
      else{errors+=Math.abs(input[a+1]-actual);scans++;
        visits[a]++;memory[a]+=.24*(actual-memory[a]);yieldTotal+=actual;energy=clamp(energy-.078+.125*actual);}
      const low=Math.max(0,.30-energy);if(energy<.15)stress++;
      const terminal=energy<=0||t===cycles-1;
      // Resource yield and avoiding energy depletion are the only training objectives.
      const reward=actual-.10*low-(a===4?.045:0)-(energy<=0?1:0);
      score+=reward;energyTotal+=energy;
      if(training&&kind==="neural")learn(weights,input,a,reward,sensors(env,t+1,scenario,energy),terminal);
      if(trace)trajectory.push({cycle:t+1,energy,action:a,resource:actual,cues:input.slice(1)});
      if(energy<=0){failures=1;break;}
    }
    return {yield:yieldTotal/cycles,score:score/cycles,meanEnergy:energyTotal/cycles,finalEnergy:energy,
      survival:failures?0:1,cyclesCompleted:steps,stressFraction:(stress+(cycles-steps))/cycles,
      restFraction:rests/cycles,cueError:scans?errors/scans:null,actions, ...(trace?{trajectory}:{})};
  }
  function mutation(parent,random){
    return parent.map(v=>random()<.25?clamp(v+(random()+random()+random()-1.5)*.65,-4,4):v);
  }
  function summarize(trials,cycles){
    const metrics={};for(const k of ["yield","score","meanEnergy","finalEnergy","survival","cyclesCompleted","stressFraction","restFraction","cueError"]){
      const vals=trials.map(t=>t[k]).filter(Number.isFinite);metrics[k]=vals.length?mean(vals):null;
    }
    metrics.actions=names.map((_,i)=>mean(trials.map(t=>t.actions[i]/cycles)));
    return metrics;
  }
  function run(raw={},progress=()=>{}){
    const cfg=options(raw),random=rng(cfg.seed+":weights");
    const initial=initWeights(random),neural=initial.slice();
    let population=[initial.slice(),...Array.from({length:cfg.population-1},()=>initWeights(random))],champion=null;
    const generations=[];
    // Both learned treatments receive precisely population × 2 episodes per generation.
    // Each generation shares worlds across its population. Holdouts are never used for selection.
    for(let gen=0;gen<cfg.generations;gen++){
      const trainingWorlds=[0,1].map(i=>({seed:cfg.seed+":train:"+gen+":"+i,scenario:worlds[(gen*2+i)%3]}));
      const neuralScores=[];
      for(let p=0;p<cfg.population;p++)for(const [i,env] of trainingWorlds.entries()){
        neuralScores.push(episode({...env,cycles:cfg.cycles,kind:"neural",weights:neural,training:true,
          epsilon:Math.max(.06,.38*(1-gen/cfg.generations)),policySeed:cfg.seed+":explore:"+gen+":"+p+":"+i}).score);
      }
      const ranked=population.map((weights,index)=>({weights,index,score:mean(trainingWorlds.map(env=>
        episode({...env,cycles:cfg.cycles,kind:"evolution",weights}).score))})).sort((a,b)=>b.score-a.score||a.index-b.index);
      champion=ranked[0].weights.slice();
      generations.push({generation:gen+1,neuralTrainingScore:mean(neuralScores),evolutionBest:ranked[0].score,evolutionMean:mean(ranked.map(x=>x.score))});
      if(gen<cfg.generations-1){
        const elite=ranked.slice(0,Math.max(2,Math.floor(cfg.population/4)));
        population=[...elite.map(x=>x.weights.slice())];
        while(population.length<cfg.population)population.push(mutation(elite[Math.floor(random()*elite.length)].weights,random));
      }
      progress({generation:gen+1,total:cfg.generations});
    }
    // Held-out seeds have disjoint namespaces and cannot update the neural or evolved weights.
    const testWorlds=Array.from({length:cfg.replicates},(_,i)=>({seed:cfg.seed+":holdout:"+i,scenario:cfg.scenario}));
    const rows=treatments.map(kind=>{
      const weights=kind==="neural"?neural:kind==="evolution"?champion:kind==="untrained"?initial:null;
      const trials=testWorlds.map((env,i)=>({ ...env,...episode({...env,cycles:cfg.cycles,kind,weights,trace:i===0})}));
      return {kind,metrics:summarize(trials,cfg.cycles),trials};
    });
    return {version:VERSION,config:cfg,trainingEpisodesPerLearnedTreatment:cfg.generations*cfg.population*2,network:{inputs:INPUTS,hidden:HIDDEN,actions:ACTIONS,weights:WEIGHTS},
      generations,rows,testWorlds,weights:{initial,neural,evolution:champion},actionNames:names};
  }
  root.AriGenesis=Object.freeze({VERSION,options,run,episode,initWeights,forward,learn,mutation,rng,field,sensors});
})(globalThis);

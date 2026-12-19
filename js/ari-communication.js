// A persistent contextual bandit for optional external signals. No symbol has an assigned meaning.
// Silence is a competing action; reward is measured change in the original internal need minus cost.
(function(root){
  "use strict";
  const PATTERNS=["Silence","Slow cyan pulse","Double violet pulse","Amber sweep","Blue expansion"], NEEDS=["Energy","Recovery","Uncertainty"], RESPONSES=["None","Contact","Resources","Recovery","Field cue"];
  const COST=.004, WINDOW=3, ARMS=5, LEN=15;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), r=x=>Math.round(x*10000)/10000;
  const bounded=(x,a,b)=>Number.isFinite(x)?clamp(x,a,b):0, integer=(x,b=10000000)=>Math.floor(bounded(x,0,b));
  function seed(){return {v:1,q:Array(LEN).fill(0),n:Array(LEN).fill(0),w:null,cool:0,trial:0,stats:Array.from({length:ARMS},()=>[0,0,0]),control:[[0,0,0],[0,0,0]],trace:[],aborted:0,aid:0};}
  function hydrate(raw){
    if(raw?.v!==1)return seed();
    const c=seed(),rows=(a,len)=>Array.from({length:len},(_,i)=>Array.from({length:3},(_,j)=>integer(a?.[i]?.[j])));
    c.q=Array.from({length:LEN},(_,i)=>bounded(raw.q?.[i],-1,1));c.n=Array.from({length:LEN},(_,i)=>integer(raw.n?.[i]));
    c.stats=rows(raw.stats,ARMS);c.control=rows(raw.control,2);c.cool=integer(raw.cool,2);c.trial=integer(raw.trial,48);c.aborted=integer(raw.aborted);c.aid=integer(raw.aid,10000001);
    const w=raw.w;
    if(Array.isArray(w)&&w.length===6&&w.every(Number.isFinite)&&w[2]>0)c.w=[integer(w[0],4),integer(w[1],2),integer(w[2],WINDOW),w[0]>0?integer(w[3],1):0,integer(w[4],1),integer(w[5])];
    c.trace=Array.isArray(raw.trace)?raw.trace.slice(-5).filter(x=>Array.isArray(x)&&x.length===8&&x.every(Number.isFinite)).map(x=>[integer(x[0]),integer(x[1],4),integer(x[2],2),integer(x[3],1),integer(x[4],4),bounded(x[5],-1,1),bounded(x[6],-1,1),integer(x[7],1)]):[];
    return c;
  }
  function needs(s){
    return [clamp(Math.max(0,.82-s.energy)*1.5+Math.max(0,.20-s.live.reserve)*.8),clamp(s.live.fatigue),clamp(s.live.forecastError*1.6)];
  }
  function finish(c,tick,response,delta){
    if(!c.w)return c;
    const [a,ctx,,visible,trial]=c.w,idx=ctx*ARMS+a,reward=r(clamp(delta-(a?COST:0),-1,1));
    const q=c.q.slice(),n=c.n.slice(),stats=c.stats.map(x=>x.slice()),control=c.control.map(x=>x.slice());
    // Muted experimental outputs do not penalize a policy for a message it could not deliver.
    if(!a||visible){
      n[idx]=Math.min(1e7,n[idx]+1);q[idx]=r(clamp(q[idx]+Math.max(.10,1/n[idx])*(reward-q[idx]),-1,1));
      stats[a][0]=Math.min(1e7,stats[a][0]+1);stats[a][1]=Math.min(1e7,stats[a][1]+(response?1:0));stats[a][2]=Math.min(1e7,stats[a][2]+(delta>.001?1:0));
    }
    if(a&&trial){const row=control[visible?1:0];row[0]=Math.min(1e7,row[0]+1);row[1]=Math.min(1e7,row[1]+(response?1:0));row[2]=Math.min(1e7,row[2]+(delta>.001?1:0));}
    return {...c,q,n,stats,control,w:null,cool:2,trace:[...c.trace,[tick,a,ctx,visible,response,r(delta),reward,trial]].slice(-5)};
  }
  function abort(c){return c.w?{...c,w:null,cool:2,aborted:Math.min(1e7,c.aborted+1)}:c;}
  function step(s,t,{dormant=false,thinking=false}={}){
    const old=s.live.comm;
    if(dormant||thinking)return {comm:abort(old),cost:0};
    let c={...old,trial:Math.max(0,old.trial-1)};
    if(c.w){if(c.w[2]===1)return {comm:finish(c,t,0,0),cost:0};return {comm:{...c,w:c.w.map((x,i)=>i===2?x-1:x)},cost:0};}
    if(c.cool)return {comm:{...c,cool:c.cool-1},cost:0};
    const v=needs(s),ctx=v.indexOf(Math.max(...v));
    if(v[ctx]<.075||s.energy<.50||s.energy+s.live.reserve<.63)return {comm:c,cost:0};
    const offset=ctx*ARMS,visits=c.n.slice(offset,offset+ARMS),total=visits.reduce((a,b)=>a+b,0),noise=root.AriLife.noise;
    // All actions start equally valued. An exploration bonus and seeded sampling permit discovery.
    let a=0;
    if(noise(s.seed,t,121)<.24)a=Math.floor(noise(s.seed,t,122)*ARMS);
    else{
      let score=-Infinity;
      for(let j=0;j<ARMS;j++){
        const value=c.q[offset+j]+.028*Math.sqrt(Math.log(total+2)/(visits[j]+1))+.002*noise(s.seed,t,j+130);
        if(value>score){score=value;a=j;}
      }
    }
    const trial=old.trial>0&&a>0?1:0,visible=a>0&&(!trial||noise(s.seed,t,141)<.5)?1:0;
    return {comm:{...c,w:[a,ctx,WINDOW,visible,trial,t]},cost:a?COST:0};
  }
  function response(before,after,kind){
    const c=before.live.comm;
    if(!c.w||!RESPONSES[kind]||kind===0)return c;
    const ctx=c.w[1],delta=needs(before)[ctx]-needs(after)[ctx];
    return finish(c,before.tick,kind,delta);
  }
  function trial(c,on){return {...abort(c),trial:on?48:0};}
  const visible=c=>c?.w?.[3]===1?c.w[0]:0;
  root.AriCommunication=Object.freeze({PATTERNS,NEEDS,RESPONSES,COST,WINDOW,seed,hydrate,needs,step,response,abort,trial,visible});
})(globalThis);

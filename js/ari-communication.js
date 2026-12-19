// A persistent contextual bandit for optional external signals. No symbol has an assigned meaning.
// Silence is a competing action; reward is measured change in the original internal need minus cost.
(function(root){
  "use strict";
  const PATTERNS=["Silence","Slow cyan pulse","Double violet pulse","Amber sweep","Blue expansion"], NEEDS=["Energy","Recovery","Uncertainty"], RESPONSES=["None","Contact","Resources","Recovery","Field cue"];
  const COST=.004, EXTRA=.002, WINDOW=8, ARMS=5, LEN=15, ALPHA="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", COMBO=60, EVIDENCE_WIDTH=10;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), r=x=>Math.round(x*10000)/10000;
  const bounded=(x,a,b)=>Number.isFinite(x)?clamp(x,a,b):0, integer=(x,b=10000000)=>Math.floor(bounded(x,0,b));
  const comboSeed=()=> "gA".repeat(COMBO);
  const comboIndex=(ctx,a,b)=>(ctx*4+a-1)*5+b;
  const comboValue=(packed,i)=>(ALPHA.indexOf(packed[i*2])-32)/100;
  const comboCount=(packed,i)=>ALPHA.indexOf(packed[i*2+1]);
  function seed(){return {v:1,c:comboSeed(),e:"A".repeat(COMBO*EVIDENCE_WIDTH),q:Array(LEN).fill(0),n:Array(LEN).fill(0),w:null,cool:0,trial:0,stats:Array.from({length:ARMS},()=>[0,0,0]),control:[[0,0,0],[0,0,0]],trace:[],aborted:0,aid:0};}
  function hydrate(raw){
    if(raw?.v!==1)return seed();
    const c=seed(),rows=(a,len)=>Array.from({length:len},(_,i)=>Array.from({length:3},(_,j)=>integer(a?.[i]?.[j])));
    if(typeof raw.c==="string"&&raw.c.length===COMBO*2&&Array.from(raw.c).every(x=>ALPHA.includes(x)))c.c=raw.c;
    if(typeof raw.e==="string"&&raw.e.length===COMBO*EVIDENCE_WIDTH&&Array.from(raw.e).every(x=>ALPHA.includes(x)))c.e=raw.e;
    c.q=Array.from({length:LEN},(_,i)=>bounded(raw.q?.[i],-1,1));c.n=Array.from({length:LEN},(_,i)=>integer(raw.n?.[i]));
    c.stats=rows(raw.stats,ARMS);c.control=rows(raw.control,2);c.cool=integer(raw.cool,2);c.trial=integer(raw.trial,48);c.aborted=integer(raw.aborted);c.aid=integer(raw.aid,10000001);
    const w=raw.w;
    if(Array.isArray(w)&&(w.length===6||w.length===7)&&w.every(Number.isFinite)&&w[2]>0)c.w=[integer(w[0],4),integer(w[1],2),integer(w[2],WINDOW),w[0]>0?integer(w[3],1):0,integer(w[4],1),integer(w[5]),w[0]>0?integer(w[6],4):0];
    c.trace=Array.isArray(raw.trace)?raw.trace.slice(-5).filter(x=>Array.isArray(x)&&(x.length===8||x.length===9)&&x.every(Number.isFinite)).map(x=>[integer(x[0]),integer(x[1],4),integer(x[2],2),integer(x[3],1),integer(x[4],4),bounded(x[5],-1,1),bounded(x[6],-1,1),integer(x[7],1),integer(x[8],4)]):[];
    return c;
  }
  function needs(s){
    return [clamp(Math.max(0,.82-s.energy)*1.5+Math.max(0,.20-s.live.reserve)*.8),clamp(s.live.fatigue),clamp(s.live.forecastError*1.6)];
  }
  function observe(c,ctx,a,second,visible,trial,response,delta){
    if(!a)return c.e;
    const at=comboIndex(ctx,a,second)*EVIDENCE_WIDTH;
    const counts=Array.from(c.e.slice(at,at+EVIDENCE_WIDTH),x=>ALPHA.indexOf(x));
    const increments=[];
    if(visible){increments.push(0);if(response)increments.push(1);if(response&&delta>.001)increments.push(response+1);}
    if(trial){increments.push(visible?6:8);if(delta>.001)increments.push(visible?7:9);}
    if(!increments.length)return c.e;
    if(increments.some(i=>counts[i]>=63))for(let i=0;i<counts.length;i++)counts[i]=Math.floor(counts[i]/2);
    for(const i of increments)counts[i]++;
    return c.e.slice(0,at)+counts.map(v=>ALPHA[v]).join("")+c.e.slice(at+EVIDENCE_WIDTH);
  }
  // This is an observer, never an input to the signaling policy or a fixed symbol translation.
  function dictionary(c){
    const all=[];
    for(let a=1;a<=4;a++)for(let second=0;second<=4;second++){
      const rows=Array.from({length:NEEDS.length},(_,ctx)=>Array.from(c.e.slice(comboIndex(ctx,a,second)*EVIDENCE_WIDTH,(comboIndex(ctx,a,second)+1)*EVIDENCE_WIDTH),x=>ALPHA.indexOf(x)));
      const totals=rows.reduce((sum,row)=>sum.map((v,i)=>v+row[i]),Array(EVIDENCE_WIDTH).fill(0));
      if(!totals[0]&&!totals[8])continue;
      const needCounts=rows.map(row=>row[0]),n=totals[0],dominant=needCounts.indexOf(Math.max(...needCounts)),share=n?needCounts[dominant]/n:0;
      const helpful=rows[dominant].slice(2,6),best=helpful.indexOf(Math.max(...helpful)),benefits=helpful.reduce((x,y)=>x+y,0);
      const stable=n>=8&&share>=.7&&needCounts.filter(x=>x===needCounts[dominant]).length===1;
      const action=stable&&benefits>=3&&helpful[best]/benefits>=.7&&helpful.filter(x=>x===helpful[best]).length===1?best+1:0;
      all.push({first:a,second,n,need:stable?dominant:-1,share,needCounts,replies:totals[1],helpful:totals.slice(2,6).reduce((x,y)=>x+y,0),action,benefits,actionCount:helpful[best],visible:[totals[6],totals[7]],muted:[totals[8],totals[9]],glyph:[a,second].filter(Boolean).map(i=>["","○","△","◇","□"][i]).join(" ")});
    }
    return all.sort((a,b)=>b.n-a.n);
  }
  function finish(c,tick,response,delta){
    if(!c.w)return c;
    const [a,ctx,,visible,trial,,second=0]=c.w,idx=ctx*ARMS+a,reward=r(clamp(delta-(a?COST:0)-(second?EXTRA:0),-1,1));
    const q=c.q.slice(),n=c.n.slice(),stats=c.stats.map(x=>x.slice()),control=c.control.map(x=>x.slice());
    // Muted experimental outputs do not penalize a policy for a message it could not deliver.
    if(!a||visible){
      n[idx]=Math.min(1e7,n[idx]+1);q[idx]=r(clamp(q[idx]+Math.max(.10,1/n[idx])*(reward-q[idx]),-1,1));
      stats[a][0]=Math.min(1e7,stats[a][0]+1);stats[a][1]=Math.min(1e7,stats[a][1]+(response?1:0));stats[a][2]=Math.min(1e7,stats[a][2]+(delta>.001?1:0));
    }
    if(a&&trial){const row=control[visible?1:0];row[0]=Math.min(1e7,row[0]+1);row[1]=Math.min(1e7,row[1]+(response?1:0));row[2]=Math.min(1e7,row[2]+(delta>.001?1:0));}
    let packed=c.c;
    if(a&&visible){const i=comboIndex(ctx,a,second),count=Math.min(63,comboCount(packed,i)+1),old=comboValue(packed,i),v=clamp(old+Math.max(.18,1/count)*(reward-old),-.32,.31);const at=i*2;packed=packed.slice(0,at)+ALPHA[Math.round(v*100)+32]+ALPHA[count]+packed.slice(at+2);}
    return {...c,c:packed,e:observe(c,ctx,a,second,visible,trial,response,delta),q,n,stats,control,w:null,cool:2,trace:[...c.trace,[tick,a,ctx,visible,response,r(delta),reward,trial,second]].slice(-5)};
  }
  function abort(c){return c.w?{...c,w:null,cool:2,aborted:Math.min(1e7,c.aborted+1)}:c;}
  function step(s,t,{dormant=false,thinking=false}={}){
    const old=s.live.comm;
    if(dormant||thinking)return {comm:abort(old),cost:0};
    let c={...old,trial:Math.max(0,old.trial-1)};
    if(c.w){if(c.w[2]===1)return {comm:finish(c,t,0,0),cost:0};return {comm:{...c,w:c.w.map((x,i)=>i===2?x-1:x)},cost:0};}
    if(c.cool)return {comm:{...c,cool:c.cool-1},cost:0};
    const v=needs(s),ctx=v.indexOf(Math.max(...v));
    if(v[ctx]<.055||s.energy<.50||s.energy+s.live.reserve<.63)return {comm:c,cost:0};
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
    // Optional second symbol is a separately learned choice, including "no extension".
    let second=0;
    if(a&&s.energy>.57&&s.energy+s.live.reserve>.74){
      const indices=Array.from({length:5},(_,j)=>comboIndex(ctx,a,j)),counts=indices.map(i=>comboCount(c.c,i)),sum=counts.reduce((x,y)=>x+y,0);
      if(sum>=2){if(noise(s.seed,t,151)<.22)second=Math.floor(noise(s.seed,t,152)*5);else{let best=-Infinity;for(let j=0;j<5;j++){const score=comboValue(c.c,indices[j])+.026*Math.sqrt(Math.log(sum+2)/(counts[j]+1))-.002*(j>0)+.001*noise(s.seed,t,160+j);if(score>best){best=score;second=j;}}}}
    }
    return {comm:{...c,w:[a,ctx,WINDOW,visible,trial,t,second]},cost:a?COST+(second?EXTRA:0):0};
  }
  function response(before,after,kind){
    const c=before.live.comm;
    if(!c.w||!RESPONSES[kind]||kind===0)return c;
    const ctx=c.w[1],delta=needs(before)[ctx]-needs(after)[ctx];
    return finish(c,before.tick,kind,delta);
  }
  function trial(c,on){return {...abort(c),trial:on?48:0};}
  const visible=c=>c?.w?.[3]===1?c.w[0]:0;
  const sequence=c=>visible(c)?[visible(c),c.w[6]||0].filter(Boolean):[];
  const combinations=c=>Array.from({length:COMBO},(_,i)=>({need:Math.floor(i/20),first:Math.floor(i%20/5)+1,second:i%5,value:comboValue(c.c,i),count:comboCount(c.c,i)})).filter(x=>x.count>0);
  root.AriCommunication=Object.freeze({sequence,combinations,dictionary,EXTRA,PATTERNS,NEEDS,RESPONSES,COST,WINDOW,seed,hydrate,needs,step,response,abort,trial,visible});
})(globalThis);

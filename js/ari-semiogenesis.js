// Persistent, grounded signs for the actual account organism. No LLM, microphone, or chat ingestion.
// Incoming patterns and outcomes are separate events; a sign alone never supplies resources.
(function(root){
  "use strict";
  const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", KEY=8, WIDTH=17, MAX=500, WINDOW=3;
  const EVENTS=["No interaction","Contact","Resources","Recovery","Field clarification"], SECTORS=["East","South","West","North"];
  const int=(x,max=1e7)=>Number.isFinite(x)?Math.max(0,Math.min(max,Math.floor(x))):0, plus=x=>Math.min(1e7,x+1);
  // Display glyph patterns and rhythms verbatim; typed words are normalized then hashed, never stored raw.
  function token(raw){
    if(typeof raw!=="string")return null;
    const value=raw.trim().toLowerCase().normalize("NFKC");
    if(/^g:[1-4]{1,2}$/.test(value)||/^r:[sl]{1,3}$/.test(value))return value[0]+value.slice(2).padEnd(7,"0");
    if(!/^t:[\p{L}\p{N}][\p{L}\p{M}\p{N} -]{0,23}$/u.test(value))return null;
    const plain=value.slice(2).trim().replace(/\s+/g," ");
    if(!plain)return null;
    let hash=2166136261;for(let i=0;i<plain.length;i++)hash=Math.imul(hash^plain.charCodeAt(i),16777619);
    return "t"+(hash>>>0).toString(36).padStart(7,"0");
  }
  const validKey=k=>typeof k==="string"&&/^(g[1-4]{1,2}0{5,6}|r[sl]{1,3}0{4,6}|t[a-z0-9]{7})$/.test(k)&&k.length===KEY;
  const display=k=>!validKey(k)?"—":k[0]==="g"?k.slice(1).replace(/0+$/,"").split("").map(x=>["","○","△","◇","□"][Number(x)]).join(" "):k[0]==="r"?k.slice(1).replace(/0+$/,"").split("").map(x=>x==="s"?"·":"—").join(" "):"Word #"+k.slice(1);
  function rows(l){
    const out=[],seen=new Set();if(typeof l!=="string")return out;
    for(let i=0;i+WIDTH<=l.length&&out.length<MAX;i+=WIDTH){const key=l.slice(i,i+KEY),values=Array.from(l.slice(i+KEY,i+WIDTH),x=>A.indexOf(x));if(validKey(key)&&values.every(x=>x>=0)&&!seen.has(key)){seen.add(key);out.push({key,values});}}
    return out;
  }
  const pack=rs=>rs.map(({key,values})=>key+values.map(x=>A[int(x,63)]).join("")).join("");
  function seed(){return {v:1,l:"",p:null,h:null,m:[0,0,0,0,0,0,0,0,0],last:null};}
  function hydrate(raw){
    if(raw?.v!==1)return seed();
    const s=seed();s.l=pack(rows(raw.l));s.m=Array.from({length:9},(_,i)=>int(raw.m?.[i]));
    const p=raw.p;if(Array.isArray(p)&&p.length===5&&validKey(p[0])&&p[2]>0)s.p=[p[0],int(p[1],2),int(p[2],WINDOW),Number.isInteger(p[3])&&p[3]>=0?int(p[3],p[1]===0?4:3):-1,int(p[4],100)];
    const h=raw.h;if(Array.isArray(h)&&h.length===3&&h[1]>0)s.h=[int(h[0],3),int(h[1],WINDOW),int(h[2],100)];
    const last=raw.last;if(Array.isArray(last)&&last.length===5&&validKey(last[0]))s.last=[last[0],int(last[1],2),Number.isInteger(last[2])&&last[2]>=0?int(last[2],4):-1,Number.isInteger(last[3])&&last[3]>=0?int(last[3],4):-1,int(last[4],100)];
    return s;
  }
  function estimateRow(row,mode=0){
    const counts=row?row.values.slice(mode===0?0:5,mode===0?5:9):Array(mode===0?5:4).fill(0);
    const n=counts.reduce((a,b)=>a+b,0),max=Math.max(...counts),best=counts.indexOf(max),confidence=n?Math.round(100*max/n):0;
    // Require repeated evidence and a unique majority; otherwise honestly abstain.
    return {guess:n>=3&&confidence>=60&&counts.filter(x=>x===max).length===1?best:-1,confidence,n,counts};
  }
  function estimate(s,key,mode=0){return estimateRow(rows(s.l).find(x=>x.key===key),mode);}
  function record(s,key,mode,outcome){
    const rs=rows(s.l),existing=rs.findIndex(x=>x.key===key),entry=existing<0?{key,values:Array(9).fill(0)}:rs.splice(existing,1)[0],index=(mode===0?0:5)+outcome;
    // Age saturated counts in the affected domain together, allowing changed conventions to be learned.
    if(entry.values[index]>=63){const start=mode===0?0:5,end=mode===0?5:9;for(let i=start;i<end;i++)entry.values[i]=Math.floor(entry.values[i]/2);}
    entry.values[index]++;rs.push(entry);return pack(rs.slice(-MAX));
  }
  function abort(s){return s.p?{...s,p:null}:s;}
  function hear(s,raw,mode=0){
    const key=token(raw);if(!key||![0,1,2].includes(mode))return s;
    const e=estimate(s,key,mode),sector=estimate(s,key,1),m=s.m.slice();m[0]=plus(m[0]);
    // No referent is accepted by this function. Prediction is committed before the answer is revealed.
    return {...s,p:[key,mode,WINDOW,e.guess,e.confidence],h:mode===0&&sector.guess>=0?[sector.guess,WINDOW,sector.confidence]:null,m};
  }
  function settle(s,outcome,seed,tick){
    if(!s.p)return s;
    const [key,mode,,guess,confidence]=s.p,m=s.m.slice();
    if(!Number.isInteger(outcome)||outcome<0||outcome>(mode===0?4:3))return s;
    let l=s.l;
    if(mode===0){l=record(s,key,mode,outcome);m[1]=plus(m[1]);if(guess>=0){m[2]=plus(m[2]);if(guess===outcome)m[3]=plus(m[3]);}}
    if(mode===1){l=record(s,key,mode,outcome);m[4]=plus(m[4]);}
    if(mode===2){m[5]=plus(m[5]);if(guess===outcome)m[6]=plus(m[6]);if(guess<0)m[7]=plus(m[7]);if(Math.floor(root.AriLife.noise(seed,tick+m[5],221)*4)===outcome)m[8]=plus(m[8]);}
    return {...s,l,p:null,m,last:[key,mode,guess,outcome,confidence]};
  }
  function response(s,event,seed,tick){return s.p?.[1]===0?settle(s,event,seed,tick):s;}
  function reveal(s,sector,seed,tick){return s.p&&s.p[1]!==0?settle(s,sector,seed,tick):s;}
  function step(s,seed,tick,{dormant=false,available=true}={}){
    if(dormant||!available)return {...abort(s),h:null};
    let next=s;
    if(s.h)next={...next,h:s.h[1]<=1?null:[s.h[0],s.h[1]-1,s.h[2]]};
    if(s.p){
      if(s.p[2]<=1)next=s.p[1]===0?settle(next,0,seed,tick):abort(next);
      else next={...next,p:[s.p[0],s.p[1],s.p[2]-1,s.p[3],s.p[4]]};
    }
    return next;
  }
  function inspect(s){return rows(s.l).map(row=>({key:row.key,sign:display(row.key),event:estimateRow(row,0),sector:estimateRow(row,1)}));}
  const count=s=>Math.floor(s.l.length/WIDTH);
  root.AriSemiogenesis=Object.freeze({EVENTS,SECTORS,MAX,token,display,count,seed,hydrate,estimate,hear,respond:response,reveal,abort,step,inspect});
})(globalThis);

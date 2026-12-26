// Eight matched steps in three disposable bodies, same 24-step limit as R49.
importScripts(...['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime','crawl','anatomy'].map(n=>'ari-'+n+'.js?v=50.0'));
const A=AriAnatomy,B=AriMorphogenesis;
let seed,arms,step=0,retained=null;
const moved=new Set();
self.onmessage=({data})=>{
  if(data.resume&&step===8&&retained){
    seed=retained;retained=null;step=0;moved.clear();
  }else if(!seed&&data.state)seed=data.state;
  if(seed&&step===0){
    arms=[AriCrawl.create(),A.create({enabled:false}),A.create()].map(controller=>({
      controller,state:structuredClone(seed),history:{cost:0,harvest:0,gaps:0}
    }));
  }
  if(!seed||step>=8)return;
  step++;
  for(const arm of arms){
    const {next,edit}=arm.controller.step(arm.state);
    if(edit)for(const {i} of edit.pair)moved.add(i);
    arm.state=next;A.record(arm.history,next);
  }
  const [base,fixed,trial]=arms.map(a=>A.summary(seed,a.state,a.history));
  const {g,p,net}=B.geometry(arms[2].state.live.body),control=B.geometry(arms[1].state.live.body);
  const cells=net.ids.map(i=>[...p[i],B.kind(g[i]),i,moved.has(i)]);
  const differences=[...moved].filter(i=>p[i]&&control.p[i]&&B.kind(g[i])===7&&B.kind(control.g[i])===7&&
    p[i].some((v,d)=>v!==control.p[i][d]));
  const flags=[...new Set([...A.review(base,trial),...A.review(fixed,trial)])];
  const choice=step===8?A.choose(base,fixed,trial,differences.length):null;
  if(step===8){
    retained=arms[choice].state;
    arms=null;
  }
  self.postMessage({step,base,fixed,trial,cells,changed:moved.size,differences,flags,choice});
};

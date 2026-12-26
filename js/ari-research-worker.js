// Four independent arms, six ticks each. No session or external data.
importScripts(...['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime','crawl','anatomy','research-seeds','elite','research'].map(n=>'ari-'+n+'.js?v=51.0'));
const A=AriAnatomy;
let seed,arms,step=0;
self.onmessage=({data})=>{
  if(!seed&&data.state){
    if(!['elite','guarded','speed','sns','hybrid'].includes(data.strategy))throw Error('Invalid strategy');
    seed=data.state;
    arms=['49','spacing','50',data.strategy].map(name=>({
      trial:AriResearch.create(name),state:structuredClone(seed),history:{harvest:0,cost:0,gaps:0}
    }));
  }
  if(!seed||step>=6)return;
  step++;
  const rows=arms.map(arm=>{
    const {next,sample}=arm.trial.step(arm.state);
    arm.state=next;A.record(arm.history,next);
    const summary=A.summary(seed,next,arm.history);
    return {summary,sample:{...sample,cells:summary.cells,bandName:['I','II','III'][sample.band]}};
  });
  const candidate=rows[3].summary,controls=rows.slice(0,3).map(r=>r.summary);
  const flags=[...new Set(controls.flatMap(r=>A.review(r,candidate)))];
  const improved=candidate.progress>Math.max(...controls.map(r=>r.progress))+.0002;
  self.postMessage({rows,step,flags,improved});
  if(step===6)arms=null;
};

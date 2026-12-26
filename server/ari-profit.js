// Only ranks existing forage actions. No access to the hidden resource field.
export function selectPatch(s,candidates,prior,sens){
  const l=s.live,m=l.profit52;
  const pressure=l.hab?.lastPressure||0;
  const risk=a=>sens.receptors?.risk?.[a]||0;
  const value=x=>{
    const i=x.a+(pressure>=.35?4:0);
    const learned=m?.returns[i]||0;
    return x.predicted.net+.3*learned-.012*risk(x.a);
  };
  if(prior.a===4)return prior;
  let best=prior;
  for(const x of candidates){
    if(x.a===4||x.predicted.net<=prior.predicted.net+.001||
       risk(x.a)>risk(prior.a)+.06||x.predicted.fatigue>prior.predicted.fatigue)continue;
    if(value(x)>value(best))best=x;
  }
  return best;
}
export function settlePatch(s,next){
  const l=next.live,a=l.lastChoice,prev=s.live.profit52;
  const returns=prev?.returns.slice()||Array(8).fill(0);
  const i=a+((s.live.hab?.lastPressure||0)>=.35?4:0);
  const net=l.lastHarvest+l.lastAmbient-l.lastCost;
  const strain=Math.max(0,l.fatigue-s.live.fatigue);
  const round=x=>Math.round(x*1e4)/1e4;
  returns[i]=round(.75*returns[i]+.25*Math.max(-.05,Math.min(.05,net-.1*strain)));
  l.profit52={v:52,returns,trips:Math.min(1e7,(prev?.trips||0)+1),
    gains:Math.min(1e7,(prev?.gains||0)+Number(net>.00005)),lastNet:round(net)};
}
// A single feeding interval spans the actual displacement. Same patch, field,
// metabolic rate and pressure. No credit for an attempted or blocked move.
export function pathHarvest(from,movement,a,harvest,locality){
  if(!harvest||a===4)return 0;
  const access=(x,y,z)=>globalThis.AriOrganogenesis.habitat({h:[x,y,0,0,0,0,0,0,0,0,z]},a,from.n,locality);
  const start=access(from.x,from.y,from.z),end=access(movement[0],movement[1],movement[4]);
  // Graze fresh substrate along the path toward this resource. A full
  // feeding strip spans .025 habitat units. Excess travel earns no bonus.
  const fraction=Math.max(0,Math.min(1,(start.distance-end.distance)/.025));
  return start.access>0?Math.round(10000*harvest*fraction*(start.access+end.access)/(2*start.access))/10000:0;
}

import {selectPatch,settlePatch,pathHarvest} from './ari-profit.js';
// Shared locomotion only. The lab's explicit experimental arms remain isolated.
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
import '../js/ari-crawl.js';
import '../js/ari-research-seeds.js';
import '../js/ari-elite.js';
import '../js/ari-research.js';

const L=globalThis.AriLifeRuntime,O=globalThis.AriOrganogenesis;
const controller=motorBand=>globalThis.AriCrawl.create({
  anatomical:true,motorBand,profile:x=>globalThis.AriResearch.wave(x,globalThis.AriElite.genes)
});
export function canUseGait(s,options={}){
  const l=s.live;
  return !options.dormant&&!options.thinking&&!options.improvements&&
    !l.remaining&&!l.body.remaining&&!l.body.isolation&&s.energy>.60&&
    l.reserve>=.085&&l.fatigue<.36&&l.nav?.n?.some(n=>n>0);
}
export function preferStride(old,next){
  return next.progress>Math.max(0,old.progress)+.0002&&next.motorCost<=old.motorCost&&
    next.movement[3]>=old.movement[3]&&next.movement[3]<=.3301&&
    next.movement.every(Number.isFinite)&&next.attempted<=.33;
}
export function sharedStep(s,options={}){
  let used=false;
  const l=s.live,trained=canUseGait(s,options);
  // Motor fallback is independent of feeding. Protect early development,
  // owner isolation trials and emergency recovery from starvation.
  const profit=options.profit===true&&!options.improvements&&!options.dormant&&
    !options.thinking&&options.metabolic!==false&&!l.body.remaining&&!l.body.isolation&&
    s.energy+l.reserve>=.40&&l.nav?.n?.some(n=>n>0)&&
    globalThis.AriMorphogenesis.capabilities(l.body).n>=100;
  if(trained){
    const crawlTrial=(g,p,net,o,prepared,motion,action,isolation,gait)=>{
      // Both proposals see the same mechanics, active cells and motor work.
      // Only the selected result reaches physiology, learning and settlement.
      const old=O.locomote(g,p,net,o,prepared,motion,action,isolation);
      if(action===4||isolation||prepared.spontaneous||!prepared.work||
         motion.practiceDeformation>0||![0,1,2].includes(gait)||!prepared.paths?.integrated?.length)return old;
      const next=controller(gait).crawl(g,p,net,o,prepared,motion,action,isolation);
      if(!preferStride(old,next))return old;
      used=true;
      return next;
    };
    options={...options,improvements:{...L.developmentPolicy(s,{environment:'stable'}),sharedMotorProtection:true,crawlTrial}};
  }
  if(profit){
    const prior=options.improvements||L.developmentPolicy(s,{environment:l.remaining?l.challenge:'stable'});
    options={...options,improvements:{...prior,pathHarvest,...(trained?{rankPatch:selectPatch}:{})}};
  }
  const next=L.step(s,options);
  if(profit&&next.live.lastChoice!==4)settlePatch(s,next);
  next.live.gait51={v:51,uses:Math.min(1e7,(s.live.gait51?.uses||0)+Number(used)),last:used};
  return next;
}

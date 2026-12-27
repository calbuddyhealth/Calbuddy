// The shared lease owns this one-time migration. No database calls here.
import './ari-shared-gait.js';
import '../js/ari-cell-body.js';

export function adoptBody(s){
  const l=s.live,b=l.body;
  if(b.unified||b.remaining||l.remaining||b.isolation||s.energy<.60||
     l.reserve<.085||l.fatigue>.25||l.comm.trial||l.cx.s[16]||l.cx.b[0])return s;
  const B=globalThis.AriMorphogenesis,old=B.inspect(b);
  if(old.n<850||!old.integratedMuscle)return s;
  try{
    const next=globalThis.AriCellBody.develop(s);
    const trial=next.live.body,after=B.inspect(trial);
    if(after.n!==old.n||after.integratedMuscle<old.integratedMuscle||
       after.transportReach<old.transportReach||after.supportReach<old.supportReach||
       after.counts.some((v,i)=>v!==old.counts[i])||trial.grid!==b.grid)return s;
    trial.unified=2;
    return next;
  }catch(error){
    console.warn('Shared anatomy migration deferred',error.name);
    return s;
  }
}

// One-time opt-in. Preserve smaller owner ceilings and subsequent overrides.
export function enableSkin(s){
  const b=s.live.body;
  if(b.unified!==2||b.skinRelease===55||b.remaining||s.live.remaining||s.live.comm.trial)return s;
  return {...s,live:{...s.live,body:{...b,skinRelease:55,limit:b.limit===1000?1500:b.limit}}};
}

// Lift the old default only once. Keep owner overrides and active trials intact.
export function enableAxolotl(s){
  const b=s.live.body;
  if(b.axolotl===57||b.unified!==2||b.skinRelease!==55||b.remaining||s.live.remaining||s.live.comm.trial||s.live.cx.s[16]||s.live.cx.b[0])return s;
  const B=globalThis.AriMorphogenesis,g=B.decode(b),anchors=B.bindAnatomy(g,globalThis.AriMechanogenesis.read(g,b.mech).p);
  return {...s,live:{...s.live,body:{...b,axolotl:57,anchors,limit:b.limit===1500?5000:b.limit}}};
}

export function enableFace(s){
  const b=s.live.body;
  if(b.face||b.axolotl!==57||b.anchors?.length!==21||b.remaining||s.live.remaining||s.live.comm.trial)return s;
  return {...s,live:{...s.live,body:{...b,face:[4,0,0,0,0,0,0]}}};
}

export function enableGills(s){
  const b=s.live.body;
  if(!b.face||b.gills||b.anchors?.length!==21||b.remaining||s.live.remaining||s.live.comm.trial)return s;
  return {...s,live:{...s.live,body:{...b,gills:Array(10).fill(0)}}};
}

export function enableWater(s){
  const b=s.live.body;
  if(!b.gills||b.water||b.anchors?.length!==21||b.remaining||s.live.remaining||s.live.comm.trial)return s;
  return {...s,live:{...s.live,body:{...b,water:[.94,.60,0,0,0,0,0,0,0,0]}}};
}

export function enableDigits(s){
  const b=s.live.body;
  if(!b.water||b.digits||b.anchors?.length!==21||b.remaining||s.live.remaining||s.live.comm.trial)return s;
  return {...s,live:{...s.live,body:{...b,digits:Array(18).fill(0)}}};
}

export function enableTank(s){
  const b=s.live.body;
  if(!b.digits||!b.water||b.tank||b.remaining||s.live.remaining||s.live.comm.trial)return s;
  return {...s,live:{...s.live,body:{...b,tank:[.5,b.water[2],.5,b.face?.[1]<0?1:0,b.water[4]]}}};
}

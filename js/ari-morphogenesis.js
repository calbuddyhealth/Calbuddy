// Stable cell identity slots; physical contacts evolve in continuous space.
// Each cell records its type and a quantized local delivery signal (not an energy balance).
(function(root){
  "use strict";
  const M=root.AriMechanogenesis,O=root.AriOrganogenesis, CM=O.cellMind, CS=O.collective, G=O.genetics, E=O.endocrine, H=O.hepatic, R=O.renal, AP=O.apoptosis, CNS=O.cns, CB=O.cerebellum, RH=O.rhythm, LOCO=O.locomotor, IMM=O.immune, SENSE=O.receptors, SKIN=O.skin, CT=O.connective, W=21, C=220, MAX=5000, LIMITS=[100,250,500,1000,1500,2500,5000], A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const BUD_DIRECTIONS=Array.from({length:18},(_,a)=>{const vertical=1-2*(a+.5)/18;return [vertical,a*Math.PI*(3-Math.sqrt(5)),Math.sqrt(1-vertical*vertical)];});
  const names=["Empty","Stem","Metabolic","Transport","Sensory","Repair","Support","Contractile"];
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), r=x=>Math.round(x*10000)/10000;
  const num=(x,max)=>Number.isFinite(x)?clamp(x,0,max):0, int=(x,max)=>Math.floor(num(x,max));
  const kind=x=>x>>3, signal=x=>(x&7)/7, cell=(k,q)=>k*8+Math.round(clamp(q)*7);
  const adj=Array.from({length:W*W},(_,i)=>[i%W>0?i-1:-1,i%W<W-1?i+1:-1,i>=W?i-W:-1,i<W*(W-1)?i+W:-1].filter(x=>x>=0));
  const baseDecode=b=>Array.from(b.grid,x=>A.indexOf(x)),decode=b=>O.effective(baseDecode(b),b.org), encode=g=>O.legacy(g).map(x=>A[x]).join("");
  const count=g=>g.reduce((n,x)=>n+(x>0?1:0),0);
  // R54 placed the head at +X, dorsal face at +Z. Bind once to actual
  // cells and follow those IDs as the muscles move and the tissue remodels.
  const landmarks=[
    [8,0,1,6],[9,0,0,7],
    ...[-1,1].map(s=>[8.6,1.9*s,.75,4]),
    ...[-1,1].flatMap(s=>[2.6,4.2,5.7].map(y=>[8,y*s,0,2])),
    ...[-1,1].flatMap(s=>[[-9,7.5*s,0,7],[.5,7.5*s,0,7]]),
    ...[-7,-9,-11,-13,-15,-17,-19].map(x=>[x,0,0,7])
  ];
  function bindAnatomy(g,p,prior){
    const used=new Set();
    return landmarks.map(([x,y,z,role],n)=>{
      const old=prior?.[n];
      let best=-1,score=Infinity;
      if(Number.isInteger(old)&&g[old]&&p[old]&&!used.has(old))best=old;
      else for(let i=0;i<g.length;i++){
        if(!g[i]||!p[i]||used.has(i))continue;
        const v=p[i],d=(v[0]-x)**2+(v[1]-y)**2+(v[2]-z)**2+(kind(g[i])===role?0:role===4||n===1?32:role===7?3:.8);
        if(d<score){score=d;best=i;}
      }
      used.add(best);return best;
    });
  }
  // A small spatial preference among already viable, fully paid buds.
  // Nutrient, stress, motor, connectivity and material gates stay upstream.
  function regionalGrowth(v){
    const [x,y,z]=v,t=Math.abs(y);
    if(x>6&&x<11&&t<3.4&&Math.abs(z)<1.9)return .035;
    if(x>5&&x<10&&t>=3.4&&t<7.8&&Math.abs(z)<1.4)return .03;
    if(x< -8&&t<1.8&&Math.abs(z)<1.8)return .025;
    if(t>6.5&&t<9&&Math.min(Math.abs(x+9),Math.abs(x-.5))<2)return .02;
    return 0;
  }
  // Six branchial fans pump dissolved waste into the existing habitat ledger.
  // Phase, drive, total export, energetic cost, then six local strokes.
  // One motor unit per digit. Each six-bit command shares a word with the
  // cell ID (+1, so zero means unbound). Keep assignments through rest.
  // Shared aquarium coordinates: horizontal lane, lift from bed, proximity
  // to glass, facing (0 right, 1 left), and fractional stroke. The tank is
  // a local frame within the existing resource map. Never credit a second
  // harvest, distance or energy transaction for travel in this frame.
  function tankPose(s,elapsed){
    const l=s.live,b=l.body,w=b.water;
    if(!w||!b.tank)return null;
    let [x,y,z,heading,phase]=b.tank;
    const smooth=v=>v*v*(3-2*v);
    const time=clamp(Number.isFinite(elapsed)?elapsed:0,0,360);
    const effort=w[6],mode=w[5],swim=mode===2;
    const enabled=!b.remaining&&!b.isolation&&mode&&effort>0&&b.org?.h?.[3]>0;
    const capacity=clamp(1-l.fatigue*.78)*clamp(.56+s.energy*.63);
    const speed=effort*capacity*(swim?.252:.099);
    const finish=(activity,stroke=0,turn=0)=>({
      pose:[x,y,z,heading,phase%1].map(v=>r(clamp(v))),activity,stroke,turn
    });
    if(!enabled||!speed){
      if(!b.remaining&&!b.isolation&&mode===0)y*=1-smooth(clamp(time/3));
      return finish('rest');
    }
    const seekAir=w[1]<.42,seekFood=s.energy<.56&&b.face?.[0]<4;
    let left=time;
    // Each bounded bout chooses cover, open water, or a sensed patch.
    // Identical snapshots and elapsed times yield the same route on all clients.
    for(let i=0;i<128;i++){
      const noise=k=>root.AriLife.noise(s.seed,s.tick+i,710+k);
      const side=x<.23?1:x>.77?0:seekFood?(b.face[1]>0?1:0):noise(1)>.5?1:0;
      const nearEdge=i%3!==1;
      const inset=nearEdge?.015+.135*noise(2):.22+.2*noise(2);
      const goal=side?1-inset:inset,span=Math.abs(goal-x);
      const facing=goal>x?0:1;
      const targetY=!swim?0:seekAir?.97:seekFood?.13:clamp(.06+.72*noise(3)+.18*w[2]);
      const targetZ=seekFood?.8:.08+.84*noise(4);
      const rotation=Math.abs(facing-heading)*(swim?1.12:1.52);
      const duration=Math.max(1.55,span/speed,Math.abs(targetY-y)*3);
      const pause=.65+noise(5)*(1.45+l.fatigue*4);
      const period=rotation+duration+pause;
      if(left>=period){
        left-=period;phase+=rotation*.55+duration*(swim?.92:.74);
        x=goal;y=targetY;z=targetZ;heading=facing;continue;
      }
      if(left<rotation){
        const u=left/rotation,sign=facing-heading;
        heading+=sign*smooth(u);phase+=left*.55;
        return finish('turn',.64,sign*Math.sin(Math.PI*u));
      }
      heading=facing;phase+=rotation*.55;
      const u=clamp((left-rotation)/duration),travel=smooth(u);
      const drive=Math.sin(Math.PI*u);
      x+=(goal-x)*travel;z+=(targetZ-z)*travel;
      y+=(targetY-y)*smooth(clamp(u*(swim?1.32:3)));
      phase+=duration*(swim?.92*u:.74*travel);
      if(u>=1)return finish('pause');
      if(!swim)return finish('walk',clamp(1.6*drive));
      const pulse=.5+.5*Math.cos((left-rotation)*3.7);
      return finish(seekAir?'surface':pulse<.24?'glide':seekFood?'forage':'swim',
        clamp((.18+.9*pulse)*(.26+.84*drive)));
    }
    return finish('pause');
  }
  function digitMotor(b,pos,prepared,net,action,isolation){
    if(!b.digits||!b.water||b.anchors?.length!==21)return null;
    const ids=prepared.paths?.integrated||[],used=new Set(),out=[];
    const idle=action===4||isolation||prepared.spontaneous||!prepared.work;
    if(idle)return b.digits.map(v=>v-v%64);
    for(let foot=0;foot<4;foot++){
      const anchor=pos[b.anchors[10+foot]],count=foot%2?4:5;
      if(!anchor)return null;
      for(let d=0;d<count;d++){
        const lane=d/(count-1)-.5,target=anchor[0]+2.6*lane;
        let best=-1,score=36;
        const last=(b.digits[out.length]>>6)-1;
        // A viable incumbent always scores below zero (36 - 40).
        // Skip the muscle scan only when it is guaranteed to win.
        const old=pos[last];
        if(old&&!used.has(last)&&ids.includes(last)&&
          (old[0]-target)**2+(old[1]-anchor[1])**2+.5*(old[2]-anchor[2])**2<=36)best=last;
        if(best<0)for(const i of ids){
          if(used.has(i)||!pos[i])continue;
          const p=pos[i],dist=(p[0]-target)**2+(p[1]-anchor[1])**2+.5*(p[2]-anchor[2])**2;
          if(dist>36)continue;
          const cost=dist-(i===last?40:0);
          if(cost<score){score=cost;best=i;}
        }
        if(best<0){out.push(0);continue;}
        used.add(best);
        // Motor work is already paid in prepare. Contact and strain modulate
        // each existing contraction without generating a second energy credit.
        const activation=prepared.active[best]||0;
        const pressure=clamp(net.pressure[best]||0),load=clamp(prepared.load?.[best]||0);
        const drive=clamp(activation/(.012+activation)*(.93+.24*pressure-.17*load));
        out.push((best+1)*64+Math.round(63*drive));
      }
    }
    return out;
  }
  function digitGrip(digits,phase){
    if(!digits||digits.some(v=>v<64))return null;
    let contact=0;
    for(let j=0;j<18;j++){
      const diagonal=j<5||j>=14;
      const stance=Math.max(0,Math.sin(phase*2*Math.PI+(diagonal?0:Math.PI)));
      contact+=digits[j]%64/63*(.32+.68*stance);
    }
    return clamp(contact/1.8);
  }
  // Read the same paid tissue in the shared step and the surface renderer.
  // Four limbs, seven axial stations and the trunk. Rebuild after growth,
  // tissue loss or anchor replacement. No independent training/state clock.
  function skeleton(b,p,ids,stiff,matrix){
    const a=b.anchors;
    if(!b.tank||a?.length!==21||a.some(i=>!p[i]))return null;
    const zones=Array.from({length:12},()=>({bone:0,tendon:0,ligament:0,pad:0}));
    const root=p[a[14]][0],span=Math.max(1,root-p[a[20]][0]);
    const [lig,tendon,pad]=matrix.density;
    for(const i of ids){
      if(!stiff[i]&&!lig[i]&&!tendon[i]&&!pad[i])continue;
      const x=p[i][0],y=p[i][1];
      const region=x<4&&x> -10.5&&Math.abs(y)>3
        ?(y>0?2:0)+(x> -3?1:0)
        :x<=root+1?4+Math.round(6*clamp((root-x)/span)):11;
      const z=zones[region];
      z.bone=Math.max(z.bone,stiff[i]||0);
      z.tendon=Math.max(z.tendon,(tendon[i]||0)/7);
      z.ligament=Math.max(z.ligament,(lig[i]||0)/7);
      z.pad=Math.max(z.pad,(pad[i]||0)/7);
    }
    for(const z of zones){
      z.support=clamp(z.bone*(.4+.35*z.tendon+.25*z.ligament));
      z.limit=.49-.14*z.ligament-.065*z.bone+.055*z.pad;
    }
    return {limbs:zones.slice(0,4),tail:zones.slice(4,11),trunk:zones[11]};
  }
  // Project successive caudal links onto rest lengths and limit relative
  // yaw. Preserve the original attachment and taper in the vertical plane.
  function articulate(base,posed,a,rig){
    let yaw=0;
    for(let j=1;j<7;j++){
      const i=a[14+j],prev=a[13+j],v=posed[i],q=posed[prev];
      const length=Math.hypot(base[i][0]-base[prev][0],base[i][1]-base[prev][1],base[i][2]-base[prev][2]);
      const limit=rig.tail[j].limit;
      const delta=Math.atan2(v[1]-q[1],q[0]-v[0])-yaw;
      yaw+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-limit,limit);
      const dz=clamp(v[2]-q[2],-.4*length,.4*length);
      const d=Math.sqrt(length*length-dz*dz);
      posed[i]=[q[0]-d*Math.cos(yaw),q[1]+d*Math.sin(yaw),q[2]+dz];
    }
  }
  // One local water column per shared body. Oxygen is normalized to one
  // reservoir in both compartments. Height is clearance above the local bed.
  // [dissolved, reserve, height, stroke fatigue, phase, gait, force, uptake, use, drag]
  function aquatic(b,pos,o,prepared,proposal,action,isolation,digits=null,rig=null){
    const w=b.water;
    if(!w||!b.gills||b.anchors?.length!==21)return null;
    const root=pos[b.anchors[14]],tip=pos[b.anchors[20]];
    if(!root||!tip)return null;
    let power=0;
    const phase=(w[4]+.32)%1;
    for(const i of prepared.paths?.integrated||[]){
      const x=clamp((root[0]-pos[i][0])/Math.max(1,root[0]-tip[0]));
      if(x>0){
        const side=pos[i][1]<root[1]?-1:1;
        power+=(prepared.active[i]||0)*x*(1+.65*side*Math.sin(2*Math.PI*(phase-x)));
      }
    }
    // Streamlining recovers only a fraction of drag losses. Quadratic
    // resistance increases with stroke speed. No passive thrust or extra work.
    const resistance=.16+.06*Math.sin(o.h[0]*.7+o.h[1]*.4);
    let drag=resistance;
    if(rig&&power>0){
      // A joint cannot transmit the part of the requested stroke beyond
      // its bend limit. Mineral and connective tissue govern transmission.
      let axial=0;
      for(let j=0;j<7;j++){
        const z=rig.tail[j],angle=.56*clamp(power*3)*Math.sin(2*Math.PI*(phase-j/7));
        axial+=z.support*Math.min(1,z.limit/Math.max(.001,Math.abs(angle)))/7;
      }
      const tuck=rig.limbs.reduce((sum,z)=>sum+z.support,0)/4;
      const speed=clamp(power*3);
      drag*=1-(.24*axial+.09*tuck+.07*rig.trunk.support)/(1+speed*speed);
    }
    const can=action!==4&&!isolation&&!prepared.spontaneous&&prepared.work>0&&proposal.attempted>0;
    const aerobic=clamp((w[1]-.08)/.32);
    const lift=can&&power>0&&aerobic>0&&w[3]<.72;
    const swim=lift&&(w[2]>0||w[3]<.22);
    const height=swim?clamp(w[2]+Math.min(.24,power*1.6)*aerobic):0;
    // Losing power mid-stroke requires settling before foot contact.
    const walk=can&&!swim&&(w[2]===0||w[3]>=.72);
    // Existing collision-tested motor command sets the speed ceiling.
    let grip=walk?digitGrip(digits,phase):null;
    if(rig&&grip>0){
      const bracing=rig.limbs.reduce((sum,z)=>sum+z.support,0)/4;
      grip=clamp(grip*(1+.07*bracing));
    }
    const speed=walk?(grip===null?Infinity:grip*.33):swim?Math.min(.33,power*1.5*(1-drag)*aerobic,prepared.work*65):0;
    const demand=proposal.attempted;
    if(can&&speed<demand){
      const attempt=Math.min(demand,speed),from=[o.h[0],o.h[1],o.h[10]||0];
      const m=O.move(o,...prepared.axis.map(x=>x*attempt)),target=O.patchPositions[action];
      const range=v=>Math.hypot(...target.map((x,i)=>x-v[i]));
      Object.assign(proposal,{movement:m,attempted:r(attempt),progress:r(range(from)-range([m[0],m[1],m[4]])),thrust:r(attempt),motorCost:r(prepared.work+.003*m[3])});
    }
    const gait=swim?2:walk?1:0;
    const drive=swim?clamp(power*3*(1-drag)/(1-resistance))*aerobic:walk?clamp(prepared.work*500)*(grip??1):0;
    return [w[0],w[1],r(height),r(clamp(w[3]+(swim?.16:-.17))),gait?r(phase):w[4],gait,r(drive),0,0,r(drag)];
  }
  function breathe(w,gills,work){
    const use=Math.min(w[1],r(.006+Math.min(.02,work*6)+.012*w[6]));
    const reserve=r(w[1]-use);
    const ventilation=gills.slice(4).reduce((a,v)=>a+v,0)/6;
    const uptake=r(Math.min(w[0],1-reserve,ventilation*.38*Math.max(0,w[0]-reserve)));
    const remaining=w[0]-uptake;
    w[0]=r(clamp(remaining+(.12+.10*w[2])*(1-remaining)));
    w[1]=r(reserve+uptake);w[7]=uptake;w[8]=use;
    return w;
  }
  function ventilate(b,net,flow,p,work,isolation){
    if(!b.gills||b.anchors?.length!==21)return null;
    const ids=b.anchors.slice(4,10),load=ids.reduce((v,i)=>v+(flow.waste[i]||0),0)/6;
    const drive=isolation===7?0:r(clamp((p.energy-.15)*4)*clamp(.24+7*load+.23*clamp(work/.002)+.32*clamp(p.fatigue||0)));
    const phase=r((b.gills[0]+.12+.18*drive)%1);
    let moved=0;
    const strokes=ids.map((i,k)=>{
      if(!net.adj[i]?.length||!flow.nut[i])return 0;
      const wave=.7+.3*Math.sin(phase*2*Math.PI-k%3*.52);
      const stroke=r(wave*drive*clamp(net.exposure[i]*2)*clamp(flow.nut[i]*2));
      // Only draw on this cell and its most loaded direct neighbor.
      let peer=net.adj[i][0];
      for(const j of net.adj[i])if(flow.waste[j]>flow.waste[peer])peer=j;
      for(const j of [i,peer]){
        const amount=Math.min(flow.waste[j],stroke*.004);
        flow.waste[j]-=amount;moved+=amount;
      }
      return stroke;
    });
    const cost=strokes.some(x=>x>0)?.0001:0;
    flow.excreted=r(flow.excreted+moved);flow.clearance=r(flow.clearance+moved);
    return [phase,drive,r(moved),cost,...strokes];
  }
  function seed(){const g=Array(W*W).fill(0);g[C]=cell(1,.7);return {v:1,scale:1,limit:1000,grid:encode(g),mech:M.pack(g,M.read(g).p,[]),org:O.pack(g,O.read(g)),cellMind:CM.pack(g,CM.read(g)),collective:CS.pack(g,CS.read(g)),genetics:G.pack(g,G.read(g)),material:1,births:0,losses:0,specialized:0,needs:[0,0,0,0,0,0],lastMatter:0,lastGrowth:0,lastEnergy:0,isolation:0,remaining:0};}
  function hydrate(b){
    if(b?.v!==1||typeof b.grid!=="string"||![W*W,1000,1500,2500,MAX].includes(b.grid.length))return seed();
    const g=decode(b).map(x=>x>=8&&x<64?x:0);g[C]=cell(1,g[C]?signal(g[C]):.7);
    // Migrate existing coordinates without changing cell IDs or specialization.
    // Reload only checks connectivity. Compute membrane and pressure once on first use.
    const rhythm=RH.read(g,b.rhythm),cerebellum=CB.read(g,b.cerebellum),connective=CT.read(g,b.connective),covering=SKIN.read(g,b.skin),sense=SENSE.read(g,b.rec),immunity=IMM.read(g,b.imm),brain=CNS.read(g,b.cns),renal=R.read(g,b.renal),death=AP.read(g,b.apo),liver=H.read(g,b.hep),hormone=E.read(g,b.endo),raw=M.read(g,b.mech),organ=O.read(g,b.org),mind=CM.read(g,b.cellMind),society=CS.read(g,b.collective),genes=G.read(g,b.genetics),net=M.graph(g,raw.p,false);
    const visited=new Set([C]),queue=[C];
    for(let k=0;k<queue.length;k++)for(const j of net.adj[queue[k]])if(!visited.has(j)&&queue.length<MAX){visited.add(j);queue.push(j);}
    for(let i=0;i<g.length;i++)if(!visited.has(i)){if(g[i]&&b.hep)H.retire(liver,i);g[i]=0;}
    const isolation=[2,3,4,5,6,7].includes(b.isolation)?b.isolation:0, remaining=isolation?int(b.remaining,12):0;
    return {...(b.axolotl===57&&Array.isArray(b.tank)&&b.tank.length===5&&b.tank.every(Number.isFinite)?{tank:b.tank.map(v=>clamp(v))}:{}),...(b.axolotl===57&&Array.isArray(b.digits)&&b.digits.length===18&&b.digits.every(v=>Number.isInteger(v)&&v>=0&&v<(MAX+1)*64)?{digits:b.digits.slice()}:{}),...(b.axolotl===57&&Array.isArray(b.water)&&b.water.length===10&&b.water.every(Number.isFinite)?{water:b.water.map((v,i)=>i===5?int(v,2):clamp(v))}:{}),...(b.axolotl===57&&Array.isArray(b.gills)&&b.gills.length===10&&b.gills.every(Number.isFinite)?{gills:b.gills.map(x=>clamp(x))}:{}),...(b.axolotl===57&&Array.isArray(b.face)&&b.face.length===7&&b.face.every(Number.isFinite)?{face:b.face.map((x,i)=>i===0?int(x,4):clamp(x,i===1||i===2?-1:0,1))}:{}),...(b.axolotl===57?{axolotl:57,anchors:bindAnatomy(g,raw.p,b.anchors)}:{}),...(b.skinRelease===55?{skinRelease:55}:{}),...([1,2].includes(b.unified)?{unified:b.unified}:{}),v:1,scale:1,limit:LIMITS.includes(b.limit)?b.limit:1000,grid:encode(g),mech:M.pack(g,raw.p,raw.e,raw.movement),org:O.pack(g,organ),cellMind:CM.pack(g,mind),collective:CS.pack(g,society),genetics:G.pack(g,genes),material:num(b.material,12),births:int(b.births,1e7),losses:int(b.losses,1e7),specialized:int(b.specialized,1e7),
      ...(b.circ?{circ:O.circulation.pack(O.circulation.read(b.circ))}:{}),...(b.endo?{endo:E.pack(g,hormone)}:{}),...(b.hep?{hep:H.pack(g,liver)}:{}),...(b.renal?{renal:R.pack(g,renal)}:{}),...(b.apo?{apo:AP.pack(g,death)}:{}),...(b.cns?{cns:CNS.pack(g,brain)}:{}),...(b.imm?{imm:IMM.pack(g,immunity)}:{}),...(b.rec?{rec:SENSE.pack(g,sense)}:{}),...(b.skin?{skin:SKIN.pack(g,covering)}:{}),...(b.connective?{connective:CT.pack(g,connective)}:{}),...(b.cerebellum?{cerebellum:CB.pack(g,cerebellum)}:{}),...(b.rhythm?{rhythm:RH.pack(g,rhythm)}:{}),...(b.loco?{loco:LOCO.pack(g,LOCO.read(decode(b),b.loco))}:{}),needs:Array.from({length:6},(_,i)=>num(b.needs?.[i],1)),lastMatter:num(b.lastMatter,2),lastGrowth:int(b.lastGrowth,1),lastEnergy:num(b.lastEnergy,.015),isolation:remaining?isolation:0,remaining};
  }
  // Capabilities arise solely from cell type, placement and delivery; loss changes actual runtime.
  const cache=new WeakMap(),geometries=new WeakMap(),roundCache=new WeakMap(),roundGeometries=new WeakMap();
  function geometry(b,adaptive=true){const memo=adaptive?geometries:roundGeometries;if(memo.has(b))return memo.get(b);const g=decode(b),raw=M.read(g,b.mech),view={...raw,g,organ:O.read(g,b.org),net:M.graph(g,raw.p,true,adaptive)};memo.set(b,view);return view;}
  function inspect(b,adaptive=true){
    const memo=adaptive?cache:roundCache;if(memo.has(b))return memo.get(b);
    const {g,p,e,organ,net,movement}=geometry(b,adaptive),counts=Array(8).fill(0),strength=Array(8).fill(0);let total=0,poor=0,tissues=0,largest=0;
    const seen=new Set();
    for(let i=0;i<g.length;i++)if(g[i]){
      const k=kind(g[i]),q=signal(g[i]),neighbors=net.adj[i],exposed=net.exposure[i];
      counts[k]++;total+=q;if(q<.43)poor++;
      const viable=.35+.65*q;
      if(k===2||k===4)strength[k]+=viable*(.3+.7*exposed);
      if(k===3)strength[k]+=viable*Math.min(1,neighbors.length/2);
      if(k===5)strength[k]+=viable*(.8+.2*e[i]);
      if(k>1&&!seen.has(i)){
        let cluster=[i];seen.add(i);
        for(let z=0;z<cluster.length;z++)for(const j of net.adj[cluster[z]])if(kind(g[j])===k&&!seen.has(j)){seen.add(j);cluster.push(j);}
        if(cluster.length>=3){tissues++;largest=Math.max(largest,cluster.length);}
      }
    }
    const n=counts.slice(1).reduce((a,x)=>a+x,0);
    const f=[0,0,...[2,3,4,5].map(k=>b.remaining&&b.isolation===k?0:clamp(strength[k]/((k===3?6:8)*Math.max(1,n/100))))];
    const depths=net.ids.map(i=>p[i][2]||0),depthSpan=r(Math.max(...depths)-Math.min(...depths));
    const shapes=net.ids.map(i=>net.shapes[i]);
    const membrane={deformedCells:shapes.filter(x=>x.compliance>0).length,meanStrain:r(shapes.reduce((a,x)=>a+x.strain,0)/n),meanAspect:r(shapes.reduce((a,x)=>a+x.aspect,0)/n),meanPackingGain:r(shapes.reduce((a,x)=>a+x.gain,0)/n),meanExchange:r(shapes.reduce((a,x)=>a+x.surface,0)/n)};
    const metrics={n,dimension:3,membrane,circulation:O.circulation.read(b.circ),endocrine:E.inspect(g,b.endo),hepatic:H.inspect(g,b.hep),renal:R.inspect(g,b.renal),apoptosis:AP.inspect(g,b.apo),cns:CNS.inspect(g,b.cns),cerebellum:CB.inspect(g,b.cerebellum),rhythm:RH.inspect(g,b.rhythm),...(b.loco?{locomotor:LOCO.inspect(g,b.loco)}:{}),immune:IMM.inspect(g,b.imm),receptors:SENSE.inspect(g,b.rec),skin:SKIN.inspect(g,net,organ,b.skin),connective:CT.inspect(g,p,net,organ,b.connective),cellMind:CM.inspect(g,b.cellMind),collective:CS.inspect(g,net,b.collective),genetics:G.inspect(g,net,organ,b.genetics),depthSpan,depthLayers:new Set(depths).size,limit:b.limit||MAX,checks:net.checks,counts,delivery:r(total/n),poor:r(poor/n),tissues,largest,contacts:net.contacts,pressure:r(net.ids.reduce((a,i)=>a+net.pressure[i],0)/n),matrix:r(net.ids.reduce((a,i)=>a+e[i],0)/n),movement,...O.inspect(g,net,organ,b.remaining?b.isolation:0,p),metabolism:f[2],transport:f[3],sensing:f[4],repair:f[5]};memo.set(b,metrics);return metrics;
  }
  const capabilities=inspect;
  // R43: prospective developmental clearances, not prebuilt limbs. The
  // reserved volume is a short open passage beside an actual reinforced
  // support contact; its direction is derived from a threatened birth.
  // No existing cell, matrix, specialization or force is changed here.
  const CORRIDOR_RADIUS=.72,CORRIDOR_MIN=.62,CORRIDOR_LEVELS=[0,.04,.085],CORRIDOR_LIMIT=32;
  const sub=(a,b)=>a.map((v,d)=>v-b[d]), dot=(a,b)=>a.reduce((s,v,d)=>s+v*b[d],0),
    scale=(a,x)=>a.map(v=>v*x), plus=(a,b)=>a.map((v,d)=>v+b[d]),
    unitVector=a=>{const d=Math.hypot(...a);return d>.001?scale(a,1/d):null;},
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function passageDistance(point,start,end){
    const axis=sub(end,start),n=dot(axis,axis),t=n?clamp(dot(sub(point,start),axis)/n):0;
    return M.dist(point,plus(start,scale(axis,t)));
  }
  function corridorFrame(g,p,net,e){
    if(!e||![e.i,e.j,e.a,e.b].every(i=>Number.isInteger(i)&&i>=0&&(e.type==="frontier"?!!g[i]:[6,7].includes(kind(g[i]))))||!net.adj[e.i]?.includes(e.j)||!net.adj[e.i]?.includes(e.a)||!net.adj[e.j]?.includes(e.b))return null;
    if(e.type!=="frontier"&&e.roles&&[e.i,e.j,e.a,e.b].some((id,k)=>kind(g[id])!==e.roles[k]))return null;
    const axis=unitVector(sub(p[e.j],p[e.i]));if(!axis)return null;
    const ref=sub(p[e.a],p[e.i]),v=unitVector(sub(ref,scale(axis,dot(ref,axis))));if(!v)return null;
    const w=cross(axis,v),mid=scale(plus(p[e.i],p[e.j]),.5);
    return {axis,v,w,mid};
  }
  function corridorPose(g,p,net,e,links){
    const frame=corridorFrame(g,p,net,e);
    const link=links?.get(CT.key(e?.i,e?.j));
    if(!frame||(e.type!=="frontier"&&(!link||(e.type==="tendon"?!link.values[1]:!link.values[0]||!link.values[2])))||!Number.isFinite(e.u)||!Number.isFinite(e.v))return null;
    const rad=unitVector(plus(scale(frame.v,e.u),scale(frame.w,e.v)));if(!rad)return null;
    const start=plus(frame.mid,scale(rad,.76)),end=plus(frame.mid,scale(rad,1.46)),center=scale(plus(start,end),.5);
    if([...start,...end].some((x,d)=>Math.abs(x)>29)||end[2]<-8||end[2]>7.75)return null;
    // Actual continuous segment clearance, not sparse samples or an empty
    // storage identity. The outer end is open to the surrounding medium.
    const near=net.index.query(center,.35+CORRIDOR_RADIUS+.5);
    const clearance=Math.min(1.20,...near.map(i=>passageDistance(p[i],start,end)));
    const endClear=Math.min(1.20,...net.index.query(end,1.2).map(i=>M.dist(end,p[i])));
    const angle=(a,i,j)=>{const u=sub(p[a],p[i]),v=sub(p[j],p[i]),m=Math.hypot(...u)*Math.hypot(...v);return m>.001?Math.acos(clamp(dot(u,v)/m,-1,1)):0;};
    // Adapt passage radius to actual unoccupied space, but never re-label
    // an already blocked passage as open. Tracked radius stays fixed.
    const radius=Number.isFinite(e.radius)?clamp(e.radius,CORRIDOR_MIN,CORRIDOR_RADIUS):Math.min(CORRIDOR_RADIUS,Math.floor(clearance*100)/100,Math.floor((endClear-.16)*100)/100);
    const outer=radius+.16;
    return {start,end,clearance,endClear,radius,outer,open:radius>=CORRIDOR_MIN&&clearance>=radius&&endClear>=outer,angles:[angle(e.a,e.i,e.j),angle(e.b,e.j,e.i)]};
  }
  function blocksPassage(point,pose){return passageDistance(point,pose.start,pose.end)<pose.radius||M.dist(point,pose.end)<pose.outer;}
  function corridorMonitor(g,p,net,links,prior){
    if(!prior)return null;
    const pose=corridorPose(g,p,net,prior,links);
    return {key:prior.key,type:prior.type,retained:!!pose,open:!!pose?.open,clearance:pose?r(pose.clearance):0,
      bend:pose&&Array.isArray(prior.angles)?r((Math.abs(pose.angles[0]-prior.angles[0])+Math.abs(pose.angles[1]-prior.angles[1]))/2):0,pose};
  }
  function corridorCandidates(list,candidate){
    // Retain only a bounded bank of the highest existing viable candidates;
    // no second growth traversal or alternative physics simulation.
    if(list.length>=CORRIDOR_LIMIT&&candidate.value<=list[list.length-1].value)return;
    const same=list.findIndex(x=>M.dist(x.candidate,candidate.candidate)<.18);
    if(same>=0){if(candidate.value<=list[same].value)return;list.splice(same,1);}
    const at=list.findIndex(x=>candidate.value>x.value);
    if(at<0)list.push(candidate);else list.splice(at,0,candidate);
    if(list.length>CORRIDOR_LIMIT)list.pop();
  }
  function corridorProposal(g,p,net,prepared,flow,links,base,need,prior){
    if(!base||!links||need<.08||!prepared.work)return null;
    const integrated=new Set(prepared.paths.integrated);
    const supplied=i=>(flow.nut[i]||0)>=.70&&(flow.waste[i]||0)<.18;
    const supportCell=i=>supplied(i)&&kind(g[i])===6&&(prepared.stiff[i]||0)>=3/7;
    const motorCell=i=>supplied(i)&&kind(g[i])===7&&integrated.has(i);
    const active=i=>motorCell(i)&&(prepared.active[i]||0)>.005;
    const motor=i=>active(i)||net.adj[i].some(active);
    const support=i=>net.adj[i].filter(supportCell);
    const tissue=i=>net.adj[i].filter(j=>supportCell(j)||motorCell(j));
    // Early growth-front contacts can be protected before they mineralize.
    // They are not called joints: a developing stem must be within two
    // actual contact hops of an active motor and a mineralized support.
    const frontierCell=i=>supplied(i)&&[1,6,7].includes(kind(g[i]));
    const motorNearby=i=>motor(i)||net.adj[i].some(motor);
    const supportNearby=i=>supportCell(i)||support(i).length>0||net.adj[i].some(j=>support(j).length>0);
    const quality=e=>{
      if(!net.adj[e.i]?.includes(e.j)||!supplied(e.i)||!supplied(e.j))return 0;
      if(e.type==="frontier"){
        if(!frontierCell(e.i)||!frontierCell(e.j)||![e.i,e.j].some(i=>kind(g[i])===1)||!(motorNearby(e.i)||motorNearby(e.j))||!(supportNearby(e.i)||supportNearby(e.j)))return 0;
        return .72*need*Math.max(.12,prepared.load[e.i]||0,prepared.load[e.j]||0)*(.25+.75*Math.max(net.exposure[e.i],net.exposure[e.j]));
      }
      if(!(motor(e.i)||motor(e.j)))return 0;
      const hinge=supportCell(e.i)&&supportCell(e.j),tendon=supportCell(e.i)&&active(e.j)||supportCell(e.j)&&active(e.i);
      if(!hinge&&!tendon)return 0;
      if(hinge&&(support(e.i).length<2||support(e.j).length<2))return 0;
      if(tendon&&(tissue(e.i).length<2||tissue(e.j).length<2))return 0;
      return need*Math.max(prepared.load[e.i]||0,prepared.load[e.j]||0)*(.25+.75*Math.max(net.exposure[e.i],net.exposure[e.j]));
    };
    // Keep an established moving-frame corridor if the next normal birth
    // threatens it and the same live support/active motor path still exists.
    const priorPose=prior&&quality(prior)>.015?corridorPose(g,p,net,prior,links):null;
    if(priorPose?.open&&blocksPassage(base.candidate,priorPose))return {track:prior,pose:priorPose};
    const near=net.index.query(base.candidate,1.8).filter(frontierCell).sort((i,j)=>M.dist(p[i],base.candidate)-M.dist(p[j],base.candidate)||i-j).slice(0,12);
    const evaluated=new Set();let best=null;
    for(const i of near)for(const j of net.adj[i].filter(frontierCell)){
      const key=CT.key(i,j);if(evaluated.has(key))continue;evaluated.add(key);
      if(evaluated.size>48)break;
      const link=links.get(key),e=link||{i:Math.min(i,j),j:Math.max(i,j),key};
      const type=supportCell(e.i)&&supportCell(e.j)&&link?.values[0]&&link.values[2]?"hinge":link?.values[1]&&[e.i,e.j].some(supportCell)&&[e.i,e.j].some(active)?"tendon":"frontier";
      const q=quality({...e,type});if(q<=.015)continue;
      // Different reference struts at each end allow a genuine relative
      // angular measurement. Common braces cannot be mislabeled hinges.
      const pick=(x,y)=>(type==="hinge"?support(x):type==="tendon"?tissue(x):net.adj[x].filter(supplied)).filter(h=>h!==y&&!net.adj[y].includes(h)).sort((a,b)=>a-b)[0];
      const a=pick(e.i,e.j),b=pick(e.j,e.i);
      if(a===undefined||b===undefined||a===b)continue;
      const track={key,i:e.i,j:e.j,a,b,type,roles:[e.i,e.j,a,b].map(i=>kind(g[i]))},f=corridorFrame(g,p,net,track);if(!f)continue;
      const d=sub(base.candidate,f.mid),u=dot(d,f.v),v=dot(d,f.w),rad=Math.hypot(u,v);
      if(rad<.65||rad>2.15||Math.abs(dot(d,f.axis))>.85)continue;
      track.u=r(u/rad);track.v=r(v/rad);
      const pose=corridorPose(g,p,net,track,links);
      if(!pose?.open||!blocksPassage(base.candidate,pose))continue;
      track.radius=pose.radius;const score=q*(.65+.35*clamp((pose.clearance-CORRIDOR_MIN)/.3));
      if(!best||score>best.score)best={track,pose,score};
    }
    return best;
  }
  function corridorLevel(mode,old,feasible){
    if(mode==="observe")return 0;
    if(mode==="fixed"||mode==="protected")return 2;
    const n=[0,1,2].map(i=>Math.min(255,Math.max(0,Number(old?.trials?.[i])||0))),q=[0,1,2].map(i=>clamp(Number(old?.q?.[i])||0,-1,1));
    const unexplored=[1,2,0].find(i=>feasible.includes(i)&&n[i]===0);if(unexplored!==undefined)return unexplored;
    const total=n.reduce((a,b)=>a+b,0),scores=q.map((x,i)=>feasible.includes(i)?x+.08*Math.sqrt(Math.log(total+2)/(n[i]+1)):-Infinity);
    return scores.indexOf(Math.max(...scores));
  }
  function corridorChoose(g,p,net,prepared,flow,links,base,bank,need,mode,prior){
    const proposal=corridorProposal(g,p,net,prepared,flow,links,base,need,prior?.track);
    if(!proposal)return {best:base,trial:null};
    const {track,pose}=proposal;
    // Same already-paid birth, supply signal, contact redundancy and parent
    // role. Only redirect within a bounded margin of the standard score.
    const protect=mode==="protected"||mode==="protectedAdaptive";
    const roleCounts=x=>{const counts=Array(8).fill(0);for(const j of x.parents||[])counts[kind(g[j])]++;return counts;};
    const baselineRoles=protect?roleCounts(base):null;
    const localPreserved=x=>!protect||(x.parent===base.parent&&M.dist(x.candidate,base.candidate)<=1.15&&roleCounts(x).slice(2).every((v,i)=>v>=baselineRoles[i+2]));
    const find=level=>bank.find(x=>x.q>=base.q&&x.contacts>=base.contacts&&kind(g[x.parent])===kind(g[base.parent])&&localPreserved(x)
      &&(flow.nut[x.parent]||0)>=(flow.nut[base.parent]||0)-.035
      &&base.value-x.value<=CORRIDOR_LEVELS[level]+1e-9&&!blocksPassage(x.candidate,pose));
    const adaptive=mode==="adaptive"||mode==="protectedAdaptive",alternatives=mode==="observe"?[null,null,null]:[null,adaptive?find(1):null,find(2)];
    const feasible=[0,...[1,2].filter(i=>alternatives[i])],level=corridorLevel(mode,prior,feasible),alternate=alternatives[level];
    const best=alternate||base,clearance=Math.min(pose.clearance,passageDistance(best.candidate,pose.start,pose.end));
    return {best,trial:{track:{...track,angles:pose.angles.map(r)},level,explored:adaptive&&feasible.length>1,redirected:!!alternate,clearance:r(clearance),
      open:clearance>=pose.radius&&Math.min(pose.endClear,M.dist(best.candidate,pose.end))>=pose.outer,
      before:r(pose.clearance),scoreLoss:r(Math.max(0,base.value-best.value)),q:best.q,baseQ:base.q,
      contacts:best.contacts,baseContacts:base.contacts}};
  }
  function corridorOutcome(old,mode,evidence,t,action,netReturn,stock){
    const prior=old?.mode===mode?old:{},trials=[0,1,2].map(i=>Math.min(255,Math.max(0,Number(prior.trials?.[i])||0))),q=[0,1,2].map(i=>clamp(Number(prior.q?.[i])||0,-1,1));
    const monitor=evidence?.monitor,trial=evidence?.trial,pending=prior.pending,adaptive=mode==="adaptive"||mode==="protectedAdaptive";
    let credit=0,updated=0;
    // One-cycle same-resource observational feedback, not causal attribution;
    // geometry alone cannot earn intrinsic reward. Do not use predicted harvest.
    if(adaptive&&pending?.tick===t-1&&pending.action===action&&action!==4&&monitor?.key===pending.key&&Number.isInteger(pending.level)&&pending.level>=0&&pending.level<=2){
      const delta=netReturn-pending.netReturn;
      credit=r(clamp(!monitor.retained?-.16:delta<=0?8*delta:monitor.open&&monitor.bend>.002&&stock>=-.002?8*delta:0,-1,1));
      q[pending.level]=r(.8*q[pending.level]+.2*credit);updated=1;
    }
    if(trial&&(!adaptive||trial.explored||trial.redirected))trials[trial.level]=Math.min(255,trials[trial.level]+1);
    const add=(k,v)=>Math.min(1e9,(prior[k]||0)+v);
    // Track only one small local passage for six eligible time steps. The
    // passage follows its reference struts; it is not frozen in world space.
    const repeat=prior.track?.key===trial?.track.key,track=trial?{...trial.track,until:repeat?prior.track.until:t+6}:
      monitor?.retained&&monitor.open&&prior.track?.until>t?{...prior.track,angles:monitor.pose.angles.map(r)}:null;
    return {v:1,mode,q,trials,track:track&&track.until>t?track:null,cycles:add("cycles",1),growth:add("growth",evidence?.growth?1:0),
      threats:add("threats",trial?1:0),frontierThreats:add("frontierThreats",trial?.track.type==="frontier"?1:0),frontierRedirects:add("frontierRedirects",trial?.track.type==="frontier"&&trial.redirected?1:0),redirected:add("redirected",trial?.redirected?1:0),preserved:add("preserved",trial?.open?1:0),fallback:add("fallback",trial&&!trial.redirected?1:0),
      samples:add("samples",monitor?1:0),openSamples:add("openSamples",monitor?.open?1:0),lost:add("lost",monitor&&!monitor.retained?1:0),
      bends:add("bends",monitor?.retained&&monitor.bend>.002?1:0),openBends:add("openBends",monitor?.open&&monitor.bend>.002?1:0),jointOpenBends:add("jointOpenBends",monitor?.type!=="frontier"&&monitor?.open&&monitor.bend>.002?1:0),
      bendTotal:r(add("bendTotal",monitor?.bend||0)),scoreLoss:r(add("scoreLoss",trial?.scoreLoss||0)),creditUpdates:add("creditUpdates",updated),positive:add("positive",credit>0?1:0),negative:add("negative",credit<0?1:0),lastTrial:trial?{...trial,track:undefined}:null,
      pending:adaptive&&trial?.redirected?{tick:t,action,key:trial.track.key,level:trial.level,netReturn}:null};
  }
  const corridors=Object.freeze({pose:corridorPose,proposal:corridorProposal,choose:corridorChoose,monitor:corridorMonitor,outcome:corridorOutcome,record:corridorCandidates,distance:passageDistance});
  function develop(s,p,cues,env,thinking,t,action=4,gait=1,adaptive=true,learning=true,cooperation=true,genetic=true,developmental=true,circulation=true,endocrine=true,hepatic=true,renal=true,programmed=true,neural=true,immunity=true,sensory=true,integument=true,connective=true,cerebellar=true,spontaneous=true,bioelectric=true,locomotionAdaptive=true){
    const b=s.live.body,view=geometry(b,adaptive),g=view.g,stats=inspect(b,adaptive),noise=(i,j)=>root.AriLife.noise(s.seed,t+i,j);
    // Matter enters only through resource acquisition. It is distinct from energy.
    const matter=r(clamp(p.ambient*23+p.harvest*12,0,2));
    let material=Math.min(12,b.material+matter),births=b.births,losses=b.losses,specialized=b.specialized;
    let n=stats.n,spent=0,grew=0;
    const raw={p:view.p.map(a=>a.slice()),e:view.e},organ=view.organ,initialNet=view.net,isolation=b.remaining?b.isolation:0;
    const activity=p.metabolicActivity??1,workEnergy=p.energy*(.45+.55*activity);
    const genes=G.read(g,b.genetics);
    if(genetic)genes.t[3]++;
    const social=CS.signal(g,initialNet,organ,b.collective,learning&&cooperation&&workEnergy>=.20,workEnergy,{tick:t,rest:action===4,cellMind:b.cellMind});
    const sensePlan=sensory?p.receptorPlan:null,senseState=sensePlan?.state||(b.rec?SENSE.read(g,b.rec):null);
    if(!sensePlan&&senseState){const old=senseState.t.slice();senseState.t.fill(0);for(const i of [15,16,18,19,20,23])senseState.t[i]=old[i];}
    // Before the mechanics solve these controllers share identical
    // geometry, mineralization and isolation. Never reuse across cycles.
    const sharedPaths=O.integration(g,initialNet,organ,isolation);
    const rhythmWork=RH.plan(g,raw.p,initialNet,organ,p,env,thinking,action,b.rhythm,isolation,noise,t,spontaneous&&neural,sharedPaths);
    const brainPlan=neural?CNS.plan(g,initialNet,organ,{...p,motorPractice:rhythmWork,immuneAlerts:immunity&&!isolation?IMM.alerts(g,initialNet,organ,b.imm,b.apo):null,receptorAlerts:sensePlan?.alerts},action,b.cns,isolation,bioelectric):null;
    const coordination=CB.plan(g,initialNet,organ,p,action,b.cerebellum,brainPlan,b.rhythm?.t?.[8]===2?{attempt:0,lastProgress:0}:s.live.nav,isolation,noise,t,cerebellar&&neural&&sensory,rhythmWork,sharedPaths);
    const plan=CM.plan(g,initialNet,organ,b.cellMind,noise,workEnergy,learning,social,brainPlan);
    const prepared=O.prepare(g,raw.p,initialNet,organ,workEnergy,action,t,cues,isolation,gait,plan.actions,genetic?genes.alleles:null,developmental,brainPlan,coordination.corrections,rhythmWork,p.intrinsicAnatomy||0,sharedPaths);
    if(b.unified&&prepared.work&&!prepared.spontaneous){
      // Ease contraction as fatigue rises. No change to energy or fatigue accounting.
      const limit=b.unified===2 ? .002-.00025*clamp(s.live.fatigue/.09) : .0019;
      const ratio=Math.min(1,limit/prepared.work);
      if(ratio<1){for(const i of initialNet.ids)prepared.active[i]*=ratio;prepared.contraction*=ratio;prepared.work=limit;}
    }
    if(p.habitat?.pressure>0){
      const drag=prepared.environmentDrag||[];
      prepared.environmentDrag=initialNet.ids.reduce((a,i)=>(a[i]=clamp((drag[i]||0)+.35*p.habitat.pressure*(.5+O.rhythm.medium(organ,raw.p[i])),0,.95),a),[]);
    }
    const loco=locomotionAdaptive&&(prepared.work>0||b.loco)?LOCO.plan(g,raw.p,initialNet,organ,prepared,p,action,b.loco,isolation,noise,t,true,genetic?genes.alleles:null):b.loco?{state:LOCO.read(g,b.loco),active:false}:null;
    if(loco?.active&&p.embodiedLocomotion)prepared.embodiedLocomotion=p.embodiedLocomotion;
    if(p.environmentPhysics==="reaction")prepared.environmentPhysics="reaction";
    // Mineral deposition requires acquired matter. Do not create support material from nothing.
    if(material<prepared.mineralCost*100){prepared.stiff=organ.stiff.slice();prepared.mineralCost=0;}
    material-=prepared.mineralCost*100;
    const covering=SKIN.plan(g,initialNet,organ,p,b.skin,material,prepared.load,isolation,integument,b.skinRelease===55);
    material-=covering.matter;spent+=covering.cost;
    const connectiveWork=CT.plan(g,raw.p,initialNet,organ,prepared,p,b.connective,material,isolation,t,connective);
    material-=connectiveWork.matter;spent+=connectiveWork.cost;
    let differentiationEvidence=null;
    if(p.differentiationMode&&developmental&&adaptive&&!isolation&&action!==4){
      const memory=p.developmentMemoryMode?{mode:p.developmentMemoryMode,tick:t,raw:s.live.developmentMemoryLab,context:O.developmentalMemory.context(g,initialNet,p,p.differentiationNeed,action,env)}:null;
      const args=[g,raw.p,initialNet,organ,prepared,p,connectiveWork,s.live.differentiationLab,p.differentiationMode,t,p.differentiationNeed,memory];
      differentiationEvidence={...O.differentiation.plan(...args),...O.differentiation.profile(...args)};
    }
    if(differentiationEvidence?.applied)spent+=differentiationEvidence.trial.fee;
    const jointPlan=p.jointMode&&developmental&&connectiveWork.enabled&&!isolation?O.joints.plan(g,raw.p,initialNet,organ,prepared,p,connectiveWork.links,s.live.jointLab,p.jointMode,action,t,p.jointNeed):null;
    const motion=M.relax(g,raw.p,raw.e,noise,cues,workEnergy,isolation===5,{...prepared,reuseForces:!!p.protectMotor,isolateSupport:isolation===6,skinSeal:covering.gates?.seal,connectiveLinks:connectiveWork.links,...(differentiationEvidence?.profile?{differentiationProfile:differentiationEvidence.profile}:{}),...(jointPlan?.contact?{jointContact:jointPlan.contact}:{})},adaptive,initialNet),matrix=motion.e;
    // Within the same solve cell states and roles are unchanged. When
    // quantization left every point unchanged, reuse the initial graph.
    const sameGeometry=p.economics&&initialNet.ids.every(i=>{
      const a=view.p[i],b=motion.p[i];
      return a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2];
    });
    let pos=motion.p,net=sameGeometry?initialNet:M.graph(g,pos,true,adaptive,p.protectMotor?view:null),bodyMovement=motion.movement,remodelEvidence=null;
    if(differentiationEvidence?.profile)differentiationEvidence=O.differentiation.profileFinish(g,pos,net,differentiationEvidence,motion);
    // Existing successful mechanics have absolute precedence. The optional
    // remodeling trial happens AFTER the ordinary solve and never enters the
    // locomotion/rhythm/motor learner as additional thrust or drift.
    if(p.remodelMode&&developmental&&adaptive&&connectiveWork.enabled&&!isolation&&action!==4&&p.energy>.60&&p.reserve>=.085&&p.fatigue<.36){
      const old=s.live.remodelLab?.mode===p.remodelMode?s.live.remodelLab:null,monitor=M.remodelMonitor(g,net,old?.pending,t);
      const stalled=motion.movement<1e-9&&!motion.practiceDeformation;
      remodelEvidence={stalled,monitor};
      if(stalled){
        const trial=M.passiveRemodel(g,pos,net,organ,prepared,{...p,need:p.remodelNeed},connectiveWork.links,old,p.remodelMode,t);
        remodelEvidence={...remodelEvidence,...trial.evidence};
        if(trial.evidence.applied){pos=trial.p;net=trial.net;bodyMovement+=trial.movement;}
      }
    }
    const jointEvidence=jointPlan?O.joints.finish(g,motion.p,pos===motion.p?net:M.graph(g,motion.p,true,adaptive),jointPlan,motion):null;
    const corridorEnabled=p.corridorMode&&developmental&&connectiveWork.enabled&&!isolation&&action!==4&&p.energy>.60&&p.reserve>=.085&&p.fatigue<.36;
    const corridorPrior=corridorEnabled&&s.live.corridorLab?.mode===p.corridorMode?s.live.corridorLab:null;
    const corridorTrack=corridorPrior?.track?.until>=t?corridorPrior.track:null;
    const corridorEvidence=corridorEnabled?{growth:false,trial:null,monitor:corridorMonitor(g,pos,net,connectiveWork.links,corridorTrack)}:null;
    // Whole-body relaxation shifts the centroid even without propulsion.
    // Only active muscle traction can translate this trial body.
    if(b.unified&&!prepared.spontaneous)motion.drift=[0,0,0];
    const locomotion=(p.crawlTrial || O.locomote)(g,raw.p,initialNet,organ,prepared,motion,action,isolation,gait);
    const digits=digitMotor(b,raw.p,prepared,initialNet,action,isolation);
    const rig=connectiveWork.enabled&&action!==4&&!isolation&&!prepared.spontaneous&&prepared.work>0&&locomotion.attempted>0
      ?skeleton(b,raw.p,initialNet.ids,prepared.stiff,connectiveWork.state):null;
    const water=aquatic(b,raw.p,organ,prepared,locomotion,action,isolation,digits,rig),movement=locomotion.movement;
    const hormone=endocrine?E.plan(g,net,organ,p,b.limit||MAX,material,b.endo,isolation):null;
    const flow=O.flow(g,net,organ,p.energy,p,cues,env,isolation,plan.actions,social,genetic?genes.alleles:null,circulation?{tick:t,prior:b.circ}:null,hormone,hepatic?{prior:b.hep}:null,renal?{prior:b.renal}:null,covering.enabled?SKIN.gates(g,net,organ,covering.state):null);
    if(loco?.active)LOCO.learn(loco,g,net,prepared,motion,locomotion,flow);
    SKIN.finish(g,net,organ,flow,covering,prepared.load,action,locomotion,isolation);
    const gills=ventilate(b,net,flow,p,prepared.work,isolation);
    if(water&&gills)breathe(water,gills,prepared.work);
    if(gills)spent+=gills[3];
    CT.finish(g,pos,net,flow,connectiveWork);
    CB.learn(coordination,g,net,prepared,locomotion,flow);spent+=coordination.cost;
    RH.learn(rhythmWork,g,net,prepared,motion,locomotion,flow);spent+=rhythmWork.cost;
    const immuneWork=immunity?IMM.process(g,net,flow,p,b.imm,b.apo,isolation,hormone,brainPlan,t):null;
    const immuneState=immuneWork?.state||(b.imm?IMM.read(g,b.imm):null);
    if(!immuneWork&&immuneState){const cycles=immuneState.t[7];immuneState.t.fill(0);immuneState.t[7]=cycles;}
    if(immuneWork){flow.clearance=r(flow.clearance+immuneWork.clearance);flow.flux=r(flow.flux+immuneWork.flux);}
    const learned=CM.learn(g,initialNet,plan,flow,flow.effort),collective=CS.learn(g,initialNet,plan,social,flow,flow);
    spent+=learned.cost+collective.cost+(flow.circulation?.cost||0)+(hormone?.cost||0)+(flow.hepatic?.cost||0)+(flow.renal?.cost||0)+(brainPlan?.cost||0)+(immuneWork?.cost||0)+(sensePlan?.cost||0);
    const brain=CNS.learn(g,initialNet,brainPlan,plan,flow,locomotion)?.state||(b.cns?CNS.read(g,b.cns):null);
    const kidney=flow.renal?.state||(b.renal?R.read(g,b.renal):null);
    const liver=flow.hepatic?.state||(b.hep?H.read(g,b.hep):null);
    if(hormone){hormone.state.t[11]=flow.maintenanceSaved;hormone.state.t[12]=flow.endocrineClearance;}
    const circ=flow.circulation;
    const mechanical=developmental?O.developmentalStress(g,pos,net,organ,action):null;
    const localFitness=i=>G.fitness(flow,net,i)+(developmental?.14*clamp((initialNet.pressure[i]||0)-(net.pressure[i]||0),-.5,.5):0);
    const local={stiff:prepared.stiff,exc:prepared.exc,nut:flow.nut,waste:flow.waste,h:[...movement.slice(0,4),prepared.work,flow.flux,flow.clearance,flow.intake,prepared.contraction,r(net.ids.reduce((a,i)=>a+prepared.load[i],0)/n),movement[4]]};
    spent+=.001*bodyMovement+.002*clamp((p.energy-.18)/.5)*net.ids.reduce((a,i)=>a+net.shapes[i].strain,0)/n+prepared.work+prepared.mineralCost+.003*movement[3];
    const cog=p.cognitive||{work:0,gap:0,memory:0};
    const needs=[
      clamp(.23+Math.max(0,.81-p.energy)*1.4+Math.max(0,.20-p.reserve)*.9-stats.metabolism*.24+.18*(1-stats.metabolism)),
      clamp(.12+stats.poor*.54+Math.min(.43,(n-1)/38)*(1-stats.transport)-.12*stats.transport+.14*(stats.counts[7]?1-stats.transportReach:0)+.10*cog.work+.13*cog.memory+.13*(cog.integration||0)),
      clamp(.23+s.live.forecastError*1.9+(thinking?.34:0)-stats.sensing*.24+.18*(1-stats.sensing)+.16*(stats.counts[7]?1-stats.motorReach:0)+.18*cog.work+.25*cog.gap+.12*cog.memory+.16*(cog.novelty||0)+.18*(cog.ambiguity||0)+.12*(cog.salience||0)+.11*(cog.integration||0)),
      clamp(.20+p.fatigue*.85+stats.poor*.25+stats.waste*.18-stats.repair*.24+.12*(1-stats.repair)),
      clamp(.12+stats.pressure*(developmental?.78:1.25)+local.h[9]*(developmental?.24:.38)+(developmental?.12*mechanical.demand*Math.min(1,local.h[9]*3):0)+Math.min(.08,(n-1)/160)-stats.stiffness*(developmental?.22:.16)+.13*(stats.counts[7]?1-stats.supportReach:0)),
      clamp(.10+Math.max(...cues)*.35+(developmental?.14*mechanical.demand*(1-clamp(Math.max(0,locomotion.progress)/.18)):0)+Math.max(0,.80-p.energy)*.40+(action!==4?.12:0)-Math.min(.18,stats.lastDistance*.65)-stats.contractileLinks*.006/Math.max(1,n/100))
    ];
    const sector=([dx,dy])=>Math.abs(dx)>=Math.abs(dy)?(dx>=0?0:2):(dy>=0?1:3);
    const degrees=i=>net.adj[i].length;
    // Local resource potential diffuses; exposed metabolic surfaces and connected conduits help.
    const next=g.slice();
    for(let i=0;i<g.length;i++)if(g[i]){
      const k=kind(g[i]),ns=net.adj[i],exposed=net.exposure[i];
      const sources=ns.map(j=>signal(g[j])*(kind(g[j])===3&&!(b.remaining&&b.isolation===3)?.96:.73));
      const surface=exposed*(.42+.53*cues[sector(pos[i])])*(env==="scarcity"?.65:1);
      const q=clamp(Math.max(surface,i===C?.48:0,...sources)*.84+.16*signal(g[i])+(k===2&&!(b.remaining&&b.isolation===2)?.09:0));
      next[i]=cell(k,clamp(q*.77+.23*(flow.nut[i]||0))*(1-.16*net.pressure[i]-.12*(flow.waste[i]||0)));
    }
    // All six differentiation candidates see the same immutable local contact
    // graph and regulatory signals. Read neighbors once, not once per role and
    // organ; retain every affinity, numeric expression and tie-breaking rule.
    function neighborhood(i){
      const ns=net.adj[i],counts=new Uint16Array(8),d=ns.length;
      let pump=0,hep=0,renalMax=0,brainMax=0,immuneMax=0,receptorMax=0;
      for(const j of ns){
        counts[kind(g[j])]++;
        if(circulation)pump=Math.max(pump,flow.circulationAffinity?.[j]||0);
        if(hepatic)hep=Math.max(hep,flow.hepatic?.affinity[j]||0);
        if(renal)renalMax=Math.max(renalMax,flow.renal?.affinity[j]||0);
        if(neural)brainMax=Math.max(brainMax,brainPlan?.affinity[j]||0);
        if(immunity)immuneMax=Math.max(immuneMax,immuneWork?.affinity[j]||0);
        if(sensory)receptorMax=Math.max(receptorMax,sensePlan?.affinity[j]||0);
      }
      return {counts,d,cue:cues[sector(pos[i])],pump,hep,renalMax,brainMax,immuneMax,receptorMax};
    }
    const score=(i,k,v)=>{
      const {counts,d,cue}=v,exposed=net.exposure[i],q=signal(next[i]),same=counts[k],
        muscleNeighbors=counts[7],motorNeighbors=counts[4],carrierNeighbors=counts[3],supportNeighbors=counts[6];
      const pumpAffinity=circulation&&[3,7].includes(k)?(.08*(flow.circulationAffinity?.[i]||0)+.035*v.pump):0;
      const junction=k===3?.18*muscleNeighbors/Math.max(1,d):k===4?.20*muscleNeighbors/Math.max(1,d):k===6?.18*muscleNeighbors/Math.max(1,d):k===7?.18*Math.min(1,(motorNeighbors+carrierNeighbors+supportNeighbors)/2):0;
      const suitability=k===2?.36*exposed+.16*cue:k===3?.36*Math.min(1,d/6)+.24*(1-q):k===4?.34*exposed+.14*(1-cue):k===5?.25*(1-q)+.17*Math.min(1,d/6)+.14*(flow.waste[i]||0):k===6?(developmental?.23:.35)*prepared.load[i]+.10*Math.min(1,d/4)+.08*(matrix[i]||0):.22*exposed+.16*(motorNeighbors+supportNeighbors)/Math.max(1,d)+.10*cue;
      const regulatory=hormone?.responses[i]||[0,0,0];
      const liverAffinity=hepatic&&[2,5,3].includes(k)?(.060*(flow.hepatic?.affinity[i]||0)+.035*v.hep):0;
      const renalAffinity=renal&&[3,5].includes(k)?(.055*(flow.renal?.affinity[i]||0)+.035*v.renalMax):0;
      const brainAffinity=neural&&k===4?(.075*(brainPlan?.affinity[i]||0)+.035*v.brainMax+.04*(coordination.affinity[i]||0)):0;
      const immuneAffinity=immunity&&[3,5].includes(k)?(.075*(immuneWork?.affinity[i]||0)+.04*v.immuneMax):0;
      const receptorAffinity=sensory&&k===4?(.055*(sensePlan?.affinity[i]||0)+.03*v.receptorMax):0;
      return (developmental&&loco?.active?LOCO.affinity(loco,g,net,flow,i,k,counts):0)+receptorAffinity+immuneAffinity+brainAffinity+renalAffinity+liverAffinity+needs[k-2]*.85*(1+.16*regulatory[2])+(k===5?.14*regulatory[1]:0)+suitability+junction+pumpAffinity+Math.min(.16,same*.085)+(learning?CM.affinity(learned.state,i,k):0)+CS.affinity(social,i,k)+(genetic?G.affinity(genes.alleles[i]||0,k,flow,net,i):0)+(developmental?O.developmentalAffinity(g,net,flow,mechanical,i,k,locomotion,action,counts):0)-.85*stats.counts[k]/Math.max(1,n)+.06*noise(i,k+80);
    };
    // Re-specialization is driven by the need signal, not a developmental clock.
    let change=null,upgradeChange=null,intrinsicRoleChanges=0,intrinsicGrowthChanges=0;
    for(let i=0;i<g.length;i++)if(g[i]&&i!==C){
      const old=kind(g[i]),localNeighbors=neighborhood(i),scores=Array.from({length:6},(_,j)=>score(i,j+2,localNeighbors));let best=2;for(let k=3;k<=7;k++)if(scores[k-2]>scores[best-2])best=k;
      const baselineBest=best;
      // Only an undifferentiated cell may prefer integrated motor/structural
      // tissue. No existing differentiated organ is replaced by this incentive.
      if(developmental&&old===1&&p.intrinsicAnatomy>.12&&action!==4&&(flow.nut[i]||0)>.65&&localNeighbors.counts[3]>0){
        const c=localNeighbors.counts,need=p.intrinsicAnatomy,exposure=net.exposure[i];
        scores[5]+=.22*need*exposure*Math.min(1,c[6]/2)*Math.min(1,c[4]);
        scores[4]+=.20*need*exposure*Math.min(1,c[7]/2);
        for(let k=2;k<=7;k++)if(scores[k-2]>scores[best-2])best=k;
      }
      const penalty=old===1?.35:scores[old-2]+.16+(old===6?.12*(prepared.stiff[i]||0):old===7&&developmental?.10*(prepared.active[i]||0):0);
      const threshold=.10-.05*(hormone?.responses[i]?.[2]||0)+(hepatic?.08*(liver?.units[i]||0)/H.CAP:0);
      const gain=scores[best-2]-penalty;
      // First preserve the exact original differentiation winner, including
      // the original conservation gate. New candidates never displace an
      // otherwise viable standard specialization.
      if(best!==old&&gain>threshold&&(!change||gain>change.gain))change={i,best,gain,...(best!==baselineBest?{intrinsicRole:true}:{})};
      if(!(p.targetedNeural||p.structuralRemodel)||old!==6||(flow.nut[i]||0)<=.72||localNeighbors.counts[6]<3||(net.pressure[i]||0)>=.50||(mechanical?.load[i]??prepared.load[i]??1)>=.75)continue;
      // Protect the best mineralized motor anchor, including redundant links.
      // A bridge needs at least two other equally strong supports for each
      // neighboring muscle. Non-neural remodeling stays away from muscle.
      const directMuscles=localNeighbors.counts[7],anchored=net.adj[i].every(j=>kind(g[j])!==7||net.adj[j].filter(h=>h!==i&&kind(g[h])===6&&(prepared.stiff[h]||0)>=(prepared.stiff[i]||0)).length>=2);
      const bridge=p.targetedNeural&&neural&&anchored&&localNeighbors.counts[4]>0&&directMuscles>0;
      const remodel=p.structuralRemodel&&developmental&&!directMuscles&&stats.counts[6]>n*.45;
      if(!bridge&&!remodel)continue;
      const roles=bridge?[4]:[2,3,5];
      for(const role of roles){
        // A locally grounded alternative competes only for an unused slot.
        const adjusted=scores[role-2]+(bridge?.42:.32)-penalty;
        if(adjusted>threshold&&(!upgradeChange||adjusted>upgradeChange.gain))upgradeChange={i,best:role,gain:adjusted,conservationSafe:true};
      }
    }
    const standardViable=change&&(activity>=.5||change.best===2||change.best===3);
    if(!standardViable&&upgradeChange&&p.energy>.68&&p.reserve>.085&&p.fatigue<.30)change=upgradeChange;
    // Veto a role change that would strand an integrated muscle. Check
    // only the winning proposal on the same accepted contact geometry.
    if(p.protectMotor&&change&&p.energy>.47&&(activity>=.5||change.best===2||change.best===3||change.conservationSafe)
        &&[3,4,6,7].includes(kind(g[change.i]))){
      const previous=net===initialNet?prepared.paths:O.integration(g,net,local,isolation);
      const trial=g.slice();
      trial[change.i]=cell(change.best,signal(next[change.i]));
      const after=new Set(O.integration(trial,net,local,isolation).integrated);
      if(previous.integrated.some(id=>!after.has(id)))change=null;
    }
    if(change&&p.energy>.47&&(activity>=.5||change.best===2||change.best===3||change.conservationSafe)){intrinsicRoleChanges=change.intrinsicRole?1:0;CNS.reset(brain,change.i);RH.reset(rhythmWork.state,change.i);LOCO.reset(loco?.state,change.i);CB.reset(coordination.state,change.i);next[change.i]=cell(change.best,signal(next[change.i]));if(change.best===6)local.stiff[change.i]=0;if(change.best!==6)local.stiff[change.i]=0;if(hormone&&![2,4,5].includes(change.best))hormone.state.m[change.i]=0;if(liver&&![2,5].includes(change.best))liver.level[change.i]=0;if(kidney&&![3,5].includes(change.best))kidney.level[change.i]=0;IMM.reset(immuneState,change.i);SENSE.reset(senseState,change.i);if(brain&&change.best!==4){brain.level[change.i]=0;brain.gain[change.i]=32;}specialized++;spent+=.001;}
    // Local damage accumulates after resource and waste regulation. Unresolved,
    // severe injury may trigger one connectivity-checked programmed death.
    // The old whole-body energy-tip deletion is replaced by this local gate.
    const deathPlan=AP.plan(next,net,local,p,b.apo,isolation,C,t,programmed),death=deathPlan.state;
    const removed=AP.execute(deathPlan,local,material);
    if(removed){
      const i=removed.i;CNS.reset(brain,i);RH.reset(rhythmWork.state,i);LOCO.reset(loco?.state,i);CB.reset(coordination.state,i);CT.reset(connectiveWork.state,i);SKIN.reset(covering.state,i);IMM.reset(immuneState,i);SENSE.reset(senseState,i);if(liver)H.retire(liver,i);if(kidney)kidney.level[i]=0;
      if(hormone)hormone.state.m[i]=0;next[i]=0;losses++;n--;material+=removed.matter;spent+=removed.cost;
    }
    // Limited, matter-paid renewal at the actual capacity, never a forced
    // population reset or an excuse to delete cells when the owner lowers a cap.
    else if(activity>=.75&&genetic&&n===Math.min(MAX,b.limit||MAX)&&material>=1&&p.energy>.65&&p.energy+p.reserve>.80){
      let replacement=null;
      for(const i of net.ids)if(i!==C&&((flow.nut[i]||0)<.42||(flow.waste[i]||0)>.28)){
        const own=localFitness(i);
        for(const j of net.adj[i])if((flow.nut[j]||0)>.60){
          const gain=localFitness(j)-own;
          if(gain>.20&&(!replacement||gain>replacement.gain))replacement={i,parent:j,gain};
        }
      }
      if(replacement){const {i,parent}=replacement;
        // Same physical slot stays occupied; the daughter uses the actual local
        // stock and waste rather than magically resetting stressed physiology.
        next[i]=cell(1,signal(next[i]));local.stiff[i]=0;local.exc[i]=0;if(hormone)hormone.state.m[i]=0;if(liver)H.retire(liver,i);if(kidney)kidney.level[i]=0;if(brain){CNS.reset(brain,i);brain.level[i]=0;brain.gain[i]=32;}death.damage[i]=0;RH.reset(rhythmWork.state,i);LOCO.reset(loco?.state,i);CB.reset(coordination.state,i);CT.reset(connectiveWork.state,i);SKIN.reset(covering.state,i);IMM.reset(immuneState,i);SENSE.reset(senseState,i);
        if(learning)CM.inherit(learned.state,i,parent);else delete learned.state.memory[i];
        delete collective.state.memory[i];G.inherit(genes,i,parent,noise,true);
        material-=1;births++;losses++;spent+=.005;
      }
    }
    // Growth competes with homeostasis. New tissue must have matter, energy and a local supply path.
    else if((activity>=.75||(p.growthBudget>=spent+.005&&(!p.economics||brainPlan?.state.t[3]>0)))&&n<Math.min(MAX,b.limit||MAX)&&material>=1&&p.energy>.60&&p.energy+p.reserve>.74&&Math.max(...needs)>.19){
      let best=null,baseBest=null,bestParentBank=null;const corridorBank=corridorEnabled?[]:null,keepParent=corridorEnabled&&["protected","protectedAdaptive"].includes(p.corridorMode);
      // Identity slots are unrelated to physical placement. A daughter buds from a viable surface.
      let free=next.findIndex((v,i)=>!v&&i!==C);
      if(free<0&&next.length<MAX){free=next.length;const size=free<1000?1000:free<1500?1500:free<2500?2500:MAX;while(next.length<size)next.push(0);}
      const greatestNeed=Math.max(...needs);
      for(const i of net.ids)if(signal(next[i])>=.28&&net.pressure[i]<.62&&(hormone?.responses[i]?.[0]||0)<.4){
        const rotation=noise(i,92)*Math.PI*2,fitness=genetic?.24*localFitness(i):0,parentBank=keepParent?[]:null;
        for(let a=0;a<18;a++){
          const [vertical,angle,radial]=BUD_DIRECTIONS[a],azimuth=angle+rotation;
          const rawZ=(pos[i][2]||0)+.92*vertical;if(rawZ<-8||rawZ>7.75)continue;
          const candidate=[M.quant(pos[i][0]+.92*radial*Math.cos(azimuth)),M.quant(pos[i][1]+.92*radial*Math.sin(azimuth)),M.quantZ(rawZ)];
          if(candidate.some(v=>Math.abs(v)>29))continue;
          const parents=net.index.query(candidate,M.CONTACT);if(parents.some(j=>M.dist(candidate,pos[j])<.70))continue;
          const q=Math.max(...parents.map(j=>signal(next[j])));
          if(!parents.length||q<.28)continue;
          const value=(b.axolotl===57?regionalGrowth(candidate):0)+.43*q+.28*cues[sector(candidate)]+.22*Math.max(...parents.map(j=>kind(next[j])>=2?needs[kind(next[j])-2]:greatestNeed))+.20*noise(i,a+94)+.14*Math.min(3,parents.length)-.12*net.pressure[i]+fitness+.28*(hormone?.responses[i]?.[2]||0)-.22*(hormone?.responses[i]?.[0]||0);
          if(corridorBank){
            const record={candidate,q,value,parent:i,contacts:Math.min(3,parents.length),parents};
            corridorCandidates(corridorBank,record);if(parentBank)parentBank.push(record);
          }
          if(p.intrinsicAnatomy>.12&&action!==4){
            if(!baseBest||value>baseBest.value)baseBest={candidate,value,parent:i};
            // Same eighteen directions and existing matter-paid birth slot.
            // Reward exposed supplied locations near load-bearing/motor tissue,
            // toward the sensed resource gradient, not a prescribed limb shape.
            const localMotor=parents.some(j=>kind(next[j])===7||kind(next[j])===4),localSupport=parents.some(j=>kind(next[j])===6);
            const direction=candidate.map((v,d)=>v-pos[i][d]),alignment=Math.max(0,direction.reduce((a,v,d)=>a+v*(prepared.axis[d]||0),0)/.92);
            const bonus=.22*p.intrinsicAnatomy*net.exposure[i]*alignment*(localMotor&&localSupport?1:.25)*cues[sector(candidate)];
            if(!best||value+bonus>best.value)best={candidate,q,value:value+bonus,parent:i};
          }else if(!best||value>best.value)best={candidate,q,value,parent:i,...(corridorBank?{contacts:Math.min(3,parents.length),parents}:{})};
        }
        if(parentBank&&best?.parent===i)bestParentBank=parentBank;
      }
      if(best&&free>=0&&corridorBank){
        corridorEvidence.growth=true;
        const result=corridorChoose(next,pos,net,prepared,flow,connectiveWork.links,best,bestParentBank?bestParentBank.sort((a,b)=>b.value-a.value):corridorBank,p.corridorNeed,p.corridorMode,corridorPrior);
        best=result.best;corridorEvidence.trial=result.trial;
      }
      if(best&&free>=0){intrinsicGrowthChanges=baseBest&&best.candidate.some((v,i)=>v!==baseBest.candidate[i])?1:0;if(hormone)hormone.state.m[free]=0;if(liver){liver.level[free]=0;liver.units[free]=0;}if(kidney)kidney.level[free]=0;if(brain){CNS.reset(brain,free);brain.level[free]=0;brain.gain[free]=32;}death.damage[free]=0;RH.reset(rhythmWork.state,free);LOCO.reset(loco?.state,free);CB.reset(coordination.state,free);CT.reset(connectiveWork.state,free);SKIN.reset(covering.state,free);IMM.reset(immuneState,free);SENSE.reset(senseState,free);next[free]=cell(1,best.q*.81);pos[free]=best.candidate;matrix[free]=0;local.nut[free]=best.q*.5;local.waste[free]=0;local.exc[free]=0;local.stiff[free]=0;if(learning)CM.inherit(learned.state,free,best.parent);else delete learned.state.memory[free];delete collective.state.memory[free];if(genetic)G.inherit(genes,free,best.parent,noise);else genes.alleles[free]=genes.alleles[best.parent]||0;material-=1;births++;grew=1;spent+=.005;}

    }
    const remaining=Math.max(0,b.remaining-1);
    return {locomotion,excreted:flow.excreted,...(differentiationEvidence?{differentiationEvidence}:{}),...(remodelEvidence?{remodelEvidence}:{}),...(corridorEvidence?{corridorEvidence}:{}),...(jointEvidence?{jointEvidence}:{}),...(p.intrinsicAnatomy>0?{intrinsic:{jointChanges:prepared.intrinsicJointChanges||0,growthChanges:intrinsicGrowthChanges,roleChanges:intrinsicRoleChanges}}:{}),environmentalWear:flow.environmentalWear||0,savings:flow.maintenanceSaved,body:{...b,...(digits?{digits}:{}),...(water?{water}:{}),...(gills?{gills}:{}),...(b.axolotl===57&&b.anchors?.some(i=>!next[i])?{anchors:bindAnatomy(next,pos,b.anchors)}:{}),...(loco&&(b.loco||loco.active)?{loco:LOCO.pack(next,loco.state)}:{}),...(b.rhythm||rhythmWork.state.level.some(v=>v>0)||rhythmWork.state.t[3]?{rhythm:RH.pack(next,rhythmWork.state)}:{}),...(b.cerebellum||coordination.state.level.some(v=>v>0)||coordination.state.t[6]?{cerebellum:CB.pack(next,coordination.state)}:{}),...(b.connective||connectiveWork.state.level.some(a=>a.some(v=>v>0))||connectiveWork.state.t[4]?{connective:CT.pack(next,connectiveWork.state)}:{}),...(b.skin||covering.state.level.some(x=>x>0)||covering.state.t[10]?{skin:SKIN.pack(next,covering.state)}:{}),...(senseState&&(b.rec||senseState.level.some(x=>x>0)||senseState.t[15])?{rec:SENSE.pack(next,senseState)}:{}),...(immuneState&&(b.imm||immuneState.level.some(x=>x>0)||immuneState.t[7])?{imm:IMM.pack(next,immuneState)}:{}),...(brain&&(b.cns||brain.level.some(x=>x>0)||brain.t[13])?{cns:CNS.pack(next,brain)}:{}),...(kidney&&(b.renal||kidney.level.some(x=>x>0))?{renal:R.pack(next,kidney)}:{}),...(death&&(b.apo||death.damage.some(x=>x>0)||death.t[1])?{apo:AP.pack(next,death)}:{}),...(liver&&(b.hep||liver.level.some(x=>x>0)||liver.units.some(x=>x>0))?{hep:H.pack(next,liver)}:{}),...(hormone&&(b.endo||hormone.state.m.some(x=>x>0))?{endo:E.pack(next,hormone.state)}:{}),...(circ&&(circ.candidateGroups||circ.pulseCycles||b.circ)?{circ:O.circulation.pack(circ)}:{}),grid:encode(next),mech:M.pack(next,pos,matrix,bodyMovement),org:O.pack(next,local),cellMind:CM.pack(next,learned.state),collective:CS.pack(next,collective.state),genetics:G.pack(next,genes),material:r(material),births,losses,specialized,needs:needs.map(r),lastMatter:matter,lastGrowth:grew,lastEnergy:r(spent),isolation:remaining?b.isolation:0,remaining},cost:r(spent)};
  }
  function setLimit(b,limit){return LIMITS.includes(limit)?{...b,limit}:b;}
  function isolate(b,k){return [2,3,4,5,6,7].includes(k)?{...b,isolation:k,remaining:12}:{...b,isolation:0,remaining:0};}
  root.AriMorphogenesis=Object.freeze({W,MAX,LIMITS,bindAnatomy,skeleton,articulate,tankPose,digitMotor,digitGrip,aquatic,breathe,ventilate,setLimit,names,adj,decode,kind,signal,seed,hydrate,geometry,inspect,capabilities,develop,isolate,corridors});
})(globalThis);

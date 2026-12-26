// Deterministic, bounded, off-lattice cell mechanics; cell IDs are storage slots, not coordinates.
(function(root){
  "use strict";
  // Keep old link IDs stable. Use a disjoint range for high endpoints.
  function pairKey(i,j){
    const lo=Math.min(i,j),hi=Math.max(i,j);
    if(hi>=1500)return 2097152+lo*3500+hi-1500;
    return hi<1024?lo*1024+hi:1048576+lo*512+(hi-1024);
  }
  const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",Q=64,C=220,CONTACT=1.26;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), quant=v=>Math.round(clamp(v,-30,30)*Q)/Q;
  const quantZ=v=>Math.round(clamp(Number.isFinite(v)?v:0,-8,7.75)*4)/4, z=p=>p?.[2]||0;
  function ids(g){const out=[];for(let i=0;i<g.length;i++)if(g[i])out.push(i);return out;}
  const kind=v=>v>>3;
  const RADII=[0,.49,.50,.46,.48,.51,.49,.49];
  const radius=v=>RADII[kind(v)]||.49;
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],z(a)-z(b));
  function read(g,raw){
    const p=[],e=[],list=ids(g),valid=raw?.v===1&&typeof raw.p==="string"&&raw.p.length===list.length*4&&typeof raw.e==="string"&&raw.e.length===list.length&&!/[^A-Za-z0-9_-]/.test(raw.p+raw.e);
    const depth=valid&&typeof raw.z==="string"&&raw.z.length===list.length&&!/[^A-Za-z0-9_-]/.test(raw.z);
    list.forEach((i,j)=>{
      const n=k=>(A.indexOf(raw.p[j*4+k])*64+A.indexOf(raw.p[j*4+k+1])-2048)/Q;
      p[i]=valid?[quant(n(0)),quant(n(2)),depth?(A.indexOf(raw.z[j])-32)/4:0]:[quant(i%21-10),quant(Math.floor(i/21)-10),0];
      e[i]=valid?A.indexOf(raw.e[j])/63:0;
    });
    return {p,e,movement:valid&&Number.isFinite(raw.m)?clamp(raw.m,0,2):0};
  }
  function pack(g,p,e,movement=0){
    const enc=x=>{const n=Math.round(quant(x)*Q)+2048;return A[n>>6]+A[n&63];};
    let s="",matrix="",depth="";
    for(const i of ids(g)){s+=enc(p[i][0])+enc(p[i][1]);matrix+=A[Math.round(clamp(e[i]||0)*63)];depth+=A[Math.round(quantZ(z(p[i]))*4)+32];}
    return {v:1,p:s,e:matrix,z:depth,m:Math.round(clamp(movement,0,2)*10000)/10000};
  }
  // Uniform spatial hash. A query only visits nearby buckets; sorting by stable ID
  // preserves the exact pair iteration order of the original all-pairs solver.
  function spatial(list,p){
    const width=1.65,buckets=new Map();let checks=0;
    // Exact integer keys for the bounded body habitat; collision-free string
    // fallback for external callers with positions outside the packed range.
    const key=(x,y,z)=>x>=-512&&x<512&&y>=-512&&y<512&&z>=-512&&z<512?x*1048576+y*1024+z:x+":"+y+":"+z;
    for(const i of list){const [x,y,z=0]=p[i],k=key(Math.floor(x/width),Math.floor(y/width),Math.floor(z/width));let bucket=buckets.get(k);if(!bucket)buckets.set(k,bucket=[]);bucket.push(i);}
    function query([x,y,z=0],radius,after=-1,ordered=true){
      const found=[],rr=radius*radius,amin=Math.floor((x-radius)/width),amax=Math.floor((x+radius)/width),bmin=Math.floor((y-radius)/width),bmax=Math.floor((y+radius)/width),cmin=Math.floor((z-radius)/width),cmax=Math.floor((z+radius)/width);
      const packed=amin>=-512&&amax<512&&bmin>=-512&&bmax<512&&cmin>=-512&&cmax<512;
      for(let a=amin;a<=amax;a++)for(let b=bmin;b<=bmax;b++){
        const prefix=a*1048576+b*1024;
        for(let c=cmin;c<=cmax;c++){
        const bucket=buckets.get(packed?prefix+c:key(a,b,c));if(!bucket)continue;
        for(const i of bucket)if(i>after){checks++;const cell=p[i],dx=cell[0]-x,dy=cell[1]-y,dz=(cell[2]||0)-z;if(dx*dx+dy*dy+dz*dz<=rr)found.push(i);}
      }
      }
      return ordered?found.sort((a,b)=>a-b):found;
    }
    return {query,get checks(){return checks;}};
  }
  // Uniform spherical directions approximate exposed membrane surface rather than exposed perimeter.
  const angles=Array.from({length:18},(_,i)=>{const dz=1-2*(i+.5)/18,a=i*Math.PI*(3-Math.sqrt(5)),r=Math.sqrt(1-dz*dz);return [r*Math.cos(a),r*Math.sin(a),dz];});
  // A relaxed cell is round. Contacts define local clipping planes, not a prescribed
  // anatomy. Test different compliance levels for packing benefit, exposed exchange
  // surface and deformation cost; no new per-cell database state is needed.
  function radial(shape,dx,dy,dz){
    if(!shape)return 1;
    const compliance=shape.compliance,base=shape.expansion*(1-compliance),planes=shape.planes;
    let r=shape.expansion;
    for(let j=0;j<planes.length;j++){
      const v=planes[j],dot=dx*v[0]+dy*v[1]+dz*v[2];
      if(dot>.01)r=Math.min(r,base+compliance*v[3]/dot);
    }
    return clamp(r,.68,1.28);
  }
  // A fixed ray intersects the same contact planes in both candidate shape
  // passes. Retain the exact original multiplication/division order for each
  // compliance and defer adding the candidate's expansion until evaluation.
  function clipTerms(planes,directions){
    const half=[],full=[];
    for(let j=0;j<directions.length;j++){
      const v=directions[j];let h=Infinity,f=Infinity;
      for(let k=0;k<planes.length;k++){
        const q=planes[k],dot=v[0]*q[0]+v[1]*q[1]+v[2]*q[2];
        if(dot>.01){h=Math.min(h,.5*q[3]/dot);f=Math.min(f,q[3]/dot);}
      }
      half[j]=h;full[j]=f;
    }
    return [half,full];
  }
  const fromTerm=(expansion,compliance,term)=>clamp(Math.min(expansion,expansion*(1-compliance)+term),.68,1.28);
  function membrane(g,p,adj,i,open,openMask,adaptive){
    if(!adaptive||!adj[i].length)return {expansion:1,compliance:0,planes:[],strain:0,aspect:1,gain:0,surface:open};
    const r=radius(g[i]),planes=[];
    for(const j of adj[i]){
      const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],dz=z(p[j])-z(p[i]),d=Math.hypot(dx,dy,dz);
      if(d<.001)continue;
      const plane=d/(r+radius(g[j]));
      if(plane<1.13)planes.push([dx/d,dy/d,dz/d,clamp(plane,.66,1.13)]);
    }
    const sphere={expansion:1,compliance:0,planes:[],strain:0,aspect:1,gain:0,surface:open};
    if(!planes.length)return sphere;
    const active=(g[i]&7)/7,baseline=planes.reduce((a,v)=>a+Math.max(0,1-v[3]),0)/planes.length;
    let best=sphere,score=0;
    const angleTerms=clipTerms(planes,angles),planeTerms=clipTerms(planes,planes);
    for(const compliance of [.5,1]){
      const ix=compliance===.5?0:1,terms=angleTerms[ix],residualTerms=planeTerms[ix];
      const candidate={expansion:1,compliance,planes};
      // Approximate volume compensation with spherical radial quadrature, bounded
      // so heavily enclosed cells cannot invent unlimited material or size.
      const volume=terms.reduce((a,v)=>a+fromTerm(1,compliance,v)**3,0)/angles.length;
      candidate.expansion=clamp(1/Math.cbrt(volume),1,1.22);
      const samples=terms.map(v=>fromTerm(candidate.expansion,compliance,v)),strain=samples.reduce((a,v)=>a+Math.abs(v-1),0)/angles.length;
      const residual=planes.reduce((a,v,k)=>a+Math.max(0,fromTerm(candidate.expansion,compliance,residualTerms[k])-v[3]),0)/planes.length;
      const surface=clamp(angles.reduce((a,v,k)=>a+(openMask[k]?samples[k]**2:0),0)/angles.length);
      const gain=Math.max(0,baseline-residual);
      // Exchange benefit matters where cells have an exposed surface and local supply.
      // Geometric adaptation must pay a strain penalty; unsupported shapes remain round.
      const value=gain*.85+(surface-open)*(.09+.12*active)-strain*.16;
      if(value>score+.001){score=value;best={...candidate,strain,aspect:Math.max(...samples)/Math.min(...samples),gain,surface};}
    }
    return best;
  }
  // Compute the same occlusion tests once per contact vector, rather than
  // repeating the distance calculation for each of the 18 directions.
  function openMaskFor(neighbors,p,i){
    const x=p[i][0],y=p[i][1],zi=z(p[i]);let mask=(1<<angles.length)-1;
    for(const j of neighbors){
      const dx=p[j][0]-x,dy=p[j][1]-y,dz=z(p[j])-zi,threshold=.75*Math.hypot(dx,dy,dz);
      for(let bits=mask;bits;){
        const bit=bits&-bits,a=31-Math.clz32(bit),v=angles[a];bits^=bit;
        if(dx*v[0]+dy*v[1]+dz*v[2]>threshold)mask&=~bit;
      }
      if(!mask)break;
    }
    return angles.map((_,a)=>!!(mask&(1<<a)));
  }
  function graph(g,p,full=true,adaptive=true,prior=null){
    const list=ids(g),adj=[],pressure=[],exposure=[],shapes=[],index=spatial(list,p);let contacts=0;
    for(const i of list){adj[i]=[];pressure[i]=0;}
    for(const i of list)for(const j of index.query(p[i],CONTACT,i)){
      adj[i].push(j);adj[j].push(i);contacts++;
      if(full&&!adaptive){const overlap=Math.max(0,radius(g[i])+radius(g[j])-dist(p[i],p[j]));pressure[i]+=overlap;pressure[j]+=overlap;}
    }
    const checks=index.checks;
    if(full){
      // Same cell array, before any differentiation. A membrane depends
      // only on this point and the ordered adjacent positions. Rebuild
      // pressure for every edge even when the membrane is unchanged.
      const still=prior&&prior.g===g?[]:null;
      if(still)for(const i of list){
        const a=p[i],b=prior.p[i];
        still[i]=a[0]===b[0]&&a[1]===b[1]&&z(a)===z(b);
      }
      for(const i of list){
        if(still?.[i]&&adj[i].length===prior.net.adj[i].length&&
           adj[i].every((j,k)=>still[j]&&prior.net.adj[i][k]===j)){
          shapes[i]=prior.net.shapes[i];exposure[i]=prior.net.exposure[i];continue;
        }
        const openMask=openMaskFor(adj[i],p,i);
        const exposed=openMask.filter(Boolean).length/angles.length;shapes[i]=membrane(g,p,adj,i,exposed,openMask,adaptive);
        exposure[i]=shapes[i].surface;
      }
      if(adaptive){
        // Pressure is residual directional overlap plus a bounded fraction of load
        // borne by the deformed membrane. Connectivity remains center-based.
        pressure.fill(0);
        for(const i of list)for(const j of adj[i])if(j>i){
          const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],dz=z(p[j])-z(p[i]),d=Math.hypot(dx,dy,dz);
          const base=radius(g[i])+radius(g[j]);let target=base;
          if(d>.001)target=radius(g[i])*radial(shapes[i],dx/d,dy/d,dz/d)+radius(g[j])*radial(shapes[j],-dx/d,-dy/d,-dz/d);
          const overlap=.35*Math.max(0,base-d)+.65*Math.max(0,target-d);pressure[i]+=overlap;pressure[j]+=overlap;
        }
      }
      for(const i of list)pressure[i]=clamp(pressure[i]);
    }
    return {ids:list,adj,pressure,exposure,shapes,contacts,index,checks};
  }
  function connected(net,founder=C){
    const found=new Set(net.adj[founder]?[founder]:[]),queue=[...found];
    for(let k=0;k<queue.length;k++)for(const j of net.adj[queue[k]])if(!found.has(j)){found.add(j);queue.push(j);}
    return found;
  }
  // Connectivity-only checks do not need membrane geometry, graph allocation,
  // sorted neighbor lists, or a second traversal. Union precisely the same
  // radius-qualified contacts, and stop only once every cell is connected.
  function connectedAll(list,p,founder=C,preparedIndex=null){
    if(!list.includes(founder))return list.length===0;
    if(list.length===1)return true;
    const index=preparedIndex||spatial(list,p),parent=new Int32Array(Math.max(...list)+1),rank=new Uint8Array(parent.length);
    for(const i of list)parent[i]=i;
    const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
    let components=list.length;
    for(const i of list)for(const j of index.query(p[i],CONTACT,i,false)){
      let a=find(i),b=find(j);if(a===b)continue;
      if(rank[a]<rank[b]){const t=a;a=b;b=t;}
      parent[b]=a;if(rank[a]===rank[b])rank[a]++;
      if(--components===1)return true;
    }
    return false;
  }
  const fiberProjection=(a,dx,dy,dz,d)=>a&&d>.001?.25+.75*((a[0]*dx+a[1]*dy+a[2]*dz)/d)**2:1;
  // One existing contact tree is a sufficient (not necessary) certificate
  // of connected tissue. Local acceptance preserves every tree edge and
  // replaces global retry/backtracking on the experimental branch.
  function contactTree(net){
    if(!net.adj[C])return null;
    const links=[],seen=new Set([C]),queue=[C];links[C]=[];
    for(let k=0;k<queue.length;k++){const i=queue[k];for(const j of net.adj[i])if(!seen.has(j)){
      seen.add(j);queue.push(j);links[j]=[i];links[i].push(j);
    }}
    return seen.size===net.ids.length?links:null;
  }
  function localMotion(list,p,trial,links,original,grip,step,bio=null,continuous=null){
    let moved=0,attempt=0,flexibleCells=0,residualCells=0,carryApplications=0,shadowProposals=0,shadowAccepted=0,shadowDistance=0;const result=p.slice(),byCell=[],residual=[];
    // Keep every baseline contact (not simply a spanning tree), and bound
    // motion to one compact XY lattice unit per cycle. Preserve depth, skin,
    // and fragile muscle/relay/carrier contacts during this small trial.
    for(let k=0;k<list.length;k++){
      const i=list[step%2?list.length-1-k:k],old=p[i],target=trial[i],base=original[i];
      if(!Number.isFinite(grip?.[i]))continue;
      const research=bio?.mode==="research"||bio?.mode==="practice",flexible=research&&(bio.mask&2)&&bio.flex[i]>.35,limit=(flexible?2:1)/Q;
      if(flexible)flexibleCells++;
      let candidate=target,raw=continuous?.[i];
      if(research&&(bio.mask&4)&&raw){
        candidate=raw.slice();const previous=bio.residual[i]||[0,0];
        for(let a=0;a<2;a++){const carry=(previous[a]||0)/(8*Q),d=raw[a]-old[a];if(d*carry>0){candidate[a]+=carry;carryApplications++;}}
      }
      const proposal=[quant(clamp(candidate[0],base[0]-limit,base[0]+limit)),quant(clamp(candidate[1],base[1]-limit,base[1]+limit)),old[2]];
      const remember=()=>{
        if(!(bio?.mask&4)||!raw)return;
        const r=[0,1].map(a=>{const ideal=research?candidate[a]:raw[a];const remainder=ideal-proposal[a];return Math.abs(remainder)<=.5/Q+1e-9?Math.round(clamp(remainder*8*Q,-4,3)):0;});
        if(r.some(Boolean)){residual[i]=r;residualCells++;}
      };
      // A bounded side-channel evaluates only previously unproductive local
      // practice proposals, reusing current paid forces. It cannot alter the
      // original practice pose, contact weight, or the established learner.
      const rehearsal=()=>{
        if(bio?.mode!=="guarded"||!raw)return false;
        const flex=(bio.mask&2)&&bio.flex[i]>.35,cap=(flex?2:1)/Q,
          scale=bio.shadowScale?.[i]??1,prior=bio.residual[i]||[0,0],ideal=[0,1].map(a=>{
            const d=(raw[a]-old[a])*scale,carry=(bio.mask&4)?(prior[a]||0)/(8*Q):0;
            if(d*carry>0){carryApplications++;return old[a]+d+carry;}return old[a]+d;
          }),next=[quant(clamp(ideal[0],base[0]-cap,base[0]+cap)),quant(clamp(ideal[1],base[1]-cap,base[1]+cap)),old[2]];
        if(flex)flexibleCells++;
        const rememberShadow=()=>{if(!(bio.mask&4))return;const r=[0,1].map(a=>{const e=ideal[a]-next[a];return Math.abs(e)<=.5/Q+1e-9?Math.round(clamp(e*8*Q,-4,3)):0;});if(r.some(Boolean)){residual[i]=r;residualCells++;}};
        if(next[0]===old[0]&&next[1]===old[1]){rememberShadow();return true;}
        shadowProposals++;
        const valid=links[i].every(j=>{const d=(next[0]-result[j][0])**2+(next[1]-result[j][1])**2+(next[2]-result[j][2])**2,lower=Math.max(0,dist(base,original[j])-cap);return d<=CONTACT*CONTACT&&d>=lower*lower;});
        if(valid){shadowAccepted++;shadowDistance+=dist(old,next);rememberShadow();}return true;
      };
      if(proposal[0]===old[0]&&proposal[1]===old[1]){if(!rehearsal())remember();continue;}
      const valid=v=>links[i].every(j=>{
        const d=(v[0]-result[j][0])**2+(v[1]-result[j][1])**2+(v[2]-result[j][2])**2;
        // Existing near-neighbor distances may not compress by over one
        // lattice unit, and the original contact cannot separate.
        const lower=Math.max(0,dist(base,original[j])-limit);
        return d<=CONTACT*CONTACT&&d>=lower*lower;
      });
      attempt+=dist(old,proposal);
      if(valid(proposal)){result[i]=proposal;byCell[i]=dist(old,proposal);moved+=byCell[i];remember();}else rehearsal();
    }
    return {p:result,byCell,accepted:attempt?Math.min(1,moved/attempt):0,...(bio?{biomechanics:{residual,flexibleCells,residualCells,carryApplications,shadowProposals,shadowAccepted,shadowDistance}}:{})};
  }
  // Paired flex from a precomputed, paid force projection. Carry is only
  // sub-lattice rounding remainder, never momentum or stored work. Both
  // ends move equally and oppositely, so no habitat displacement is generated.
  function jointPairFlex(p,net,i,j,raw,previous=[0,0]){
    const zero=[0,0],ideal=raw.map((x,d)=>clamp(x+(x*previous[d]>0?clamp(previous[d],-.5/Q,.5/Q):0),-1/Q,1/Q)),delta=ideal.map(quant);
    const residual=(v)=>ideal.map((x,d)=>clamp(x-v[d],-.5/Q,.5/Q));
    if(!delta.some(Boolean))return {p,accepted:false,proposed:false,residual:residual(zero)};
    const variants=[delta,...(delta.every(Boolean)?[[delta[0],0],[0,delta[1]]]:[])];
    for(const v of variants){
      const a=[p[i][0]-v[0],p[i][1]-v[1],p[i][2]],b=[p[j][0]+v[0],p[j][1]+v[1],p[j][2]],next=p.slice();next[i]=a;next[j]=b;
      if([a,b].some(q=>Math.abs(q[0])>30||Math.abs(q[1])>30))continue;
      // Full local contact retention, no larger compression than one
      // lattice unit. Check both ends together, not two independent moves.
      const valid=[i,j].every(h=>net.adj[h].every(k=>{const before=dist(p[h],p[k]),after=dist(next[h],next[k]);return after<=CONTACT+1e-9&&after>=Math.max(0,before-1/Q)-1e-9;}));
      if(valid)return {p:next,proposed:true,accepted:true,residual:residual(v)};
    }
    return {p,proposed:true,accepted:false,residual:zero};
  }
  // Check only the selected ends' established neighbors using existing
  // candidate poses. Reference struts are included in these neighbors.
  // Allow at most one lattice unit of additional compression relative to
  // original geometry, and do not allow any of these contacts to separate.
  function protectedJointPose(original,trial,net,joint){
    if(!joint?.protected||!joint.compliance)return true;
    return [joint.i,joint.j].every(i=>net.adj[i].every(j=>{const old=dist(original[i],original[j]),next=dist(trial[i],trial[j]);return next<=CONTACT+1e-9&&next>=Math.max(0,old-1/Q)-1e-9;}));
  }
  // R44 local passive relaxation of existing tissue. Geometry is changed
  // only when a quantized pair move releases measured stored compression,
  // protects the entire contact graph, and fits the preexisting deformation
  // + membrane-strain expense. No motor force, new cell or matrix is added.
  const REMODEL_CAP=48,REMODEL_VERIFY=32,REMODEL_DIRECTIONS=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  const remodelRound=x=>Math.round(x*1e9)/1e9;
  const protectedRole=k=>[2,3,4,5,7].includes(k);
  function remodelContacts(net,p,next,i,j){
    for(const h of [i,j]){
      const before=net.adj[h],other=h===i?j:i,at=next[h];
      if(Math.abs(at[0])>30||Math.abs(at[1])>30)return false;
      // Existing contacts are retained, including the passive support link.
      for(const k of before){const d=dist(at,next[k]),old=dist(p[h],p[k]);if(d>CONTACT+1e-10||d<Math.max(0,old-1/Q)-1e-10)return false;}
      // No new contact with an unmoved cell, and check the moving partner at
      // its candidate location (the spatial index still has the old one).
      if(net.index.query(at,CONTACT).some(k=>k!==h&&k!==other&&!before.includes(k)))return false;
      if(dist(at,next[other])<=CONTACT&&!before.includes(other))return false;
    }
    return true;
  }
  function remodelEnergy(g,p,next,net,prepared,links,i,j){
    let old=0,now=0;
    for(const h of [i,j])for(const k of net.adj[h]){
      if(h===j&&k===i)continue;
      const attachment=links?.get(pairKey(h,k))?.values||[],rigid=Math.max(prepared.stiff[h]||0,prepared.stiff[k]||0),target=radius(g[h])+radius(g[k])-.025;
      const elastic=d=>{const delta=d-target;return delta<0?(4.2+3*rigid+1.8*(attachment[2]||0))*delta*delta/2:(.18+1.5*rigid+1.6*(attachment[0]||0)+1.35*(attachment[1]||0))*delta*delta/2;};
      old+=elastic(dist(p[h],p[k]));now+=elastic(dist(next[h],next[k]));
    }
    return old-now;
  }
  function remodelLocal(g,p,next,net,i,j,active,strict,budgeted){
    // Local exact membrane recalculation. All graph edges are unchanged;
    // only the moving cells and their neighbors have changed clipping planes.
    const affected=new Set([i,j,...net.adj[i],...net.adj[j]]),shapes=new Map(),exposure=new Map();
    let strainGain=0,exposureGain=0,surfaceSafe=true;const roleGain=Array(8).fill(0);
    for(const h of affected){
      const mask=openMaskFor(net.adj[h],next,h),open=mask.filter(Boolean).length/angles.length,shape=membrane(g,next,net.adj,h,open,mask,true);
      shapes.set(h,shape);exposure.set(h,shape.surface);
      strainGain+=net.shapes[h].strain-shape.strain;exposureGain+=shape.surface-net.exposure[h];
      // Retain surface exchange of metabolic, transport, sensory, repair
      // and motor cells. Also preserve highly exposed support/skin surfaces.
      const role=kind(g[h]),delta=shape.surface-net.exposure[h];roleGain[role]+=delta;
      // The strict arm is per-cell nondecreasing. The balanced arm permits
      // only small local redistribution while requiring each functional
      // role's total exposed area to be nondecreasing, with no contact loss.
      if((protectedRole(role)||net.exposure[h]>.20)&&delta<-(strict?1e-10:.016))surfaceSafe=false;
    }

    // Charge the actual center-preserving mean travel of the two cells, even
    // though that deformation receives no immediate world-travel credit.
    const movement=(dist(p[i],next[i])+dist(p[j],next[j]))/net.ids.length;
    const costDelta=.001*movement-.002*active*strainGain/net.ids.length;
    // Budgeted clone arm permits a tiny raw expense proposal, fully
    // charged by the ordinary ledger; the runtime must reject any increase
    // in the actual full-cycle charge or loss of measured capability.
    if(costDelta>(budgeted?.000005:1e-12))return {ok:false,reason:"expense"};
    if(!surfaceSafe||exposureGain<-1e-10||(!strict&&roleGain.some((v,k)=>protectedRole(k)&&v<-1e-10)))return {ok:false,reason:"surface"};
    // Accurate pressure for affected cells and their surrounding contacts.
    // A membrane change also affects its unchanged neighbor's overlap load.
    const impacted=new Set(affected);for(const h of affected)for(const k of net.adj[h])impacted.add(k);
    const shapeAt=h=>shapes.get(h)||net.shapes[h];
    let beforePressure=0,afterPressure=0,pairBefore=0,pairAfter=0;
    for(const h of impacted){
      let load=0;
      for(const k of net.adj[h]){
        const dx=next[k][0]-next[h][0],dy=next[k][1]-next[h][1],dz=z(next[k])-z(next[h]),d=Math.hypot(dx,dy,dz),base=radius(g[h])+radius(g[k]);
        const target=d>.001?radius(g[h])*radial(shapeAt(h),dx/d,dy/d,dz/d)+radius(g[k])*radial(shapeAt(k),-dx/d,-dy/d,-dz/d):base;
        load+=.35*Math.max(0,base-d)+.65*Math.max(0,target-d);
      }
      load=clamp(load);beforePressure+=net.pressure[h];afterPressure+=load;
      if(protectedRole(kind(g[h]))&&load>net.pressure[h]+1/Q+1e-10)return {ok:false,reason:"load"};
      if(h===i||h===j){pairBefore+=net.pressure[h];pairAfter+=load;}
    }
    if(beforePressure-afterPressure<=1e-8||pairAfter>pairBefore+1e-10)return {ok:false,reason:"load"};
    return {ok:true,costDelta,movement,strainGain,exposureGain,pressureGain:beforePressure-afterPressure,pairBefore,pairAfter};
  }
  function passiveRemodel(g,p,net,organ,prepared,phys,links,prior,mode,t){
    const empty={eligible:0,proposals:0,verified:0,feasible:0,surface:0,expense:0,load:0,topology:0,applied:false};
    if(!mode||!prepared.work||phys.need<.08||phys.energy<.60||phys.reserve<.085||phys.fatigue>.36)return {p,net,evidence:empty};
    const integrated=new Set(prepared.paths.integrated),supply=i=>(organ.nut[i]||0)>=.74&&(organ.waste[i]||0)<.16,
      safe=i=>i!==C&&[1,5,6].includes(kind(g[i]))&&supply(i)&&net.adj[i].length>=2,
      motor=i=>Math.max(0,...net.adj[i].map(j=>integrated.has(j)?(prepared.active[j]||0):0));
    const available=[],active=clamp((phys.energy-.18)/.5),rank=prior?.lastPair?.tick>=t-3?prior.lastPair:null;
    const motorNeed=[],usable=[];
    for(const i of net.ids)if(safe(i)){usable[i]=true;motorNeed[i]=motor(i);}
    for(const i of net.ids)if(usable[i])for(const j of net.adj[i])if(j>i&&usable[j]){
      if(rank&&rank.i===i&&rank.j===j)continue;
      const work=Math.max(motorNeed[i]||0,motorNeed[j]||0);if(work<=.005)continue;
      const target=radius(g[i])+radius(g[j])-.025,d=dist(p[i],p[j]),compression=target-d;
      if(compression<.035||Math.max(net.pressure[i],net.pressure[j])<.12)continue;
      const load=Math.max(prepared.load[i]||0,prepared.load[j]||0),score=phys.need*compression*(.3+.7*load)*(.4+.6*work);
      empty.eligible++;
      const record={i,j,score,work,compression};
      if(available.length<REMODEL_CAP||score>available[available.length-1].score){available.push(record);available.sort((a,b)=>b.score-a.score||a.i-b.i||a.j-b.j);if(available.length>REMODEL_CAP)available.pop();}
    }
    // Reuse the ordinary solved pose. Only one symmetric XY pair can change,
    // without moving its center, on this nongrowth-compatible research step.
    const best=[];
    for(const {i,j,score,work,compression} of available){
      const vector=[p[j][0]-p[i][0],p[j][1]-p[i][1]];
      if(Math.hypot(...vector)<.04)continue;
      for(const [x,y] of REMODEL_DIRECTIONS){
        if(x*vector[0]+y*vector[1]<=0)continue;
        const next=p.slice();next[i]=[p[i][0]-x/Q,p[i][1]-y/Q,z(p[i])];next[j]=[p[j][0]+x/Q,p[j][1]+y/Q,z(p[j])];
        if(!remodelContacts(net,p,next,i,j)){empty.topology++;continue;}
        const gain=remodelEnergy(g,p,next,net,prepared,links,i,j);
        if(gain<=1e-8)continue;
        empty.proposals++;
        const priority=gain*(.5+score)*(.8+.2*work);
        if(best.length<REMODEL_VERIFY||priority>best[best.length-1].priority){best.push({i,j,next,gain,priority,work,compression});best.sort((a,b)=>b.priority-a.priority||a.i-b.i||a.j-b.j);if(best.length>REMODEL_VERIFY)best.pop();}
      }
    }
    const feasible=[];
    for(const a of best){
      empty.verified++;
      const v=remodelLocal(g,p,a.next,net,a.i,a.j,active,mode==="strict",(mode==="guarded"||mode==="isofunctional"));
      if(!v.ok){empty[v.reason]++;continue;}
      feasible.push({...a,...v});empty.feasible++;
    }
    if(!feasible.length)return {p,net,evidence:empty};
    // Two local policies share the exact same safety/expense envelope.
    // Learn whether pressure relief or motor-adjacent stress release yields
    // better realized resource return, never giving reward for distance alone.
    const objectives=[a=>a.pressureGain+a.strainGain*.20,a=>a.gain*(.5+a.work)+.10*a.pressureGain];
    const q=[0,1].map(i=>clamp(Number(prior?.q?.[i])||0,-1,1)),trials=[0,1].map(i=>clamp(Number(prior?.trials?.[i])||0,0,255));
    const objective=(mode==="adaptive"||(mode==="guarded"||mode==="isofunctional"))?(trials[0]===0?0:trials[1]===0?1:(q[0]+.06*Math.sqrt(Math.log(trials[0]+trials[1]+2)/(1+trials[0]))>=q[1]+.06*Math.sqrt(Math.log(trials[0]+trials[1]+2)/(1+trials[1]))?0:1)):0;
    const chosen=feasible.reduce((a,b)=>objectives[objective](b)>objectives[objective](a)?b:a);
    const commit=mode!=="observe";
    const trial={i:chosen.i,j:chosen.j,roles:[kind(g[chosen.i]),kind(g[chosen.j])],objective,elasticGain:remodelRound(chosen.gain),pressureGain:remodelRound(chosen.pressureGain),strainGain:remodelRound(chosen.strainGain),exposureGain:remodelRound(chosen.exposureGain),pairBefore:remodelRound(chosen.pairBefore),pairAfter:remodelRound(chosen.pairAfter),movement:remodelRound(chosen.movement),costDelta:remodelRound(chosen.costDelta)};
    if(!commit)return {p,net,evidence:{...empty,trial}};
    // Build the exact persisted graph once for the accepted candidate.
    // The local checks plus equal/opposite displacements certify unchanged
    // topology; assert again before making the new pose visible to tissue.
    const nextNet=graph(g,chosen.next);
    if(nextNet.contacts!==net.contacts||[chosen.i,chosen.j].some(i=>nextNet.adj[i].length!==net.adj[i].length||net.adj[i].some(j=>!nextNet.adj[i].includes(j))))return {p,net,evidence:{...empty,topology:empty.topology+1,trial}};
    return {p:chosen.next,net:nextNet,evidence:{...empty,applied:true,trial},movement:chosen.movement};
  }
  function remodelOutcome(old,mode,evidence,t,action,netReturn,stock){
    const prior=old?.mode===mode?old:{},q=[0,1].map(i=>clamp(Number(prior.q?.[i])||0,-1,1)),trials=[0,1].map(i=>clamp(Number(prior.trials?.[i])||0,0,255));
    const p=prior.pending,monitor=evidence?.monitor,trial=evidence?.applied?evidence.trial:null;
    let credit=0,updated=0;
    if((mode==="adaptive"||(mode==="guarded"||mode==="isofunctional"))&&p?.tick===t-1&&p.action===action&&action!==4&&monitor?.i===p.i&&monitor?.j===p.j&&[0,1].includes(p.objective)){
      const delta=netReturn-p.netReturn;
      credit=clamp(!monitor.retained?-.16:delta<=0?8*delta:monitor.pairPressure<=p.pairAfter+1/Q&&stock>=-.002?8*delta:0,-1,1);
      q[p.objective]=remodelRound(.8*q[p.objective]+.2*credit);updated=1;
    }
    if((mode==="adaptive"||(mode==="guarded"||mode==="isofunctional"))&&trial)trials[trial.objective]=Math.min(255,trials[trial.objective]+1);
    const add=(k,v)=>Math.min(1e9,(prior[k]||0)+v);
    return {v:1,mode,q,trials,cycles:add("cycles",1),stalled:add("stalled",evidence?.stalled?1:0),eligible:add("eligible",evidence?.eligible||0),proposals:add("proposals",evidence?.proposals||0),verified:add("verified",evidence?.verified||0),feasible:add("feasible",evidence?.feasible||0),surface:add("surface",evidence?.surface||0),expense:add("expense",evidence?.expense||0),load:add("load",evidence?.load||0),topology:add("topology",evidence?.topology||0),
      budgetChecks:add("budgetChecks",evidence?.gate?1:0),budgetRejected:add("budgetRejected",evidence?.gate==="expense"?1:0),functionRejected:add("functionRejected",evidence?.gate==="function"?1:0),budgetAccepted:add("budgetAccepted",evidence?.gate==="pass"?1:0),matchedCostDelta:remodelRound((prior.matchedCostDelta||0)+(evidence?.matchedCostDelta||0)),
      applied:add("applied",trial?1:0),pressureGain:remodelRound(add("pressureGain",trial?.pressureGain||0)),strainGain:remodelRound(add("strainGain",trial?.strainGain||0)),costDelta:remodelRound((prior.costDelta||0)+(trial?.costDelta||0)),movement:remodelRound(add("movement",trial?.movement||0)),monitored:add("monitored",monitor?1:0),retained:add("retained",monitor?.retained?1:0),
      creditUpdates:add("creditUpdates",updated),positive:add("positive",credit>0?1:0),negative:add("negative",credit<0?1:0),
      lastPair:trial?{i:trial.i,j:trial.j,tick:t}:prior.lastPair||null,lastTrial:trial||null,pending:(mode==="adaptive"||(mode==="guarded"||mode==="isofunctional"))&&trial?{...trial,tick:t,action,netReturn}:null};
  }
  function remodelMonitor(g,net,pending,t){
    if(!pending||pending.tick!==t-1)return null;
    const {i,j,roles}=pending,retained=kind(g[i])===roles[0]&&kind(g[j])===roles[1]&&!!net.adj[i]?.includes(j);
    return {i,j,retained,pairPressure:retained?net.pressure[i]+net.pressure[j]:2};
  }
  function relax(g,p,e,noise,cues,energy,isolateRepair,org=null,adaptive=true,initialGraph=null){
    const list=ids(g);p=p.map(a=>[a[0],a[1],z(a)]);const original=p.map(a=>a.slice()),initial=initialGraph||graph(g,p,true,adaptive);
    // Local matrix production/decay. Matrix increases adhesion and limits motion.
    const matrix=e.slice();
    for(const i of list){const near=initial.adj[i],repair=(kind(g[i])===5?1:0)+near.filter(j=>kind(g[j])===5).length*.32;
      matrix[i]=Math.round(clamp(Math.max(0,(e[i]||0)-1/63)+(!isolateRepair&&energy>.35?.044*Math.min(2,repair):0))*63)/63;}
    if(list.length<2||energy<.18)return {p,e:matrix,movement:0,drift:[0,0,0]};
    const active=clamp((energy-.18)/.5),motor=org?.active?.some(x=>x>0),drift=[0,0,0];
    // Overdamped mechanics: short-range repulsion, homotypic adhesion and local cue-driven motility.
    const fx=new Float64Array(g.length),fy=new Float64Array(g.length),fz=new Float64Array(g.length);
    const localGrip=org?.locomotorGrip,reaction=[0,0,0];let contrast=0,weight=0;
    let forceIndex=initial.index||spatial(list,p);
    const tree=org?.embodiedLocomotion&&org.embodiedLocomotion!=="practice"&&motor?contactTree(initial):null;
    const practiceRequested=org?.embodiedLocomotion==="practice"&&motor&&localGrip;
    let localMotionEvidence=null,practiceTrial=null,practiceReaction=null,practiceExternal=null,practiceContinuous=null,biomechanics=null;const bio=org?.biomech,joint=org?.jointContact,differentiation=org?.differentiationProfile;let differentiationSamples=0,differentiationForceDelta=0,jointForceSamples=0,jointForceDelta=0;const jointImpulse=[0,0];let jointFlex=null;
    const externalMobility=org?.externalMobility,externalReaction=[0,0,0],externalCell=[],selection=org?.selection,externalDirectional=selection?[]:null;
    function acceptExternal(v,c,f,dir=null){
      if(!externalMobility||f<=0)return;
      for(let a=0;a<3;a++)externalReaction[a]+=v[a]*f;
      for(const i of list)if(c[i]>0){externalCell[i]=(externalCell[i]||0)+c[i]*f;if(externalDirectional&&dir)externalDirectional[i]=(externalDirectional[i]||0)+(dir[i]||0)*f;}
    }
    // Pair forces have no step-dependent inputs for a fixed pose. Cache
    // only within this solve, and exclude joint/profile work with per-pass
    // accounting. Each pass still applies its own noise, grip and collision test.
    let cached=null;
    const reusable=org?.reuseForces&&!joint&&!differentiation;
    for(let step=0;step<5;step++){

      const index=forceIndex;let rx=0,ry=0,rz=0,cs=0,cw=0;const jointMotor=joint?.flex?[[0,0],[0,0]]:null,jointDelta=joint?.flex?[null,null]:null;let external=externalMobility?[0,0,0]:null,cellReaction=externalMobility?[]:null,cellDirectional=selection?[]:null;
      if(cached){
        fx.set(cached.x);fy.set(cached.y);fz.set(cached.z);
        ({rx,ry,rz,cs,cw,external,cellReaction,cellDirectional}=cached);
      }else{
        fx.fill(0);fy.fill(0);fz.fill(0);
        for(const i of list)for(const j of index.query(p[i],1.65,i)){
          const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],dz=z(p[j])-z(p[i]),d=Math.hypot(dx,dy,dz);
          if(d>1.65)continue;
          const base=radius(g[i])+radius(g[j])-.025;
          const directional=d>.001?radius(g[i])*radial(initial.shapes[i],dx/d,dy/d,dz/d)+radius(g[j])*radial(initial.shapes[j],-dx/d,-dy/d,-dz/d)-.025:base;
          // Elastic center-spacing response, bounded against collapse or artificial inflation.
          const target=clamp(.6*base+.4*directional,.88*base,1.10*base);
          const same=kind(g[i])===kind(g[j]),scaffold=(matrix[i]+matrix[j])/2;
          let rigid=org?.isolateSupport?0:Math.max(org?.stiff?.[i]||0,org?.stiff?.[j]||0);
          // Explicit clone-only contact anisotropy. Preserve the base repulsion,
          // cartilage compression, ligament/tendon and all active muscle forces.
          // Deep compression always keeps the full original mineral resistance.
          if(joint&&joint.compliance>0&&i===joint.i&&j===joint.j&&kind(g[i])===6&&kind(g[j])===6&&d<=CONTACT&&!org.isolateSupport&&org.connectiveLinks?.get(pairKey(i,j))?.values[0]>0&&org.connectiveLinks.get(pairKey(i,j)).values[2]>0){
            const reduction=rigid*clamp(joint.compliance,0,.35)*(d>=target?1:d>=.90*target?.35:0);
            rigid-=reduction;if(reduction>0){jointForceSamples++;jointForceDelta+=Math.abs(d-target)*reduction*(d<target?3:1.5*Math.max(0,(1.65-d)/.65));}
          }
          const muscle=Math.max((org?.active?.[i]||0)*fiberProjection(org?.fiber?.[i],dx,dy,dz,d),(org?.active?.[j]||0)*fiberProjection(org?.fiber?.[j],dx,dy,dz,d));
          // Stiffened contacts resist deformation; powered muscle changes tensile force.
          const junction=org?.skinSeal&&initial.adj[i].includes(j)?Math.min(org.skinSeal[i]||0,org.skinSeal[j]||0):0;
          const attach=org?.connectiveLinks?.get(pairKey(i,j))?.values,ligament=attach?.[0]||0,tendon=attach?.[1]||0,cartilage=attach?.[2]||0;
          // Reinforce tensile links and resist compression via passive equal-and-opposite forces, never added motor energy.
          let force=(d<target?-(target-d)*(4.2+rigid*3+.30*junction+1.8*cartilage):(d-target)*(.18+(same?.18:0)+.14*scaffold+rigid*1.5+.45*junction+1.6*ligament+1.35*tendon)*Math.max(0,(1.65-d)/.65))+(d<=CONTACT?muscle*.46:0);
          if(differentiation&&i===differentiation.i&&j===differentiation.j&&d<=CONTACT&&ligament>=2/7&&cartilage>=2/7){
            // Changes the strain response of the loaded branch; the opposite
            // modulus changes equally and conversely, with fixed modulus sum.
            // Preserve all active contraction, mineral, membrane and skin terms.
            const delta=Math.min(differentiation.delta,.16*Math.min(1.6*ligament+1.35*tendon,1.8*cartilage)),compress=d<target,
              change=(differentiation.harden?-1:1)*(compress?-(target-d)*(differentiation.h===0?-delta:delta):(d-target)*(differentiation.h===1?-delta:delta)*Math.max(0,(1.65-d)/.65));
            force+=change;if(Math.abs(change)>1e-12){differentiationSamples++;differentiationForceDelta+=Math.abs(change);}
          }
          const ux=d>.001?dx/d:Math.cos(noise(i,j)*Math.PI*2),uy=d>.001?dy/d:Math.sin(noise(i,j)*Math.PI*2);
          const uz=d>.001?dz/d:0;fx[i]+=force*ux;fy[i]+=force*uy;fz[i]+=force*uz;fx[j]-=force*ux;fy[j]-=force*uy;fz[j]-=force*uz;
          if(jointMotor&&muscle>0&&d<=CONTACT){
            // Only actual active muscle forces already included above; do not
            // inject a torque, extra contraction, or external reaction force.
            const ends=[joint.i,joint.j];
            for(let h=0;h<2;h++){const id=ends[h],sign=i===id?1:j===id?-1:0;if(sign){jointMotor[h][0]+=sign*muscle*.46*ux;jointMotor[h][1]+=sign*muscle*.46*uy;}}
          }
          if(localGrip&&muscle>0&&d<=CONTACT&&(Number.isFinite(localGrip[i])||Number.isFinite(localGrip[j]))){
            const gi=localGrip[i]??.5,gj=localGrip[j]??.5,delta=gj-gi,impulse=muscle*.46;
            rx+=impulse*delta*ux;ry+=impulse*delta*uy;rz+=impulse*delta*uz;cs+=impulse*Math.abs(delta);cw+=impulse;
            if(externalMobility&&Number.isFinite(externalMobility[i])&&Number.isFinite(externalMobility[j])){
              // Equal-and-opposite contractile forces under unequal local
              // fluid/substrate mobility. Uniform mobility cancels exactly.
              const signed=impulse*(externalMobility[i]-externalMobility[j]);
              external[0]+=signed*ux;external[1]+=signed*uy;external[2]+=signed*uz;
              cellReaction[i]=(cellReaction[i]||0)+Math.abs(signed);cellReaction[j]=(cellReaction[j]||0)+Math.abs(signed);
              if(cellDirectional){const projected=signed*(ux*org.axis[0]+uy*org.axis[1]+uz*org.axis[2]);cellDirectional[i]=(cellDirectional[i]||0)+projected;cellDirectional[j]=(cellDirectional[j]||0)+projected;}
            }
          }
        }
        if(reusable&&step<4){
          cached={x:fx.slice(),y:fy.slice(),z:fz.slice(),rx,ry,rz,cs,cw,external,cellReaction,cellDirectional};
        }
      }
      const trial=[],continuous=bio&&step===0?[]:null;
      for(const i of list){
        const two=kind(g[i])===2||kind(g[i])===4, motility=two?.045:.022,ang=noise(i,step+33)*Math.PI*2;
        fx[i]+=motility*(cues[0]-cues[2])+Math.cos(ang)*.055;
        fy[i]+=motility*(cues[1]-cues[3])+Math.sin(ang)*.055;
        fz[i]+=motility*(org?.axis?.[2]||0)+(noise(i,step+113)-.5)*.11;
        if(org?.drag?.[i]){fx[i]+=org.drag[i][0];fy[i]+=org.drag[i][1];fz[i]+=org.drag[i][2];}
        const grip=motor?(localGrip?.[i]??clamp(.5+.48*org.gripPhase*Math.tanh((p[i][0]*org.axis[0]+p[i][1]*org.axis[1]+z(p[i])*(org.axis[2]||0))*.65))):0;
        const mobility=.32*active*(1-.55*matrix[i])*(1-.67*grip)*(1-.35*(org?.environmentDrag?.[i]||0)),dx=clamp(fx[i]*mobility,-.10,.10),dy=clamp(fy[i]*mobility,-.10,.10);
        if(jointDelta&&(i===joint.i||i===joint.j))jointDelta[i===joint.i?0:1]=[dx,dy];
        if(continuous&&Number.isFinite(localGrip?.[i]))continuous[i]=[p[i][0]+dx,p[i][1]+dy];
        trial[i]=[quant(p[i][0]+dx),quant(p[i][1]+dy),quant(Math.max(-8,Math.min(7.75,z(p[i])+clamp(fz[i]*mobility,-.10,.10))))];
      }
      if(jointDelta&&jointDelta.every(Boolean)&&jointForceSamples){
        const a=p[joint.i],b=p[joint.j],u=[b[0]-a[0],b[1]-a[1]],len=Math.hypot(...u);
        if(len>.2){
          const tangent=[-u[1]/len,u[0]/len],relative=(jointDelta[1][0]-jointDelta[0][0])*tangent[0]+(jointDelta[1][1]-jointDelta[0][1])*tangent[1],
            motor=(jointMotor[1][0]-jointMotor[0][0])*tangent[0]+(jointMotor[1][1]-jointMotor[0][1])*tangent[1];
          // Bound by both computed net motion and active-muscle projection.
          // Static rounding remainder is limited to half a lattice unit.
          if(relative*motor>0){const amount=Math.sign(relative)*Math.min(Math.abs(relative)/2,.16*Math.abs(motor),1/Q);
            for(let d=0;d<2;d++)jointImpulse[d]=clamp(jointImpulse[d]+amount*tangent[d],-1/Q,1/Q);}
        }
      }
      if(practiceRequested&&!practiceTrial){practiceTrial=trial.map(a=>a.slice());practiceContinuous=continuous;practiceReaction=[rx,ry,rz,cs,cw];if(externalMobility)practiceExternal=[external,cellReaction,cellDirectional];}
      if(tree){
        const solved=localMotion(list,p,trial,initial.adj,original,localGrip,step,bio,continuous),next=solved.p,f=solved.accepted;
        for(const i of list){drift[0]+=(next[i][0]-p[i][0])/list.length;drift[1]+=(next[i][1]-p[i][1])/list.length;drift[2]+=(z(next[i])-z(p[i]))/list.length;}
        if(localGrip&&f>0){reaction[0]+=rx*f;reaction[1]+=ry*f;reaction[2]+=rz*f;contrast+=cs*f;weight+=cw*f;}
        acceptExternal(external,cellReaction,f,cellDirectional);localMotionEvidence=solved.byCell;biomechanics=solved.biomechanics;p=next;break;
      }
      // Reject disconnected proposals; backtrack until continuous tissue integrity is maintained.
      let accepted=false;
      for(let k=0;k<5;k++){
        const trialIndex=spatial(list,trial);
        if(protectedJointPose(original,trial,initial,joint)&&connectedAll(list,trial,C,trialIndex)){
          if(motor)for(const i of list){drift[0]+=(trial[i][0]-p[i][0])/list.length;drift[1]+=(trial[i][1]-p[i][1])/list.length;drift[2]+=(z(trial[i])-z(p[i]))/list.length;}
          if(localGrip){const f=2**(-k);reaction[0]+=rx*f;reaction[1]+=ry*f;reaction[2]+=rz*f;contrast+=cs*f;weight+=cw*f;}
          if(cached&&list.some(i=>p[i][0]!==trial[i][0]||p[i][1]!==trial[i][1]||z(p[i])!==z(trial[i])))cached=null;
          acceptExternal(external,cellReaction,2**(-k),cellDirectional);p=trial;forceIndex=trialIndex;accepted=true;break;
        }
        for(const i of list)trial[i]=[quant((trial[i][0]+p[i][0])/2),quant((trial[i][1]+p[i][1])/2),quant((z(trial[i])+z(p[i]))/2)];
      }
      if(!accepted)break;
    }
    // The regular five-step solver has absolute precedence. Only a stalled
    // pose may attempt a single bounded paired bend from existing forces.
    // Reject any lost contact or excess compression. Its body deformation
    // is real and accounted for, but generates no new world travel credit.
    if(joint?.flex&&jointForceSamples&&list.every(i=>dist(p[i],original[i])<1e-10)&&jointImpulse.some(Boolean)){
      jointFlex=jointPairFlex(p,initial,joint.i,joint.j,jointImpulse,joint.residual);
      if(jointFlex.accepted)p=jointFlex.p;
    }
    // Track deformation, not translation of the entire body.
    // Resolve the compact depth lattice after continuous mechanics; stochastic rounding
    // retains weak vertical movement, and the entire persisted graph must stay connected.
    const candidate=p.map((a,i)=>{const floor=Math.floor(a[2]*4),q=(floor+(noise(i,229)<a[2]*4-floor?1:0))/4;return [a[0],a[1],quantZ(q)];});
    if(tree&&!joint?.protected)p=candidate; // already on the depth lattice and all tree edges preserved
    else if(protectedJointPose(original,candidate,initial,joint)&&connectedAll(list,candidate))p=candidate;
    else {const rounded=p.map(a=>[a[0],a[1],quantZ(a[2])]);p=protectedJointPose(original,rounded,initial,joint)&&connectedAll(list,rounded)?rounded:original;if(p===original){drift.fill(0);reaction.fill(0);contrast=0;externalReaction.fill(0);externalCell.length=0;if(externalDirectional)externalDirectional.length=0;}}
    const cx=list.reduce((v,i)=>v+p[i][0],0)/list.length,cy=list.reduce((v,i)=>v+p[i][1],0)/list.length,cz=list.reduce((v,i)=>v+z(p[i]),0)/list.length;
    const ox=list.reduce((v,i)=>v+original[i][0],0)/list.length,oy=list.reduce((v,i)=>v+original[i][1],0)/list.length,oz=list.reduce((v,i)=>v+z(original[i]),0)/list.length;
    const movement=list.reduce((v,i)=>v+Math.hypot(p[i][0]-original[i][0]-cx+ox,p[i][1]-original[i][1]-cy+oy,z(p[i])-z(original[i])-cz+oz),0)/list.length;
    // Quantized rigid recentering keeps pair distances exactly invariant.
    const sx=quant(cx),sy=quant(cy),sz=quantZ(cz);
    if(list.every(i=>Math.abs(p[i][0]-sx)<=30&&Math.abs(p[i][1]-sy)<=30&&z(p[i])-sz>=-8&&z(p[i])-sz<=7.75))for(const i of list)p[i]=[p[i][0]-sx,p[i][1]-sy,z(p[i])-sz];
    // Preserve successful Release 36 mechanics exactly. Only when they
    // produce neither deformation nor accepted motor contact do we sample
    // a bounded local relaxation using already-computed force proposals.
    // Transient coordinates are never committed or credited as travel.
    let practiceDeformation=0;
    if(practiceTrial&&movement<1e-10&&!weight&&practiceReaction[4]>0){
      const solved=localMotion(list,original,practiceTrial,initial.adj,original,localGrip,0,bio,practiceContinuous),f=solved.accepted;biomechanics=solved.biomechanics;
      if(f>0){
        localMotionEvidence=solved.byCell;
        practiceDeformation=list.reduce((sum,i)=>sum+(solved.byCell[i]||0),0)/list.length;
        const [rx,ry,rz,cs,cw]=practiceReaction;
        reaction[0]=rx*f;reaction[1]=ry*f;reaction[2]=rz*f;contrast=cs*f;weight=cw*f;if(practiceExternal)acceptExternal(practiceExternal[0],practiceExternal[1],f,practiceExternal[2]);
      }
    }
    if(externalMobility&&movement<1e-10&&Math.hypot(...drift)<1e-10&&practiceDeformation===0){externalReaction.fill(0);externalCell.length=0;if(externalDirectional)externalDirectional.length=0;}
    return {p,e:matrix,movement,drift,...(differentiation?{differentiationSamples,differentiationForceDelta}:{}),...(joint?{jointForceSamples,jointForceDelta,...(jointFlex?{jointFlex:{accepted:jointFlex.accepted,proposed:jointFlex.proposed,residual:jointFlex.residual}}:{})}:{}),...(biomechanics?{biomechanics}:{}),...(externalMobility?{externalReaction,externalCell,...(selection?{externalDirectional}:{})}:{}),...(tree||practiceDeformation>0?{localConstraint:true,localMotion:localMotionEvidence,practiceDeformation}:{}),...(localGrip?{contactReaction:reaction,contactContrast:weight?contrast/weight:0}:{})};
  }
  root.AriMechanogenesis=Object.freeze({pairKey,CONTACT,spatial,ids,read,pack,graph,connected,connectedAll,relax,protectedLocalMotion:localMotion,jointPairFlex,protectedJointPose,passiveRemodel,remodelOutcome,remodelMonitor,dist,radius,radial,quant,quantZ});
})(globalThis);

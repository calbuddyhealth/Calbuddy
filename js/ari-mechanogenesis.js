// Deterministic, bounded, off-lattice cell mechanics; cell IDs are storage slots, not coordinates.
(function(root){
  "use strict";
  const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",Q=64,C=220,CONTACT=1.26;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), quant=v=>Math.round(clamp(v,-30,30)*Q)/Q;
  const quantZ=v=>Math.round(clamp(Number.isFinite(v)?v:0,-8,7.75)*4)/4, z=p=>p?.[2]||0;
  const ids=g=>g.flatMap((v,i)=>v?[i]:[]);
  const kind=v=>v>>3;
  const radius=v=>[0,.49,.50,.46,.48,.51,.49,.49][kind(v)]||.49;
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],z(a)-z(b));
  function read(g,raw){
    const p=[],e=[],list=ids(g),valid=raw?.v===1&&typeof raw.p==="string"&&raw.p.length===list.length*4&&typeof raw.e==="string"&&raw.e.length===list.length&&[...raw.p+raw.e].every(x=>A.includes(x));
    const depth=valid&&typeof raw.z==="string"&&raw.z.length===list.length&&[...raw.z].every(x=>A.includes(x));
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
    const key=(x,y,z)=>x+":"+y+":"+z;
    for(const i of list){const [x,y,z=0]=p[i],k=key(Math.floor(x/width),Math.floor(y/width),Math.floor(z/width));if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(i);}
    function query([x,y,z=0],radius,after=-1){
      const found=[],rr=radius*radius;
      for(let a=Math.floor((x-radius)/width);a<=Math.floor((x+radius)/width);a++)for(let b=Math.floor((y-radius)/width);b<=Math.floor((y+radius)/width);b++)for(let c=Math.floor((z-radius)/width);c<=Math.floor((z+radius)/width);c++){
        const bucket=buckets.get(key(a,b,c));if(!bucket)continue;
        for(const i of bucket)if(i>after){checks++;const dx=p[i][0]-x,dy=p[i][1]-y,dz=(p[i][2]||0)-z;if(dx*dx+dy*dy+dz*dz<=rr)found.push(i);}
      }
      return found.sort((a,b)=>a-b);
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
    let r=shape.expansion;
    for(const [x,y,z,plane] of shape.planes){
      const dot=dx*x+dy*y+dz*z;
      if(dot>.01)r=Math.min(r,shape.expansion*(1-shape.compliance)+shape.compliance*plane/dot);
    }
    return clamp(r,.68,1.28);
  }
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
    for(const compliance of [.5,1]){
      const candidate={expansion:1,compliance,planes};
      // Approximate volume compensation with spherical radial quadrature, bounded
      // so heavily enclosed cells cannot invent unlimited material or size.
      const volume=angles.reduce((a,v)=>a+radial(candidate,...v)**3,0)/angles.length;
      candidate.expansion=clamp(1/Math.cbrt(volume),1,1.22);
      const samples=angles.map(v=>radial(candidate,...v)),strain=samples.reduce((a,v)=>a+Math.abs(v-1),0)/angles.length;
      const residual=planes.reduce((a,v)=>a+Math.max(0,radial(candidate,v[0],v[1],v[2])-v[3]),0)/planes.length;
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
    const x=p[i][0],y=p[i][1],zi=z(p[i]),open=angles.map(()=>true);
    let remaining=angles.length;
    for(const j of neighbors){
      const dx=p[j][0]-x,dy=p[j][1]-y,dz=z(p[j])-zi,threshold=.75*Math.hypot(dx,dy,dz);
      for(let a=0;a<angles.length;a++)if(open[a]){
        const [cx,cy,cz]=angles[a];
        if(dx*cx+dy*cy+dz*cz>threshold){open[a]=false;remaining--;}
      }
      if(!remaining)break;
    }
    return open;
  }
  function graph(g,p,full=true,adaptive=true){
    const list=ids(g),adj=[],pressure=[],exposure=[],shapes=[],index=spatial(list,p);let contacts=0;
    for(const i of list){adj[i]=[];pressure[i]=0;}
    for(const i of list)for(const j of index.query(p[i],CONTACT,i)){
      const d=dist(p[i],p[j]);adj[i].push(j);adj[j].push(i);contacts++;
      const overlap=full?Math.max(0,radius(g[i])+radius(g[j])-d):0;pressure[i]+=overlap;pressure[j]+=overlap;
    }
    const checks=index.checks;
    if(full){
      for(const i of list){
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
  function relax(g,p,e,noise,cues,energy,isolateRepair,org=null,adaptive=true,initialGraph=null){
    const list=ids(g);p=p.map(a=>[a[0],a[1],z(a)]);const original=p.map(a=>a.slice()),initial=initialGraph||graph(g,p,true,adaptive);
    // Local matrix production/decay. Matrix increases adhesion and limits motion.
    const matrix=e.slice();
    for(const i of list){const near=initial.adj[i],repair=(kind(g[i])===5?1:0)+near.filter(j=>kind(g[j])===5).length*.32;
      matrix[i]=Math.round(clamp(Math.max(0,(e[i]||0)-1/63)+(!isolateRepair&&energy>.35?.044*Math.min(2,repair):0))*63)/63;}
    if(list.length<2||energy<.18)return {p,e:matrix,movement:0,drift:[0,0,0]};
    const active=clamp((energy-.18)/.5),motor=org?.active?.some(x=>x>0),drift=[0,0,0];
    // Overdamped mechanics: short-range repulsion, homotypic adhesion and local cue-driven motility.
    for(let step=0;step<5;step++){
      const f=[];
      for(const i of list)f[i]=[0,0,0];
      const index=spatial(list,p);
      for(const i of list)for(const j of index.query(p[i],1.65,i)){
        const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],dz=z(p[j])-z(p[i]),d=Math.hypot(dx,dy,dz);
        if(d>1.65)continue;
        const base=radius(g[i])+radius(g[j])-.025;
        const directional=d>.001?radius(g[i])*radial(initial.shapes[i],dx/d,dy/d,dz/d)+radius(g[j])*radial(initial.shapes[j],-dx/d,-dy/d,-dz/d)-.025:base;
        // Elastic center-spacing response, bounded against collapse or artificial inflation.
        const target=clamp(.6*base+.4*directional,.88*base,1.10*base);
        const same=kind(g[i])===kind(g[j]),scaffold=(matrix[i]+matrix[j])/2;
        const rigid=org?.isolateSupport?0:Math.max(org?.stiff?.[i]||0,org?.stiff?.[j]||0);
        const projection=i=>{const a=org?.fiber?.[i];return a&&d>.001?.25+.75*((a[0]*dx+a[1]*dy+a[2]*dz)/d)**2:1;};
        const muscle=Math.max((org?.active?.[i]||0)*projection(i),(org?.active?.[j]||0)*projection(j));
        // Stiffened contacts resist deformation; powered muscle changes tensile force.
        const junction=org?.skinSeal&&initial.adj[i].includes(j)?Math.min(org.skinSeal[i]||0,org.skinSeal[j]||0):0;
        const attach=org?.connectiveLinks?.get(i*1024+j)?.values,ligament=attach?.[0]||0,tendon=attach?.[1]||0,cartilage=attach?.[2]||0;
        // Reinforce tensile links and resist compression via passive equal-and-opposite forces, never added motor energy.
        const force=(d<target?-(target-d)*(4.2+rigid*3+.30*junction+1.8*cartilage):(d-target)*(.18+(same?.18:0)+.14*scaffold+rigid*1.5+.45*junction+1.6*ligament+1.35*tendon)*Math.max(0,(1.65-d)/.65))+(d<=CONTACT?muscle*.46:0);
        const ux=d>.001?dx/d:Math.cos(noise(i,j)*Math.PI*2),uy=d>.001?dy/d:Math.sin(noise(i,j)*Math.PI*2);
        const uz=d>.001?dz/d:0;f[i][0]+=force*ux;f[i][1]+=force*uy;f[i][2]+=force*uz;f[j][0]-=force*ux;f[j][1]-=force*uy;f[j][2]-=force*uz;
      }
      const trial=[];
      for(const i of list){
        const two=kind(g[i])===2||kind(g[i])===4, motility=two?.045:.022,ang=noise(i,step+33)*Math.PI*2;
        f[i][0]+=motility*(cues[0]-cues[2])+Math.cos(ang)*.055;
        f[i][1]+=motility*(cues[1]-cues[3])+Math.sin(ang)*.055;
        f[i][2]+=motility*(org?.axis?.[2]||0)+(noise(i,step+113)-.5)*.11;
        if(org?.drag?.[i])for(let j=0;j<3;j++)f[i][j]+=org.drag[i][j];
        const grip=motor?clamp(.5+.48*org.gripPhase*Math.tanh((p[i][0]*org.axis[0]+p[i][1]*org.axis[1]+z(p[i])*(org.axis[2]||0))*.65)):0;
        const mobility=.32*active*(1-.55*matrix[i])*(1-.67*grip)*(1-.35*(org?.environmentDrag?.[i]||0)),dx=clamp(f[i][0]*mobility,-.10,.10),dy=clamp(f[i][1]*mobility,-.10,.10);
        trial[i]=[quant(p[i][0]+dx),quant(p[i][1]+dy),quant(Math.max(-8,Math.min(7.75,z(p[i])+clamp(f[i][2]*mobility,-.10,.10))))];
      }
      // Reject disconnected proposals; backtrack until continuous tissue integrity is maintained.
      let accepted=false;
      for(let k=0;k<5;k++){
        if(connected(graph(g,trial,false)).size===list.length){
          if(motor)for(const i of list){drift[0]+=(trial[i][0]-p[i][0])/list.length;drift[1]+=(trial[i][1]-p[i][1])/list.length;drift[2]+=(z(trial[i])-z(p[i]))/list.length;}
          p=trial;accepted=true;break;
        }
        for(const i of list)trial[i]=[quant((trial[i][0]+p[i][0])/2),quant((trial[i][1]+p[i][1])/2),quant((z(trial[i])+z(p[i]))/2)];
      }
      if(!accepted)break;
    }
    // Track deformation, not translation of the entire body.
    // Resolve the compact depth lattice after continuous mechanics; stochastic rounding
    // retains weak vertical movement, and the entire persisted graph must stay connected.
    const candidate=p.map((a,i)=>{const floor=Math.floor(a[2]*4),q=(floor+(noise(i,229)<a[2]*4-floor?1:0))/4;return [a[0],a[1],quantZ(q)];});
    if(connected(graph(g,candidate,false)).size===list.length)p=candidate;
    else {const rounded=p.map(a=>[a[0],a[1],quantZ(a[2])]);p=connected(graph(g,rounded,false)).size===list.length?rounded:original;if(p===original)drift.fill(0);}
    const cx=list.reduce((v,i)=>v+p[i][0],0)/list.length,cy=list.reduce((v,i)=>v+p[i][1],0)/list.length,cz=list.reduce((v,i)=>v+z(p[i]),0)/list.length;
    const ox=list.reduce((v,i)=>v+original[i][0],0)/list.length,oy=list.reduce((v,i)=>v+original[i][1],0)/list.length,oz=list.reduce((v,i)=>v+z(original[i]),0)/list.length;
    const movement=list.reduce((v,i)=>v+Math.hypot(p[i][0]-original[i][0]-cx+ox,p[i][1]-original[i][1]-cy+oy,z(p[i])-z(original[i])-cz+oz),0)/list.length;
    // Quantized rigid recentering keeps pair distances exactly invariant.
    const sx=quant(cx),sy=quant(cy),sz=quantZ(cz);
    if(list.every(i=>Math.abs(p[i][0]-sx)<=30&&Math.abs(p[i][1]-sy)<=30&&z(p[i])-sz>=-8&&z(p[i])-sz<=7.75))for(const i of list)p[i]=[p[i][0]-sx,p[i][1]-sy,z(p[i])-sz];
    return {p,e:matrix,movement,drift};
  }
  root.AriMechanogenesis=Object.freeze({CONTACT,spatial,ids,read,pack,graph,connected,relax,dist,radius,radial,quant,quantZ});
})(globalThis);

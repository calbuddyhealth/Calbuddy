// Deterministic, bounded, off-lattice cell mechanics; cell IDs are storage slots, not coordinates.
(function(root){
  "use strict";
  const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",Q=64,C=220,CONTACT=1.26;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), quant=v=>Math.round(clamp(v,-30,30)*Q)/Q;
  const ids=g=>g.flatMap((v,i)=>v?[i]:[]);
  const kind=v=>v>>3;
  const radius=v=>[0,.49,.50,.46,.48,.51,.49,.49][kind(v)]||.49;
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function read(g,raw){
    const p=[],e=[],list=ids(g),valid=raw?.v===1&&typeof raw.p==="string"&&raw.p.length===list.length*4&&typeof raw.e==="string"&&raw.e.length===list.length&&[...raw.p+raw.e].every(x=>A.includes(x));
    list.forEach((i,j)=>{
      const n=k=>(A.indexOf(raw.p[j*4+k])*64+A.indexOf(raw.p[j*4+k+1])-2048)/Q;
      p[i]=valid?[quant(n(0)),quant(n(2))]:[quant(i%21-10),quant(Math.floor(i/21)-10)];
      e[i]=valid?A.indexOf(raw.e[j])/63:0;
    });
    return {p,e,movement:valid&&Number.isFinite(raw.m)?clamp(raw.m,0,2):0};
  }
  function pack(g,p,e,movement=0){
    const enc=x=>{const n=Math.round(quant(x)*Q)+2048;return A[n>>6]+A[n&63];};
    let s="",matrix="";
    for(const i of ids(g)){s+=enc(p[i][0])+enc(p[i][1]);matrix+=A[Math.round(clamp(e[i]||0)*63)];}
    return {v:1,p:s,e:matrix,m:Math.round(clamp(movement,0,2)*10000)/10000};
  }
  // Uniform spatial hash. A query only visits nearby buckets; sorting by stable ID
  // preserves the exact pair iteration order of the original all-pairs solver.
  function spatial(list,p){
    const width=1.65,buckets=new Map();let checks=0;
    const key=(x,y)=>x+":"+y;
    for(const i of list){const [x,y]=p[i],k=key(Math.floor(x/width),Math.floor(y/width));if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(i);}
    function query([x,y],radius,after=-1){
      const found=[],rr=radius*radius;
      for(let a=Math.floor((x-radius)/width);a<=Math.floor((x+radius)/width);a++)for(let b=Math.floor((y-radius)/width);b<=Math.floor((y+radius)/width);b++){
        const bucket=buckets.get(key(a,b));if(!bucket)continue;
        for(const i of bucket)if(i>after){checks++;const dx=p[i][0]-x,dy=p[i][1]-y;if(dx*dx+dy*dy<=rr)found.push(i);}
      }
      return found.sort((a,b)=>a-b);
    }
    return {query,get checks(){return checks;}};
  }
  const angles=Array.from({length:12},(_,k)=>[Math.cos(k*Math.PI/6),Math.sin(k*Math.PI/6)]);
  function graph(g,p,full=true){
    const list=ids(g),adj=[],pressure=[],exposure=[],index=spatial(list,p);let contacts=0;
    for(const i of list){adj[i]=[];pressure[i]=0;}
    for(const i of list)for(const j of index.query(p[i],CONTACT,i)){
      const d=dist(p[i],p[j]);adj[i].push(j);adj[j].push(i);contacts++;
      const overlap=full?Math.max(0,radius(g[i])+radius(g[j])-d):0;pressure[i]+=overlap;pressure[j]+=overlap;
    }
    const checks=index.checks;
    if(full)for(const i of list){
      const neighbors=adj[i].map(j=>{const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],n=Math.hypot(dx,dy);return [dx,dy,.75*n];});
      let free=0;for(const [cx,cy] of angles)if(!neighbors.some(([dx,dy,threshold])=>dx*cx+dy*cy>threshold))free++;
      exposure[i]=free/12;pressure[i]=clamp(pressure[i]);
    }
    return {ids:list,adj,pressure,exposure,contacts,index,checks};
  }
  function connected(net,founder=C){
    const found=new Set(net.adj[founder]?[founder]:[]),queue=[...found];
    for(let k=0;k<queue.length;k++)for(const j of net.adj[queue[k]])if(!found.has(j)){found.add(j);queue.push(j);}
    return found;
  }
  function relax(g,p,e,noise,cues,energy,isolateRepair,org=null){
    const list=ids(g),original=p.map(a=>a.slice()),initial=graph(g,p);
    // Local matrix production/decay. Matrix increases adhesion and limits motion.
    const matrix=e.slice();
    for(const i of list){const near=initial.adj[i],repair=(kind(g[i])===5?1:0)+near.filter(j=>kind(g[j])===5).length*.32;
      matrix[i]=Math.round(clamp(Math.max(0,(e[i]||0)-1/63)+(!isolateRepair&&energy>.35?.044*Math.min(2,repair):0))*63)/63;}
    if(list.length<2||energy<.18)return {p,e:matrix,movement:0,drift:[0,0]};
    const active=clamp((energy-.18)/.5),motor=org?.active?.some(x=>x>0),drift=[0,0];
    // Overdamped mechanics: short-range repulsion, homotypic adhesion and local cue-driven motility.
    for(let step=0;step<5;step++){
      const f=[];
      for(const i of list)f[i]=[0,0];
      const index=spatial(list,p);
      for(const i of list)for(const j of index.query(p[i],1.65,i)){
        const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],d=Math.hypot(dx,dy);
        if(d>1.65)continue;
        const target=radius(g[i])+radius(g[j])-.025;
        const same=kind(g[i])===kind(g[j]),scaffold=(matrix[i]+matrix[j])/2;
        const rigid=org?.isolateSupport?0:Math.max(org?.stiff?.[i]||0,org?.stiff?.[j]||0);
        const muscle=Math.max(org?.active?.[i]||0,org?.active?.[j]||0);
        // Stiffened contacts resist deformation; powered muscle changes tensile force.
        const force=(d<target?-(target-d)*(4.2+rigid*3):(d-target)*(.18+(same?.18:0)+.14*scaffold+rigid*1.5)*Math.max(0,(1.65-d)/.65))+(d<=CONTACT?muscle*.46:0);
        const ux=d>.001?dx/d:Math.cos(noise(i,j)*Math.PI*2),uy=d>.001?dy/d:Math.sin(noise(i,j)*Math.PI*2);
        f[i][0]+=force*ux;f[i][1]+=force*uy;f[j][0]-=force*ux;f[j][1]-=force*uy;
      }
      const trial=[];
      for(const i of list){
        const two=kind(g[i])===2||kind(g[i])===4, motility=two?.045:.022,ang=noise(i,step+33)*Math.PI*2;
        f[i][0]+=motility*(cues[0]-cues[2])+Math.cos(ang)*.055;
        f[i][1]+=motility*(cues[1]-cues[3])+Math.sin(ang)*.055;
        const grip=motor?clamp(.5+.48*org.gripPhase*Math.tanh((p[i][0]*org.axis[0]+p[i][1]*org.axis[1])*.65)):0;
        const mobility=.32*active*(1-.55*matrix[i])*(1-.67*grip),dx=clamp(f[i][0]*mobility,-.10,.10),dy=clamp(f[i][1]*mobility,-.10,.10);
        trial[i]=[quant(p[i][0]+dx),quant(p[i][1]+dy)];
      }
      // Reject disconnected proposals; backtrack until continuous tissue integrity is maintained.
      let accepted=false;
      for(let k=0;k<5;k++){
        if(connected(graph(g,trial,false)).size===list.length){
          if(motor)for(const i of list){drift[0]+=(trial[i][0]-p[i][0])/list.length;drift[1]+=(trial[i][1]-p[i][1])/list.length;}
          p=trial;accepted=true;break;
        }
        for(const i of list)trial[i]=[quant((trial[i][0]+p[i][0])/2),quant((trial[i][1]+p[i][1])/2)];
      }
      if(!accepted)break;
    }
    // Track deformation, not translation of the entire body.
    const cx=list.reduce((v,i)=>v+p[i][0],0)/list.length,cy=list.reduce((v,i)=>v+p[i][1],0)/list.length;
    const ox=list.reduce((v,i)=>v+original[i][0],0)/list.length,oy=list.reduce((v,i)=>v+original[i][1],0)/list.length;
    const movement=list.reduce((v,i)=>v+Math.hypot(p[i][0]-original[i][0]-cx+ox,p[i][1]-original[i][1]-cy+oy),0)/list.length;
    // Quantized rigid recentering keeps pair distances exactly invariant.
    const sx=quant(cx),sy=quant(cy);
    if(list.every(i=>Math.abs(p[i][0]-sx)<=30&&Math.abs(p[i][1]-sy)<=30))for(const i of list)p[i]=[p[i][0]-sx,p[i][1]-sy];
    return {p,e:matrix,movement,drift};
  }
  root.AriMechanogenesis=Object.freeze({CONTACT,spatial,ids,read,pack,graph,connected,relax,dist,radius,quant});
})(globalThis);

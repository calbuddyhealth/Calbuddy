// Bounded, embodied organ analogues. No anatomy template, paid model calls, or age gates.
// The old role grid is retained for backward-safe snapshots; specialist roles are an additive overlay.
(function(root){
  "use strict";
  const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",M=root.AriMechanogenesis;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),r=x=>Math.round(x*10000)/10000||0;
  const finite=(v,a,b,f=0)=>Number.isFinite(v)?clamp(v,a,b):f;
  const code=x=>A[Math.round(clamp(x)*63)],k=v=>v>>3,signal=v=>(v&7)/7;
  const directions=[[1,0],[0,1],[-1,0],[0,-1]],patches=directions.map(([x,y])=>[x*6,y*6]), patchPositions=patches.map(([x,y],i)=>[x,y,[1.2,-1.5,1.0,-1.2][i]]);
  const height=o=>o.h?.[10]||0,targetFor=(o,a)=>o.h?.length>=11?patchPositions[a]:patches[a]?.concat(0);
  const obstacles=[[2.6,2.6,1.05],[-3,1.8,.85],[1.8,-3.2,.9]],GAITS=[{frequency:1.15,wavelength:.72},{frequency:1.65,wavelength:.95},{frequency:2.2,wavelength:1.24}];
  function valid(g,raw){return raw?.v===1&&typeof raw.c==="string"&&raw.c.length===M.ids(g).length*5&&[...raw.c].every(x=>A.includes(x));}
  function effective(g,raw){
    if(!valid(g,raw))return g;
    const out=g.slice();M.ids(g).forEach((i,j)=>{
      const role=A.indexOf(raw.c[j*5])>>3;
      if((role===6&&k(g[i])===5)||(role===7&&k(g[i])===4))out[i]=role*8+(g[i]&7);
    });return out;
  }
  function legacy(g){return g.map(v=>k(v)===6?40+(v&7):k(v)===7?32+(v&7):v);}
  function read(g,raw){
    const ok=valid(g,raw),stiff=[],exc=[],nut=[],waste=[];
    M.ids(g).forEach((i,j)=>{
      stiff[i]=ok?(A.indexOf(raw.c[j*5])&7)/7:0;
      exc[i]=ok?A.indexOf(raw.c[j*5+1])/63:0;
      nut[i]=ok?A.indexOf(raw.c[j*5+2])/63:signal(g[i]);
      waste[i]=ok?(A.indexOf(raw.c[j*5+3])*64+A.indexOf(raw.c[j*5+4]))/4095:0;
    });
    const values=Array.isArray(raw?.h)&&ok?raw.h:[];
    // Habitat x,y, lifetime locomotion, last displacement, work, nutrient flux, clearance, intake, actuation, load.
    const h=[r(finite(values[0],-8,8)),r(finite(values[1],-8,8)),r(finite(values[2],0,1e6)),
      ...Array.from({length:7},(_,i)=>r(finite(values[i+3],0,i===0?2:i===1?.02:i>=5?1:1000))),r(finite(values[10],-8,8))];
    return {stiff,exc,nut,waste,h};
  }
  function pack(g,o){
    let c="";for(const i of M.ids(g)){
      const role=k(g[i]),mineral=role===6?Math.round(clamp(o.stiff[i]||0)*7):0;
      const w=Math.round(clamp(o.waste[i]||0)*4095);c+=A[(role>=6?role*8:0)+mineral]+code(o.exc[i]||0)+code(o.nut[i]||0)+A[w>>6]+A[w&63];
    }return {v:1,c,h:o.h.map(r)};
  }
  function habitat(o,action){
    if(action===4||!directions[action])return {access:1,traction:1};
    const [x,y]=o.h,z=height(o),patch=targetFor(o,action),d=Math.hypot(x-patch[0],y-patch[1],z-patch[2]);
    // Ambient sector harvesting remains available to immature bodies; movement improves access.
    return {access:clamp(1.16-.026*d,.82,1.16),traction:1-.35*Math.max(0,...obstacles.map(([a,b,c])=>clamp(1-(Math.hypot(x-a,y-b,z)-c)/2)))};
  }
  // Sense a nearby obstacle, and deflect around its edge rather than teleport past it.
  function steer(o,action){
    const target=targetFor(o,action);if(!target)return [0,0,0];
    const [x,y]=o.h,z=height(o),dx=target[0]-x,dy=target[1]-y,dz=target[2]-z,d=Math.hypot(dx,dy,dz);
    if(d<.12)return [0,0,0];
    let ax=dx/d,ay=dy/d,az=dz/d;
    for(const [a,b,radius] of obstacles){
      const ox=a-x,oy=b-y,oz=-z,dist=Math.hypot(ox,oy,oz);
      if(dist>radius+2.1||dist<.001)continue;
      const ux=ox/dist,uy=oy/dist,uz=oz/dist,forward=ax*ux+ay*uy+az*uz;
      if(forward>.15){
        const side=ax*(-uy)+ay*ux>=0?1:-1,avoid=clamp((radius+2.1-dist)/1.65)*forward;
        ax=ax*(1-avoid)-uy*side*avoid-ux*.28*avoid;
        ay=ay*(1-avoid)+ux*side*avoid-uy*.28*avoid;
        az=az*(1-avoid)-uz*.28*avoid;
        const norm=Math.hypot(ax,ay,az);if(norm>.001){ax/=norm;ay/=norm;az/=norm;}
      }
    }
    return [ax,ay,az];
  }
  function move(o,dx,dy,dz=0){
    const old=o.h;let xx=old[0],yy=old[1],zz=height(o);
    // Sweep the represented center through a volume, with spherical obstacle collisions.
    const steps=Math.min(32,Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.24)));
    const clear=(x,y,z)=>obstacles.every(([a,b,c])=>Math.hypot(x-a,y-b,z)>=c);
    let traveled=0;
    for(let j=0;j<steps;j++){
      const x=clamp(xx+dx/steps,-8,8),y=clamp(yy+dy/steps,-8,8),z=clamp(zz+dz/steps,-8,8),beforeX=xx,beforeY=yy,beforeZ=zz;
      if(clear(x,y,z)){xx=x;yy=y;zz=z;}
      else{if(clear(x,yy,zz))xx=x;if(clear(xx,y,zz))yy=y;if(clear(xx,yy,z))zz=z;}
      traveled+=Math.hypot(xx-beforeX,yy-beforeY,zz-beforeZ);
    }
    return [r(xx),r(yy),r(clamp(old[2]+traveled,0,1e6)),r(traveled),r(zz)];
  }
  // Convert measured local actuation to substrate-coupled thrust in habitat units.
  // There is no waypoint translation: without a contracting body there is no locomotion.
  function locomote(g,p,net,o,prepared,motion,action,isolation){
    const paths=integration(g,net,o,isolation),axis=prepared.axis,dist=Math.hypot(...axis),n=Math.max(1,net.ids.length);
    if(action===4||!prepared.work||dist<.001)return {movement:move(o,0,0),attempted:0,progress:0,thrust:0,motorCost:prepared.work};
    let tension=0;
    for(const i of net.ids)if(k(g[i])===7&&prepared.active[i]>0){
      const neighbors=net.adj[i],alignment=neighbors.reduce((sum,j)=>{
        const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],dz=(p[j][2]||0)-(p[i][2]||0),d=Math.hypot(dx,dy,dz);
        return sum+Math.abs((dx*axis[0]+dy*axis[1]+dz*(axis[2]||0))/Math.max(.001,d));
      },0)/Math.max(1,neighbors.length);
      const grip=paths.anchored.has(i)?1:.25,relay=paths.motor.has(i)?1:.18,carrier=paths.supplied(i)?1:.50;
      tension+=prepared.active[i]*alignment*grip*relay*carrier;
    }
    const traction=habitat(o,action).traction,thrust=Math.min(.33,35*tension/n)*traction;
    const drift=motion.drift.map(v=>v*2.5*traction);
    let dx=drift[0]+axis[0]*thrust,dy=drift[1]+axis[1]*thrust,dz=(drift[2]||0)+(axis[2]||0)*thrust;
    const magnitude=Math.hypot(dx,dy,dz),scale=magnitude>.42?.42/magnitude:1;dx*=scale;dy*=scale;dz*=scale;
    const movement=move(o,dx,dy,dz),target=targetFor(o,action);
    const progress=Math.hypot(o.h[0]-target[0],o.h[1]-target[1],height(o)-target[2])-Math.hypot(movement[0]-target[0],movement[1]-target[1],movement[4]-target[2]);
    return {movement,attempted:r(Math.hypot(dx,dy,dz)),progress:r(progress),thrust:r(thrust),motorCost:r(prepared.work+.003*movement[3])};
  }
  // All paths use actual contact edges. Role activation can be suppressed without deleting anatomy.
  function integration(g,net,o,isolation=0){
    const motor=new Set(),queue=[],support=new Set(),delivery=new Set();
    for(const i of net.ids){
      const role=k(g[i]);
      if(role===4&&isolation!==4){motor.add(i);queue.push(i);}
      if(role===7&&isolation!==6&&net.adj[i].some(j=>k(g[j])===6))support.add(i);
      if(isolation!==3&&(role===3||net.adj[i].some(j=>k(g[j])===3)))delivery.add(i);
    }
    for(let at=0;at<queue.length;at++)for(const j of net.adj[queue[at]]){
      if((k(g[j])===4||k(g[j])===7)&&!motor.has(j)){motor.add(j);queue.push(j);}
    }
    const muscles=net.ids.filter(i=>k(g[i])===7);
    // Local transport and structural support actually constrain usable muscle output.
    const supplied=i=>delivery.has(i)||net.adj[i].some(j=>delivery.has(j));
    const anchored=new Set(support),chain=[...support];
    for(let at=0;at<chain.length;at++)for(const j of net.adj[chain[at]])if(k(g[j])===7&&!anchored.has(j)){anchored.add(j);chain.push(j);}
    const integrated=muscles.filter(i=>motor.has(i)&&anchored.has(i)&&supplied(i)&&isolation!==7);
    const mean=(xs,fn)=>r(xs.reduce((a,i)=>a+fn(i),0)/Math.max(1,xs.length));
    return {motor,anchored,supplied,integrated,metrics:{
      motorReach:mean(muscles,i=>motor.has(i)?1:0),supportReach:mean(muscles,i=>anchored.has(i)?1:0),transportReach:mean(muscles,i=>supplied(i)?1:0),
      integratedMuscle:integrated.length,integratedMuscleFraction:r(integrated.length/Math.max(1,muscles.length)),
      integratedExcitation:mean(integrated,i=>o.exc[i]||0),
      integratedNutrients:mean(integrated,i=>o.nut[i]||0)
    }};
  }
  // Local sensory/contractile excitation and load-dependent mineral deposition.
  function prepare(g,p,net,o,energy,action,t,cues,isolation,gait=1){
    const pattern=GAITS[gait]||GAITS[1],stiff=o.stiff.slice(),exc=o.exc.slice(),active=[],load=[],axis=steer(o,action);
    const ids=net.ids,paths=integration(g,net,o,isolation);let mineralCost=0,work=0,contraction=0;
    for(const i of ids){
      const role=k(g[i]),ns=net.adj[i],s=signal(g[i]),q=o.nut[i]||0;
      const strain=ns.length?ns.reduce((a,j)=>a+Math.abs(M.dist(p[i],p[j])-(M.radius(g[i])+M.radius(g[j])-.025)),0)/ns.length:0;
      load[i]=clamp(net.pressure[i]*.8+strain*2.7);
      if(role===6){
        const prev=stiff[i]||0;
        // Quantized material accumulates only where loaded and supplied; underuse permits resorption.
        let next=prev;
        if(isolation!==6&&energy>.45&&q>.20&&load[i]>.075&&root.AriLife.noise(i,t,142)<clamp(load[i]*1.8+.12))next=clamp(prev+1/7);
        else if(load[i]<.04&&root.AriLife.noise(i,t,143)<.16)next=clamp(prev-1/7);
        stiff[i]=Math.round(next*7)/7;mineralCost+=Math.max(0,stiff[i]-prev)*.00045;
      }else stiff[i]=0;
      const linked=ns.filter(j=>k(g[j])===4||k(g[j])===7),relay=isolation===4?0:linked.reduce((a,j)=>a+(o.exc[j]||0),0)/Math.max(1,linked.length);
      const wave=.5+.5*Math.sin(t*pattern.frequency-(p[i][0]*axis[0]+p[i][1]*axis[1]+(p[i][2]||0)*(axis[2]||0))*pattern.wavelength);
      const local=role===4&&isolation!==4&&action!==4?wave*(.35+.65*cues[action])*(.4+.6*net.exposure[i]):0;
      exc[i]=role===4||role===7?clamp(.20*(o.exc[i]||0)+.52*relay+local):0;
      if(role===7&&action!==4&&isolation!==7&&energy>.34){
        // Intrinsic twitch remains possible; coordinated movement requires sensory relay,
        // nutrient delivery and a load-bearing attachment path.
        const motorDrive=paths.motor.has(i)&&isolation!==4?exc[i]:0;
        const anchor=paths.anchored.has(i)?1:.36,carrier=paths.supplied(i)?1:.60;
        active[i]=clamp((motorDrive*.88+wave*.12)*s*(.15+.85*q)*anchor*carrier);
        work+=active[i]*.00035;contraction+=active[i];
      }else active[i]=0;
    }
    // Hard energy ceiling prevents contraction from draining an organism in one cycle.
    const scale=work>.004?.004/work:1;if(scale<1)for(const i of ids)active[i]*=scale;
    return {stiff,exc,active,load,work:work>0?Math.max(.0001,r(Math.min(work,.004))):0,mineralCost:r(Math.min(.002,mineralCost)),contraction:r(contraction*scale/Math.max(1,ids.filter(i=>k(g[i])===7).length)),axis,gripPhase:Math.sin(t*pattern.frequency)>0?1:-1};
  }
  function flow(g,net,o,energy,p,cues,env,isolation){
    const ids=net.ids,nut=o.nut.slice(),waste=o.waste.slice(),n=ids.length;let intake=0,flux=0,clearance=0;
    // Local carrier stock is a separate normalized delivery pool, not additional global energy.
    const weights=ids.map(i=>net.exposure[i]*(k(g[i])===2&&isolation!==2?2.4:1));
    const total=weights.reduce((a,x)=>a+x,0),incoming=(p.ambient+p.harvest)*n*.9;
    for(let j=0;j<n;j++){
      const i=ids[j],supply=Math.min(1-(nut[i]||0),incoming*weights[j]/Math.max(.001,total));
      nut[i]=clamp((nut[i]||0)+supply);intake+=supply;waste[i]=clamp(waste[i]||0);
    }
    // Pairwise conservative transfer; transport cells increase conductance along real contacts.
    for(let pass=0;pass<2;pass++)for(const i of ids)for(const j of net.adj[i])if(j>i){
      const conduit=isolation!==3&&(k(g[i])===3||k(g[j])===3),rate=conduit?.22:.035;
      const delta=(nut[i]-nut[j])*rate,wd=(waste[i]-waste[j])*(conduit?.35:.07);
      nut[i]-=delta;nut[j]+=delta;waste[i]-=wd;waste[j]+=wd;flux+=Math.abs(delta);
    }
    for(const i of ids){
      const used=Math.min(nut[i],.018+(k(g[i])===7?.018:0)+(k(g[i])===6?.006:0));
      nut[i]-=used;waste[i]=clamp(waste[i]+used*.42);
      const repair=k(g[i])===5&&isolation!==5,metab=k(g[i])===2&&isolation!==2;
      const cleared=Math.min(waste[i],.003+net.exposure[i]*(.025+(repair?.09:0)+(metab?.045:0)));
      waste[i]-=cleared;clearance+=cleared;
    }
    return {nut,waste,flux:r(flux),intake:r(intake),clearance:r(clearance)};
  }
  function inspect(g,net,o,isolation,p){
    const ids=net.ids,n=Math.max(1,ids.length),support=ids.filter(i=>k(g[i])===6),muscle=ids.filter(i=>k(g[i])===7);
    const supportPairs=support.flatMap(i=>net.adj[i].filter(j=>j>i&&k(g[j])===6).map(j=>[i,j]));
    const supportStrain=p?r(supportPairs.reduce((a,[i,j])=>a+Math.abs(M.dist(p[i],p[j])-(M.radius(g[i])+M.radius(g[j])-.025)),0)/Math.max(1,supportPairs.length)):0;
    const skeletalLinks=support.reduce((a,i)=>a+net.adj[i].filter(j=>j>i&&k(g[j])===6).length,0);
    const contractileLinks=muscle.reduce((a,i)=>a+net.adj[i].filter(j=>j>i&&k(g[j])===7).length,0);
    const motorLinks=muscle.reduce((a,i)=>a+net.adj[i].filter(j=>k(g[j])===4).length,0);
    const attachments=muscle.reduce((a,i)=>a+net.adj[i].filter(j=>k(g[j])===6).length,0);
    const stiffness=isolation===6?0:support.reduce((a,i)=>a+(o.stiff[i]||0)*Math.min(1,net.adj[i].length/3),0)/Math.max(1,support.length);
    const transport=ids.filter(i=>k(g[i])===3),conduits=transport.reduce((a,i)=>a+net.adj[i].filter(j=>j>i&&k(g[j])===3).length,0);
    return {...integration(g,net,o,isolation).metrics,supportStrain,skeletalLinks,contractileLinks,motorLinks,attachments,conduits,stiffness:r(stiffness),nutrients:r(ids.reduce((a,i)=>a+(o.nut[i]||0),0)/n),waste:r(ids.reduce((a,i)=>a+(o.waste[i]||0),0)/n),excitation:r(ids.reduce((a,i)=>a+(o.exc[i]||0),0)/n),x:o.h[0],y:o.h[1],z:height(o),distance:o.h[2],lastDistance:o.h[3],work:o.h[4],flux:o.h[5],clearance:o.h[6],intake:o.h[7],contraction:o.h[8],load:o.h[9]};
  }
  root.AriOrganogenesis=Object.freeze({effective,legacy,read,pack,integration,prepare,flow,inspect,habitat,move,steer,locomote,patches,patchPositions,obstacles,GAITS});
})(globalThis);

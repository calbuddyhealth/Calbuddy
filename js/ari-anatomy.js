// R50: movement-dependent plasticity in disposable R49 descendants.
(function(root){
  "use strict";
  const B=root.AriMorphogenesis,M=root.AriMechanogenesis,O=root.AriOrganogenesis;
  const round=x=>Math.round(x*1e6)/1e6;
  function eligible(s){
    const l=s.live;
    return s.energy>.60&&l.reserve>=.085&&l.fatigue<.36&&!l.remaining&&!l.body.remaining&&!l.body.isolation;
  }
  // Preserve the entire current contact graph, including all supply and
  // motor paths. Neither cell can approach its closest neighbor more closely.
  function propose(body,recruited,axis){
    const view=B.geometry(body),{g,p,net,organ,e}=view;
    if(M.connected(net).size!==net.ids.length)return null;
    const current=new Set(O.integration(g,net,organ).integrated);
    const pool=recruited.filter(([i,a])=>current.has(i)&&a>0);
    if(pool.length<2)return null;
    const d=Math.abs(axis[0])>=Math.abs(axis[1])?0:1;
    const mean=pool.reduce((v,[i])=>v+p[i][d],0)/pool.length;

    const pair=[];
    for(const sign of [-1,1]){
      let best=null;
      for(const [i,activity] of pool){
        if((p[i][d]-mean)*sign<1||i===220||net.pressure[i]>.85)continue;
        if(pair.length&&M.dist(p[i],p[pair[0].i])<2*M.CONTACT)continue;
        const q=p[i].slice();q[d]+=sign/64;
        if(Math.abs(q[d])>29)continue;
        const near=net.index.query(q,M.CONTACT).filter(j=>j!==i);
        if(!near.length||near.length!==net.adj[i].length||near.some((j,k)=>j!==net.adj[i][k]))continue;
        const gap=v=>Math.min(...near.map(j=>M.dist(v,p[j])));
        const compression=v=>near.reduce((a,j)=>a+Math.max(0,M.radius(g[i])+M.radius(g[j])-M.dist(v,p[j]))**2,0);
        if(gap(q)<gap(p[i])||compression(q)>compression(p[i]))continue;
        const traction=v=>O.environmentContact(organ,v,1,organ.stiff[i],1,undefined,true).traction;
        const gain=traction(q)-traction(p[i]);
        if(gain>0&&(!best||gain*activity>best.weight))best={i,q,before:p[i],gain,weight:gain*activity};
      }
      if(!best)return null;
      pair.push(best);
    }
    const pos=p.slice();for(const {i,q} of pair)pos[i]=q;
    const mech=M.pack(g,pos,e,view.movement);
    return {body:{...body,mech},pair,dimension:d};
  }
  function create({enabled=true,gripScale=1}={}){
    let prev=null,last=-10,n=0,pool=[],axis=[];
    const trial=root.AriCrawl.create({gripScale,anatomical:true,observeMotor:(m,a)=>{pool=m;axis=a;}});
    function step(s){
      const result=trial.step(s),a=result.sample;
      let next=result.next,edit=null;
      n++;
      const valid=enabled&&eligible(s)&&eligible(next)&&a.moving&&a.progress>.01&&a.work>0&&
        next.live.body.births===s.live.body.births&&next.live.body.losses===s.live.body.losses;
      if(valid){
        const aligned=prev&&Math.hypot(axis[0],axis[1])>.5&&axis.reduce((x,v,i)=>x+v*prev.axis[i],0)>.85;
        if(aligned&&n-last>=6){
          const twice=pool.filter(([i])=>prev.ids.has(i));
          const proposal=propose(next.live.body,twice,axis);
          if(proposal){
            const {body,pair,dimension}=proposal;
            // Rearrange positions only. No change to resources, world
            // coordinates, neural memory or the just completed stride.
            next={...next,live:{...next.live,body}};
            edit={pair,dimension,step:n};last=n;
          }
        }
        prev={axis,ids:new Set(pool.map(([i])=>i))};
      }else prev=null;
      return {next,sample:a,edit};
    }
    return {step};
  }
  function summary(seed,s,history){
    const f=B.inspect(s.live.body),l=s.live;
    return {links:f.motorLinks,contractile:f.contractileLinks,support:f.supportReach,transport:f.transportReach,distance:round(l.nav.distance-seed.live.nav.distance),progress:round(l.nav.progress-seed.live.nav.progress),
      harvest:round(history.harvest),cost:round(history.cost),stock:round(s.energy+l.reserve),reserve:l.reserve,
      cells:f.n,muscle:f.integratedMuscle,coverage:f.cns.coverage,gaps:history.gaps,losses:l.body.losses-seed.live.body.losses,
      births:l.body.births-seed.live.body.births,contacts:f.contacts,energy:s.energy,nutrients:f.nutrients,waste:f.waste};
  }
  function record(h,s){
    const f=B.inspect(s.live.body);
    h.harvest+=s.live.lastHarvest;h.cost+=s.live.lastCost;
    if(s.live.lastChoice!==4&&!f.cns.coverage)h.gaps++;
  }
  function review(a,b){
    const down=['distance','progress','harvest','stock','reserve','cells','muscle','coverage','births','energy','nutrients','links','contractile','support','transport'];
    const up=['cost','gaps','losses','waste'];
    return [...down.filter(k=>!(b[k]>=a[k])),...up.filter(k=>!(b[k]<=a[k]))];
  }
  // One unit is 0.0001. Require more than two units over both controls.
  // The fallback is the entire matched copy, never a partial metric splice.
  function choose(base,fixed,trial,differences){
    if(differences>0&&!review(base,trial).length&&!review(fixed,trial).length&&
       round(trial.progress-Math.max(base.progress,fixed.progress))>.0002)return 2;
    if(!review(base,fixed).length&&round(fixed.progress-base.progress)>.0002)return 1;
    return 0;
  }
  root.AriAnatomy=Object.freeze({create,propose,eligible,record,summary,review,choose});
})(globalThis);

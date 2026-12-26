// R49. Section 0 is the tail. Lengths and translation use habitat units.
// A transient mechanical projection, never a replacement for stored cell data.
(function(root){
  "use strict";
  const O=root.AriOrganogenesis, N=10, L=.16, round=x=>Math.round(x*1e4)/1e4;
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const widths=[3.7,4.6,5.5];
  function stroke(drive,grip,width,reverse=false,lengths=null,wave=null){
    const frames=[];
    let offset=0,prev=null;
    for(let k=0;k<=48;k++){
      const phase=(reverse?1-k/48:k/48)*(N+2*width)-width;
      const strain=drive.map((power,i)=>{
        if(wave)return power*wave[k][i];
        const u=Math.abs(N-i-.5-phase)/width;
        return u>=1?0:power*(1+Math.cos(Math.PI*u))/2;
      });
      const x=[0];
      for(let i=0;i<N;i++)x.push(x.at(-1)+(lengths?.[i]??L)*(1-strain[i]));
      const mean=sum(x)/x.length;
      const local=x.map(v=>v-mean);
      const friction=local.map((_,i)=>1+21*((strain[i-1]||0)*(grip[i-1]||0)+(strain[i]||0)*(grip[i]||0)));
      // Solve sum(drag_i * velocity_i) = 0 at every substep.
      // Midpoint friction makes the reverse stroke exactly reciprocal.
      if(prev){
        const drag=friction.map((f,i)=>(f+prev.friction[i])/2);
        offset-=sum(local.map((v,i)=>(v-prev.local[i])*drag[i]))/sum(drag);
      }
      frames.push({local,friction,strain,offset});
      prev=frames.at(-1);
    }
    return frames;
  }
  function create({gripScale=1,observeMotor,anatomical=false,profile=null,motorBand=null}={}){
    const counts=[0,0,0],score=[0,0,0];
    let last=null;
    function crawl(g,p,net,o,prepared,motion,action,isolation){
      const axis=prepared.axis,work=prepared.work;
      const paths=prepared.paths||O.integration(g,net,o,isolation);
      const muscles=paths.integrated.filter(i=>prepared.active[i]>0);
      const moving=action!==4&&!prepared.spontaneous&&work>0&&isolation!==7&&Math.hypot(...axis)>.001&&muscles.length>0;
      const target=action===4?null:O.patchPositions[action];
      const drive=Array(N).fill(0),grip=drive.slice();
      let band=counts.findIndex(n=>!n);
      if(band<0){
        const values=score.map((q,i)=>q+.08*Math.sqrt(Math.log(sum(counts)+1)/counts[i]));
        band=values.indexOf(Math.max(...values));
      }
      // Shared Ari uses its persisted motor learner rather than a new
      // short-lived exploration schedule on each server invocation.
      if(Number.isInteger(motorBand)&&motorBand>=0&&motorBand<3)band=motorBand;
      let lengths=null;
      if(moving){
        // Partition the currently recruited motor pool by axial position.
        const project=i=>axis.reduce((v,a,j)=>v+a*(p[i][j]||0),0);
        muscles.sort((a,b)=>project(a)-project(b)||a-b);
        const bins=drive.slice(),centers=anatomical?drive.slice():null;
        muscles.forEach((i,j)=>{
          const b=Math.floor(j*N/muscles.length);
          bins[b]++;
          if(centers)centers[b]+=project(i);
          drive[b]+=prepared.active[i];
          const c=O.environmentContact(o,p[i],1,o.stiff[i],1,undefined,true);
          grip[b]+=c.traction*gripScale;
        });
        // R50 uses actual axial muscle spacing for a quarter of each
        // section's rest length. The remaining scaffold stays uniform.
        // Preserve total length to avoid awarding free reach.
        if(centers&&bins.every(v=>v>0)){
          const c=centers.map((v,i)=>v/bins[i]);
          const edges=c.slice(1).map((v,i)=>(v+c[i])/2);
          edges.unshift(project(muscles[0]));edges.push(project(muscles.at(-1)));
          const span=edges[N]-edges[0];
          if(span>.01)lengths=c.map((_,i)=>L*(.75+.25*N*(edges[i+1]-edges[i])/span));
        }
        for(let i=0;i<N;i++){
          drive[i]=Math.min(.42,drive[i]*5.2/Math.max(1,bins[i]))*Math.min(1,work/.002);
          grip[i]/=Math.max(1,bins[i]);
        }
      }
      const budget=Math.min(.33,work*65);
      const wave=moving&&profile?profile({drive:drive.slice(),grip:grip.slice(),width:widths[band],work,lengths}):null;
      function solve(spacing){
        let f=stroke(drive,grip,widths[band],false,spacing,wave);
        for(let j=0;j<4&&Math.abs(f.at(-1).offset)>budget;j++){
          const ratio=budget/Math.abs(f.at(-1).offset);
          f=stroke(drive.map(v=>v*ratio**(j+1)),grip,widths[band],false,spacing,wave);
        }
        return f;
      }
      let frames=solve(lengths);
      // Compare the small section solver only, with identical muscle work.
      if(lengths){
        const uniform=solve(null);
        const distance=f=>Math.min(budget,f.at(-1).offset);
        const charge=f=>round(work+.003*Math.abs(distance(f)));
        if(distance(frames)<=distance(uniform)||charge(frames)>charge(uniform)){
          frames=uniform;lengths=null;
        }
      }
      const free=frames.at(-1).offset;
      const attempt=Math.sign(free)*Math.min(Math.abs(free),.33,work*65);
      const movement=O.move(o,...axis.map(a=>a*attempt));
      const [x,y,,d,z]=movement,from=[o.h[0],o.h[1],o.h[10]||0],to=[x,y,z];
      const range=a=>Math.hypot(...a.map((v,i)=>v-target[i]));
      const progress=target?round(range(from)-range(to)):0;
      const motorCost=round(work+.003*d);
      if(moving){
        const reward=Math.max(-1,Math.min(1,progress*.05/Math.max(.0001,motorCost)));
        score[band]+=(reward-score[band])/++counts[band];
      }
      if(observeMotor)observeMotor(moving?muscles.map(i=>[i,prepared.active[i]]):[],axis.slice());
      last={frames,...(lengths?{lengths}:{}),band,counts:counts.slice(),score:score.slice(),from,to,target,progress,d,moving,muscles:muscles.length,work,action};
      return {movement,attempted:round(Math.abs(attempt)),progress,thrust:round(Math.abs(attempt)),motorCost};
    }
    function step(s){
      last=null;
      const R=root.AriLifeRuntime;
      const next=R.step(s,{improvements:{...R.economicsPolicy(s),protectMotor:true,crawlTrial:crawl}});
      if(!last)throw Error("No motor sample");
      return {next,sample:last};
    }
    return {step,crawl};
  }
  root.AriCrawl=Object.freeze({create,stroke});
})(globalThis);

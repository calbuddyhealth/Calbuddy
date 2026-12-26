// R51 transfers timing and regional actuation into Ari's own ten-section solver.
// Sources and licenses in docs/ARI_RELEASE51.md and docs/ARI_R51_LICENSES.txt.
(function(root){
  'use strict';
  const {pulse,grid}=root.AriResearchSeeds;
  const sum=a=>a.reduce((a,b)=>a+b,0);
  // Fraction of horizontal actuators among occupied voxels in each column.
  const density=Array.from({length:5},(_,j)=>{
    const column=grid.filter((v,i)=>i%5===j&&v);
    return column.filter(v=>v===3).length/column.length;
  });
  function sns(t){
    if(t<=0||t>=1)return 0;
    const f=t*(pulse.length-1),i=Math.floor(f);
    return pulse[i]+(pulse[i+1]-pulse[i])*(f-i);
  }
  function wave({drive,width},[neural,body,rate]){
    const base=Array(10).fill(0),proposed=base.slice();
    const frames=Array.from({length:49},(_,k)=>drive.map((power,i)=>{
      const pos=9.5-i,phase=k/48*(10+2*width)-width;
      const v=(phase-pos)/width;
      const normal=Math.abs(v)>=1?0:(1+Math.cos(Math.PI*v))/2;
      base[i]+=normal;
      // Redistribute timing by actuator density, keeping both endpoints at rest.
      const gain=1+body*(density[Math.floor(i/2)]-.625);
      const u=v*rate/gain;
      const cosine=Math.abs(u)>=1?0:(1+Math.cos(Math.PI*u))/2;
      const value=k===0||k===48?0:(1-neural)*cosine+neural*sns(.5+.68*u);
      proposed[i]+=value;
      return value;
    }));
    // No section may receive more cumulative shortening or higher peak
    // activation than the source motor budget. No redistribution to idle cells.
    const scale=base.map((v,i)=>Math.min(1,v/Math.max(1e-12,proposed[i])));
    for(const f of frames)for(let i=0;i<10;i++)f[i]*=scale[i];
    return frames;
  }
  const seeds={sns:[1,0,1],speed:[0,1,1],hybrid:[1,1,1]};
  function create(name,gripScale=1){
    if(name==='49')return root.AriCrawl.create({gripScale});
    if(name==='50')return root.AriAnatomy.create({gripScale});
    if(name==='spacing')return root.AriCrawl.create({anatomical:true,gripScale});
    if(name==='guarded'){
      let available=false,cooldown=0,applied=false;
      const trial=root.AriCrawl.create({anatomical:true,gripScale,profile:x=>{
        if(!available)return null;
        applied=true;
        const learned=wave(x,root.AriElite.genes);
        const normal=wave(x,[0,0,1]);
        return normal.map((row,k)=>row.map((v,i)=>.75*v+.25*learned[k][i]));
      }});
      return {step(s){
        applied=false;
        available=cooldown===0&&root.AriAnatomy.eligible(s)&&s.live.nav.lastProgress>0;
        const result=trial.step(s);
        cooldown=applied?3:Math.max(0,cooldown-1);
        result.sample.applied=applied;
        return result;
      }};
    }
    const genes=Object.hasOwn(seeds,name)?seeds[name]:name==='elite'?root.AriElite?.genes:null;
    if(!genes)throw Error('Unknown reference');
    return root.AriCrawl.create({anatomical:true,gripScale,profile:x=>wave(x,genes)});
  }
  root.AriResearch=Object.freeze({density,wave,create,seeds});
})(globalThis);

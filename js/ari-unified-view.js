(function(root){
  'use strict';
  // Soft union of projected cell volumes. Both layers share the same XYZ
  // points, cell IDs, radius, projection, excitation and orbit transform.
  function draw(canvas,body,camera,xray,pose=null){
    const ctx=canvas.getContext('2d'),B=root.AriMorphogenesis,M=root.AriMechanogenesis;
    const {g,p,net,organ}=pose||B.geometry(body);
    const w=canvas.width,h=canvas.height,N=w*h;
    const center=[0,1,2].map(k=>{
      const values=net.ids.map(i=>p[i][k]);return (Math.min(...values)+Math.max(...values))/2;
    });
    const radius=Math.max(...net.ids.map(i=>Math.hypot(...p[i].map((v,k)=>v-center[k]))))+1;
    const scale=Math.min(w*.46,h*.75)/radius*(pose?.fit??1);
    const points=net.ids.map(i=>{
      const q=root.AriLife3D.orbitPoint(p[i].map((x,k)=>(x-center[k])*scale),camera,w,h);
      return {...q,x:q.x+(pose?.x||0),y:q.y+(pose?.y||0),i,k:B.kind(g[i]),r:q.scale*M.radius(g[i])*scale};
    }).sort((a,b)=>b.z-a.z);
    ctx.clearRect(0,0,w,h);
    if(xray){
      const colors=['','#fff','#45d7a8','#b987ff','#ffce76','#86d8fa','#448edf','#ff7092'];
      for(const q of points){
        ctx.fillStyle=colors[q.k];ctx.strokeStyle='#082349';ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
      return;
    }
    const depth=new Float32Array(N).fill(-1e5),tint=new Float32Array(N);
    const skin=body.skinRelease===55?root.AriOrganogenesis.skin.read(g,body.skin):null;
    const film=skin?new Uint8Array(N):null;
    const r0=scale*camera.zoom;
    for(const q of points){
      const seal=skin&&net.exposure[q.i]>.17?Math.sqrt(skin.thickness[q.i]/7)*skin.integrity[q.i]/15:0;
      const r=q.r*(1.48+.34*seal),r2=r*r,z=-q.z*Math.min(w,h)*1.85;
      const hot=q.k===7?organ.exc[q.i]||0:0;
      for(let y=Math.max(0,Math.floor(q.y-r));y<=Math.min(h-1,q.y+r);y++)
        for(let x=Math.max(0,Math.floor(q.x-r));x<=Math.min(w-1,q.x+r);x++){
          const d=r2-(x-q.x)**2-(y-q.y)**2;if(d<=0)continue;
          const j=y*w+x,v=z+Math.sqrt(d),a=depth[j],b=Math.max(0,1-Math.abs(a-v)/r0);
          depth[j]=Math.max(a,v)+b*b*r0*.25;
          if(v>a){
            tint[j]=hot;
            if(film)film[j]=Math.round(255*seal);
          }
        }
    }
    // Smooth normals on coated neighbors only, without filling holes or
    // blending unrelated surfaces across a depth discontinuity.
    if(film){
      const temp=new Float32Array(N),span=Math.max(1,Math.round(r0*.28));
      for(const step of [1,w]){
        const src=step===1?depth:temp,dest=step===1?temp:depth;
        for(let i=0;i<N;i++){
          const z=src[i];dest[i]=z;
          if(!film[i])continue;
          let sum=z,count=1;
          for(const dir of [-step,step])for(let j=1;j<=span;j++){
            const at=i+j*dir;
            if(!film[at]||Math.abs(src[at]-z)>r0)break;
            sum+=src[at];count++;
          }
          dest[i]=sum/count;
        }
      }
    }
    const image=ctx.createImageData(w,h),pixels=image.data;
    for(let i=w;i<N-w;i++){
      const z=depth[i];if(z<-1e4)continue;
      const dx=(depth[i-1]-depth[i+1])*.5,dy=(depth[i-w]-depth[i+w])*.5;
      const light=Math.max(0,(.85-.32*dx-.42*dy)/Math.hypot(1,dx,dy));
      const coat=film?film[i]/255:0,spec=light**(10-5*coat),hot=tint[i];
      pixels[i*4]=23+45*light+98*spec+176*hot+28*coat;
      pixels[i*4+1]=65+133*light+47*spec+42*coat;
      pixels[i*4+2]=148+98*light;pixels[i*4+3]=255;
    }
    ctx.putImageData(image,0,0);
  }
  // Interpolate observed cell positions only. Keep pose caches outside the
  // state, and stop rendering when the verified endpoint has been reached.
  function liveSurface(canvas,{lab,surface,resetButton}){
    const camera=root.AriLife3D.initialCamera();
    let old=null,current=null,start=0,previous=-100,finished=false,dirty=true;
    const detach=root.AriLife3D.attachOrbit(surface||canvas,camera,()=>{dirty=true;},resetButton);
    function render(state,now,reduced){
      const b=state.live.body,w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const d=Math.min(1.65,720/Math.max(w,h),root.devicePixelRatio||1);
      const width=Math.round(w*d),height=Math.round(h*d);
      if(canvas.width!==width||canvas.height!==height){
        canvas.width=width;canvas.height=height;dirty=true;
      }
      if(!current||current.tick!==state.tick||current.seed!==state.seed){
        old=current?.seed===state.seed?current:null;
        const g=root.AriMorphogenesis.decode(b),M=root.AriMechanogenesis;
        current={tick:state.tick,seed:state.seed,g,net:{ids:M.ids(g)},p:M.read(g,b.mech).p,organ:root.AriOrganogenesis.read(g,b.org)};
        start=now;finished=false;dirty=true;
      }
      if(!dirty&&(finished||now-previous<80))return;
      const t=old&&!reduced?Math.min(1,(now-start)/(lab?2600:9500)):1;
      const f=t*t*(3-2*t),blend=(a,b)=>a+(b-a)*f;
      const p=f===1?current.p:current.p.map((v,i)=>old.p[i]?v.map((x,k)=>blend(old.p[i][k],x)):v);
      const pos=k=>blend(old?.organ.h[k]??current.organ.h[k],current.organ.h[k]);
      const follow=Math.max(0,Math.min(1,2-camera.zoom));
      const x=lab?0:width*.14*follow*Math.tanh(pos(0)/3);
      const y=lab?0:height*(-.05+.13*follow*Math.tanh(pos(1)/3));
      draw(canvas,b,camera,false,{...current,p,x,y,fit:lab ? .92 : .71});
      previous=now;dirty=false;finished=t===1;
      if(finished)old=null;
    }
    return {render,dispose:detach};
  }
  function mount(read){
    const el=id=>document.getElementById(id),panel=el('cellTrial'),canvas=el('cellPose');
    let worker=null,body=null,xray=false,detach=null,frame=0;
    const camera=root.AriLife3D.initialCamera();
    function paint(){
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(body)draw(canvas,body,camera,xray);});
    }
    function stop(){
      worker?.terminate();worker=null;
      el('cellStart').disabled=false;el('cellStop').disabled=true;
    }
    function reset(){
      stop();detach?.();detach=null;body=null;canvas.hidden=true;
      canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
      el('cellRows').replaceChildren();el('cellReadout').textContent='Run on two private copies of the current body.';
      el('cellLayer').disabled=true;
    }
    el('cellStart').onclick=()=>{
      reset();const s=read();if(!s){el('cellReadout').textContent='Waiting for shared state.';return;}
      if(s.live.remaining||s.live.body.remaining){el('cellReadout').textContent='Finish the current intervention first.';return;}
      el('cellStart').disabled=true;el('cellStop').disabled=false;
      el('cellReadout').textContent='Building a connected body…';
      const fail=()=>{stop();el('cellReadout').textContent='Trial unavailable. Shared Ari is unchanged.';};
      try{
        worker=new Worker('js/ari-unified-worker.js?v=53.0',{type:'module'});
        worker.onerror=fail;
        worker.onmessage=({data})=>{
          if(data.error){fail();el('cellReadout').textContent=data.error;return;}
          const {rows,t,work}=data;body=data.body;canvas.hidden=false;
          if(!detach)detach=root.AriLife3D.attachOrbit(canvas,camera,paint,el('cellReset'));
          el('cellLayer').disabled=false;paint();
          el('cellReadout').textContent='Cycle '+t+' / 12 · Muscle work '+work.toFixed(4)+(t===12?' · Complete. Shared Ari unchanged.':'');
          const table=el('cellRows');table.replaceChildren();
          for(const [label,key] of [['Cells','cells'],['Connected muscles','muscle'],['Food progress','progress'],['Harvest','harvest'],['Energy + reserve','stock'],['Fatigue','fatigue'],['Cell losses','losses']]){
            const tr=document.createElement('tr');
            for(const value of [label,rows[0][key],rows[1][key]]){
              const td=document.createElement('td');td.textContent=value;tr.append(td);
            }
            table.append(tr);
          }
          if(t===12)stop();else worker.postMessage({});
        };
        worker.postMessage({state:s});
      }catch{fail();}
    };
    el('cellStop').onclick=()=>{stop();el('cellReadout').textContent='Stopped. Shared Ari unchanged.';};
    el('cellLayer').onclick=()=>{xray=!xray;el('cellLayer').textContent=xray?'Surface':'3D cells';paint();};
    panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&worker)el('cellStop').click();});
    return {reset};
  }
  root.AriUnifiedView=Object.freeze({draw,mount,liveSurface});
})(globalThis);

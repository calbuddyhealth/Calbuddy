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
    if(pose?.muscles){
      for(const q of points){
        const activation=q.k===7?organ.exc[q.i]||0:0;
        ctx.fillStyle=q.k===7?'rgb(255,'+Math.round(62+175*activation)+',112)':'rgba(95,174,214,.09)';
        ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,Math.PI*2);ctx.fill();
      }
      return;
    }
    // Compact, overlapping density kernels form one contour. Depth-weighted
    // tissue attributes follow the front of the body as the camera rotates.
    const stride=scale*camera.zoom<5?1:Math.max(3,Math.min(5,Math.round(scale*camera.zoom/3.8)));
    const W=Math.ceil(w/stride)+4,H=Math.ceil(h/stride)+4,size=W*H;
    const unit=Math.max(1,scale*camera.zoom/stride);
    const field=new Float32Array(size),front=new Float32Array(size);
    const coat=new Float32Array(size),heat=new Float32Array(size),hue=new Float32Array(size);
    const skin=pose?.skin||readSkin(g,body,net.ids);
    const leftEdge=new Int32Array(H).fill(W),rightEdge=new Int32Array(H);
    for(const q of points){
      const i=q.i,seal=skin[i],hot=q.k===7?organ.exc[i]||0:0;
      const x=q.x/stride+2,y=q.y/stride+2;
      const radius=(q.r*2.7+q.scale*scale*(.27+.22*seal))/stride;
      const inv=1/(radius*radius),z=-q.z*Math.min(w,h)*1.85/stride;
      const weight=Math.exp(Math.max(-30,Math.min(30,1.25*z/unit)));
      const chroma=q.k===4?1:q.k===7?.55:q.k===5?.3:0;
      const left=Math.max(0,Math.ceil(x-radius)),right=Math.min(W-1,x+radius);
      for(let v=Math.max(0,Math.ceil(y-radius));v<=Math.min(H-1,y+radius);v++){
        leftEdge[v]=Math.min(leftEdge[v],left);
        rightEdge[v]=Math.max(rightEdge[v],Math.floor(right));
        const row=v*W,k=1-(v-y)*(v-y)*inv;
        for(let u=left;u<=right;u++){
          const a=k-(u-x)*(u-x)*inv;
          if(a<=0)continue;
          const j=row+u,b=a*a*a,c=b*weight;
          field[j]+=b;front[j]+=c;coat[j]+=c*seal;heat[j]+=c*hot;hue[j]+=c*chroma;
        }
      }
    }
    const image=ctx.createImageData(w,h),pixels=image.data;
    // The log of the depth sum gives a smooth relief. A steep gradient at
    // the contour rounds the edge without blurring the background into it.
    const relief=new Float32Array(size);
    for(let j=0;j<size;j++)if(front[j]>0)relief[j]=Math.log(front[j])*unit*.8;
    const nx=new Float32Array(size),ny=new Float32Array(size);
    for(let j=W+1;j<size-W-1;j++){
      if(!field[j])continue;
      nx[j]=(relief[j+1]-relief[j-1])*.5;
      ny[j]=(relief[j+W]-relief[j-W])*.5;
    }
    const threshold=.57;
    for(let y=0;y<h;y++){
      const v=y/stride+2,fy=v-Math.floor(v),row=W*Math.floor(v);
      const line=Math.floor(v);
      const begin=Math.max(0,(Math.min(leftEdge[line],leftEdge[line+1])-3)*stride);
      const end=Math.min(w,(Math.max(rightEdge[line],rightEdge[line+1])-1)*stride);
      for(let x=begin;x<end;x++){
        const u=x/stride+2,j=row+Math.floor(u),fx=u-Math.floor(u);
        const a=(1-fx)*(1-fy),b=fx*(1-fy),c=(1-fx)*fy,d=fx*fy;
        const density=a*field[j]+b*field[j+1]+c*field[j+W]+d*field[j+W+1];
        if(density<threshold-.12)continue;
        const sample=t=>a*t[j]+b*t[j+1]+c*t[j+W]+d*t[j+W+1];
        const inv=1/sample(front),seal=sample(coat)*inv,hot=sample(heat)*inv,pigment=sample(hue)*inv;
        const dx=sample(nx),dy=sample(ny);
        const nz=1/Math.sqrt(1+dx*dx+dy*dy);
        const light=Math.max(0,(.78+.32*dx+.54*dy)*nz),rim=(1-nz)**2;
        const gloss=Math.max(0,(.926+.18*dx+.33*dy)*nz),square=gloss*gloss;
        const fourth=square*square,eighth=fourth*fourth,shine=eighth*eighth*square;
        const m=(y*w+x)*4;
        pixels[m]=22+42*light+34*seal+96*pigment+110*hot+112*shine+60*rim;
        pixels[m+1]=68+91*light+62*seal-36*pigment+68*shine+60*rim;
        pixels[m+2]=136+78*light+18*seal+38*shine+44*rim;
        pixels[m+3]=255*(.5+(density-threshold)*Math.min(10,unit*stride*.45));
      }
    }
    ctx.putImageData(image,0,0);
  }
  function readSkin(g,body,ids){
    const result=new Float32Array(g.length);
    if(!body.skin)return result;
    const s=root.AriOrganogenesis.skin.read(g,body.skin);
    for(const i of ids)result[i]=Math.sqrt(s.thickness[i]/7)*s.integrity[i]/15;
    return result;
  }
  // Interpolate observed cell positions only. Keep pose caches outside the
  // state, and stop rendering when the verified endpoint has been reached.
  function liveSurface(canvas,{lab,surface,resetButton,muscles=false}){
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
        current.skin=readSkin(g,b,current.net.ids);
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
      const skin=f===1?current.skin:current.skin.map((v,i)=>blend(old.skin[i]??v,v));
      draw(canvas,b,camera,false,{...current,muscles,skin,p,x,y,fit:lab ? .92 : .71});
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

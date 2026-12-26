(function(root){
  'use strict';
  // Soft union of projected cell volumes. Both layers share the same XYZ
  // points, cell IDs, radius, projection, excitation and orbit transform.
  // Cell anchors come from the saved body. The membranes, digits and facial
  // features are attached surface geometry, not extra simulated cells.
  function anatomy(ctx,anchors,p,organ,skin,project,scale,camera,points){
    if(anchors?.length!==21||anchors.some(i=>!p[i]))return null;
    const cell=n=>p[anchors[n]],head=cell(0),jaw=cell(1);
    const [hx,hy,hz]=head;
    const at=(x,y,z)=>project([hx+x,hy+y,hz+z]);
    const unit=at(0,0,0).scale*scale;
    const inject=(v,n,r)=>{
      const q=project(v);
      points.push({...q,i:anchors[n],k:6,r:q.scale*scale*r});
    };
    // Paired cheeks, crown and snout share the same implicit surface as
    // the skull. Their span follows the two sides of the branchial arch.
    const span=Math.max(1.55,Math.min(2.2,(cell(8)[1]-cell(5)[1])*.21));
    for(const y of [-span,0,span]){
      for(const x of [.7,1.95])inject([hx+x,hy+y,hz-.12],0,1.16);
    }
    for(let j=14;j<=20;j++)inject(cell(j),j,1.02-(j-14)*.08);
    const path=(v,color,width,fill=false)=>{
      ctx.beginPath();ctx.moveTo(v[0].x,v[0].y);
      if(fill){
        for(let j=1;j<v.length;j++){
          const a=v[j],b=v[(j+1)%v.length];
          ctx.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
        }
      }else for(let j=1;j<v.length;j++)ctx.lineTo(v[j].x,v[j].y);
      if(fill){ctx.closePath();ctx.fillStyle=color;ctx.fill();}
      else{ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();}
    };
    const dot=(q,r,color)=>{
      ctx.beginPath();ctx.arc(q.x,q.y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    };
    return ()=>{
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      ctx.globalCompositeOperation='destination-over';
      // Fin rays follow seven separate tail cells in three dimensions.
      const edge=[],base=[];
      for(let j=14;j<=20;j++){
        const [x,y,z]=cell(j),h=Math.sin((j-13)*Math.PI/8);
        edge.push(project([x,y-2.7*h,z+2.6*h]));
        base.push(project([x,y+2.35*h,z-.55*h]));
      }
      const tip=cell(20);
      for(let j=1;j<edge.length-1;j++)path([edge[j],base[j]].map(a=>({x:a.x*.87+project(cell(14+j)).x*.13,y:a.y*.87+project(cell(14+j)).y*.13})),'rgba(196,251,255,.3)',unit*.075);
      path([...edge,project([tip[0]-3.9,tip[1],tip[2]]),...base.reverse()],'rgba(120,224,255,.47)',0,true);
      for(let k=0;k<2;k++){
        const s=k?1:-1;
        for(let leg=0;leg<2;leg++){
          const [x,y,z]=cell(10+k*2+leg),count=leg?4:5;
          for(let d=0;d<count;d++){
            const f=d/(count-1)-.5;
            const end=project([x+f*3.85-(leg?.92:.58),y+s*((leg?2.82:2.38)-f*f*2.2),z-.28]);
            path([project([x,y,z]),end],'#91d9f7',unit*.28);
            dot(end,unit*.13,'#d6faff');
          }
        }
        // Three separately anchored, tapered and feathered gills per side.
        for(let j=0;j<3;j++){
          ctx.globalCompositeOperation=Math.cos(camera.pitch)*Math.cos(camera.yaw)>.08?'source-over':'destination-over';
          const n=4+k*3+j,[x,y,z]=cell(n),seal=skin[anchors[n]];
          const x0=hx-.72+j*.99,y0=hy+s*(2.45+.24*j);
          const dx=-3.05+j*2.65+.35*(x-hx),dy=s*(3.32+(j===1?1.31:0)+.24*Math.abs(y-hy));
          const gill=(t,side=0)=>{
            const arc=Math.sin(t*Math.PI);
            return project([x0+dx*t+side-.32*arc,y0+dy*t-side*dx/dy,z*t+hz*(1-t)+.48*t+.45*arc]);
          };
          const stem=Array.from({length:11},(_,j)=>gill(j/10));
          path(stem,'#b53773',unit*.36);
          path(stem,'#ff97b7',unit*.22);
          for(let m=2;m<=11;m++){
            const t=m/12,root=gill(t),tip=gill(t+.094);
            path([root,tip],'#ffb3cf',unit*(.32-.21*t));
            for(const dir of [-1,1]){
              const v=dir*(.63+.33*seal)*Math.sin(Math.PI*t)**.6;
              path([root,gill(t+.05,v*.7),gill(t+.122,v)],m%2?'#ff709c':'#ff97aa',unit*(.19-.065*t));
            }
          }
          ctx.globalCompositeOperation='destination-over';
        }
      }
      ctx.globalCompositeOperation='source-over';
      ctx.restore();
    };
  }
  // Cast a perspective ray in the body's local frame. Nearest intersections
  // determine which side of the skull, lid, cornea and lower jaw is visible.
  function headSurface(image,body,p,project,scale,camera,pose){
    const ids=body.anchors,h=p[ids[0]],jaw=p[ids[1]];
    if(!h||!jaw)return;
    const face=pose?.face||body.face||[4,0,0,0,0,0,0];
    const open=face[5],c=project([h[0]+1.32,h[1],h[2]-.14]);
    const {width:w,height:height,data}=image;
    const cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
    const unit=c.scale*scale,D=Math.min(w,height)*2.8,limit=unit*5;
    const sat=x=>Math.min(1,Math.max(0,x));
    const eyes=[-1,1].map((side,k)=>{
      const i=ids[2+k],v=p[i]||h;
      return [1.29+.11*(v[0]-h[0]),side*2.31+.09*(v[1]-h[1]),1.08+.07*(v[2]-h[2]),side];
    });
    const lipHeight=.88+.06*(jaw[2]-h[2]);
    const left=Math.max(0,Math.floor(c.x-limit)),right=Math.min(w,c.x+limit);
    for(let y=Math.max(0,Math.floor(c.y-limit));y<Math.min(height,c.y+limit);y++){
      const v=(y+.5-c.y)/unit,dy=(height*.5+(pose?.y||0)-y-.5)/D;
      const Y=cp*v,Z=-sp*v,ty=cp*dy+sp,tz=cp-sp*dy;
      for(let x=left;x<right;x++){
        const u=(x+.5-c.x)/unit,dx=(w*.5+(pose?.x||0)-x-.5)/D;
        const X=cy*u-sy*Z,z0=sy*u+cy*Z,tx=cy*dx-sy*tz,zz=sy*dx+cy*tz;
        const ax=2.88,ay=3.65,az=1.69;
        const a=tx*tx/(ax*ax)+ty*ty/(ay*ay)+zz*zz/(az*az);
        const b=X*tx/(ax*ax)+Y*ty/(ay*ay)+z0*zz/(az*az);
        const d=b*b-a*(X*X/(ax*ax)+Y*Y/(ay*ay)+z0*z0/(az*az)-1);
        let t=d>=0?(Math.sqrt(d)-b)/a:-1e5,eye=null;
        for(const e of eyes){
          const rx=X-e[0],ry=Y-e[1],rz=z0-e[2],aa=1+dx*dx+dy*dy;
          const bb=rx*tx+ry*ty+rz*zz,dd=bb*bb-aa*(rx*rx+ry*ry+rz*rz-.57*.57);
          if(dd>=0){const hit=(Math.sqrt(dd)-bb)/aa;if(hit>t){t=hit;eye=e;}}
        }
        if(t< -10)continue;
        const i=4*(x+y*w),px=X+t*tx,py=Y+t*ty,pz=z0+t*zz;
        let nx=eye?(px-eye[0])/.57:px/(ax*ax),ny=eye?(py-eye[1])/.57:py/(ay*ay),nz=eye?(pz-eye[2])/.57:pz/(az*az);
        const norm=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
        nx*=norm;ny*=norm;nz*=norm;
        const sx=cy*nx+sy*nz,sz=-sy*nx+cy*nz,up=cp*ny-sp*sz,front=sp*ny+cp*sz;
        const light=sat(.79*front-.35*sx-.5*up),gloss=sat(.928*front-.18*sx-.325*up);
        let r,g,blue,mix=sat((px+2.4)*.59);
        if(eye){
          const gx=.44+face[1]*.29,gy=eye[3]*.41+face[2]*.32;
          const look=(nx*gx+ny*gy+nz)/Math.sqrt(1+gx*gx+gy*gy);
          const iris=sat((look-.56)*12)*sat((.887-look)*30);
          const fibers=.84+.16*Math.sin(34*Math.atan2(ny-gy*nz,nx-gx*nz));
          const sparkle=gloss**62,reflection=gloss**8,ring=iris*(.36+.64*light)*fibers;
          r=9+120*ring+22*reflection+214*sparkle;
          g=17+138*ring+44*reflection+212*sparkle;
          blue=37+94*ring+69*reflection+190*sparkle;mix=1;
        }else{
          const fold=Math.hypot(px-1.29,Math.abs(py)-2.31,pz-1.08);
          const lid=Math.exp(-((fold-.65)**2)/.025);
          const mottle=Math.sin(px*8+py*5)*Math.sin(py*8-pz*5)*Math.sin(pz*13);
          const pigment=12*mottle+26*lid,shine=gloss**22,edge=(1-sat(front))**2;
          r=56+60*light+95*shine+41*edge+pigment;
          g=103+92*light+57*shine+42*edge-pigment;
          blue=163+74*light+32*shine+39*edge-pigment*.5;
          const arc=1-(py/1.93)**2;
          if(px>1&&arc>0){
            const seam=pz-lipHeight+.18*arc+.19*open*arc;
            const gap=.052+open*.34*arc;
            const lip=sat(1-Math.abs(Math.abs(seam)-gap)/.17)*sat(arc*6);
            const dark=sat((gap-Math.abs(seam))*unit*.72+.48)*sat(arc*9);
            r+=(164-r)*lip*.58;g+=(116-g)*lip*.55;blue+=(176-blue)*lip*.51;
            const tongue=sat(-seam/gap)*open;
            r+=(33+96*tongue-r)*dark;g+=(19+32*tongue-g)*dark;blue+=(46+36*tongue-blue)*dark;
          }
          const nostril=sat(1-Math.hypot((px-2.18)*6,(Math.abs(py)-.87)*7,(pz-1.02)*4));
          r*=1-.55*nostril;g*=1-.7*nostril;blue*=1-.62*nostril;
        }
        if(!data[i+3])mix=1;
        data[i]+=(r-data[i])*mix;data[i+1]+=(g-data[i+1])*mix;data[i+2]+=(blue-data[i+2])*mix;data[i+3]=255;
      }
    }
  }
  function draw(canvas,body,camera,xray,pose=null){
    const ctx=canvas.getContext('2d'),B=root.AriMorphogenesis,M=root.AriMechanogenesis;
    const {g,p,net,organ}=pose||B.geometry(body);
    const w=canvas.width,h=canvas.height,N=w*h;
    const center=[0,1,2].map(k=>{
      const values=net.ids.map(i=>p[i][k]);return (Math.min(...values)+Math.max(...values))/2;
    });
    const radius=Math.max(...net.ids.map(i=>Math.hypot(...p[i].map((v,k)=>v-center[k]))))+1;
    const anatomical=body.axolotl===57&&body.anchors?.length===21;
    if(anatomical)center[0]+=1.15;
    const scale=Math.min(w*(anatomical?.417:.46),h*(anatomical?.64:.75))/radius*(pose?.fit??1);
    const project=v=>{
      const q=root.AriLife3D.orbitPoint(v.map((x,k)=>(x-center[k])*scale),camera,w,h);
      return {...q,x:q.x+(pose?.x||0),y:q.y+(pose?.y||0)};
    };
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
    const details=body.axolotl===57&&anatomy(ctx,body.anchors,p,organ,skin,project,scale,camera,points);
    const leftEdge=new Int32Array(H).fill(W),rightEdge=new Int32Array(H);
    for(const q of points){
      const i=q.i,seal=skin[i],hot=q.k===7?organ.exc[i]||0:0;
      const x=q.x/stride+2,y=q.y/stride+2;
      const [px,py]=p[i];
      const arch=anatomical&&px>5.7&&Math.abs(py)>2.5;
      const toes=anatomical&&px<4&&Math.abs(py)>5.4;
      const mid=anatomical&&px<4&&px> -7&&Math.abs(py)<2;
      const taper=arch?.38:toes?.65:mid?1.23:1;
      const radius=(q.r*2.7+q.scale*scale*(.27+.22*seal))*taper/stride;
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
    if(anatomical&&details)headSurface(image,body,p,project,scale,camera,pose);
    ctx.putImageData(image,0,0);
    if(details)details();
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
        current.face=b.face;current.skin=readSkin(g,b,current.net.ids);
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
      const face=current.face?.map((v,i)=>blend(old?.face?.[i]??v,v));
      // Close between successive ingestions while retaining the recorded endpoint.
      if(face&&old?.face?.[6]&&face[6])face[5]*=1-.9*Math.sin(Math.PI*t)**4;
      draw(canvas,b,camera,false,{...current,face,muscles,skin,p,x,y,fit:lab ? .92 : .71});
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

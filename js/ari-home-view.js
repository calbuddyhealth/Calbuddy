(function(root){
  'use strict';
  // Homepage-only R77 surface. Derive joint limits from the public
  // snapshot without updating the shared gait, clock or storage.
  // Soft union of projected cell volumes. Both layers share the same XYZ
  // points, cell IDs, radius, projection, excitation and orbit transform.
  // Cell anchors come from the saved body. The membranes, digits and facial
  // features are attached surface geometry, not extra simulated cells.
  // Shared by WebGL and the canvas fallback. No independent clock.
  function rootFan(root,s,j,n,time,w,gills,seal){
    const {sin,cos,PI}=Math;
    const stroke=gills?.[n]||0,flow=w?.[6]||0,need=1-(w?.[1]??1);
    const phi=time*(3.03+.08*n)-.61*j+.23*sin(time*1.5+n);
    const flick=stroke*(1+need)*Math.max(0,cos(.89*time-2.4+.22*sin(time)))**32;
    const span=[4.52,4.36,2.21][j],rise=[1.19,3.47,5.29][j];
    const length=1+.027*(seal||0)+.023*sin(n*37);
    function fan(t,v=0){
      const lag=stroke*(1+.52*need)*sin(phi-1.56*t),arc=sin(PI*t);
      const back=2.68-.72*j+flow*1.58*t+.6*flick-.58*lag;
      return [root[0]-back*t+.36*v,
        root[1]+s*((span*length+.42*lag-.53*flick-.38*flow*t)*t+.55*arc-(.11+.42*j)*v),
        root[2]+(rise*length+.47*lag+.62*flick)*t-.47*arc+(1.02-.32*j)*v];
    }
    fan.feathers=draw=>{
      for(let m=0;m<39;m++)for(const dir of [-1,1]){
        const t=.15+.021*m+.006*sin(m*21+n),f=sin(phi+dir*m*.46+n);
        const amp=dir*(dir<0&&!j ? .71:1)*(1.61+.52*sin(41*m+dir+n)+.26*f*stroke+.16*sin(m*1.18+n))*sin(PI*t)**.65;
        const curl=.038+.093*sin(m*9+dir)+.06*f+.057*flow;
        const path=[];
        for(let i=0;i<=4;i++){
          const u=i*.25;
          path.push(fan(t+u*curl+u*u*.077,amp*u*(1+.23*sin(u*6+f+dir+m*.59))));
        }
        draw(path);
      }
    };
    return fan;
  }
  function anatomy(ctx,anchors,p,organ,skin,project,scale,camera,points,gills,water,digits,rest,rig,secondsForPose=0){
    if(anchors?.length!==21||anchors.some(i=>!p[i]))return null;
    const cell=n=>p[anchors[n]],head=cell(0),jaw=cell(1);
    const [hx,hy,hz]=head;
    const at=(x,y,z)=>project([hx+x,hy+y,hz+z]);
    const unit=at(0,0,0).scale*scale;
    const inject=(v,n,r,opacity=1,material=null,axial=false)=>{
      const q=project(v);
      points.push({...q,i:anchors[n],opacity,material,axial,k:6,r:q.scale*scale*r});
    };
    // Two links per limb. Solve the elbow/knee from the wrist target
    // and the local girdle, then blend tissue along both segments.
    if(rig)for(let leg=0;leg<4;leg++){
      const side=leg<2?-1:1,front=leg%2,z=rig.limbs[leg];
      const end=cell(10+leg),base=front?head:cell(14);
      const start=[base[0]+(front?-4.86:2.24),base[1]+side*3.07,base[2]-(front?1.04:.75)];
      const dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2];
      const span=Math.max(.01,Math.hypot(dx,dy));
      const bend=Math.min(2.55,Math.sqrt(Math.max(0,14.5-(span*span+dz*dz)/4)))*(.72+z.limit*.55);
      const offset=(front?-1:1)*side*bend/span;
      const reach=(front&&water?.visit)||0;
      const joint=[start[0]+dx/2+dy*offset,start[1]+dy/2-dx*offset+side*1.22*reach,start[2]+dz*.5-.32+.93*reach];
      for(let j=0;j<=16;j++){
        const left=j<8?start:joint,right=j<8?joint:end,t=j<8?j/8:(j-8)/8;
        inject(left.map((v,k)=>v+(right[k]-v)*t),10+leg,.43+.04*(water?.soft?.pull[leg]||0)*Math.sin(t*Math.PI)-.014*j+.045*z.support+.052*Math.exp(-((j-8)**2)/4));
      }
    }
    // Paired cheeks, crown and snout share the same implicit surface as
    // the skull. Their span follows the two sides of the branchial arch.
    const span=Math.max(1.55,Math.min(2.2,(cell(8)[1]-cell(5)[1])*.21));
    for(const y of [-span,0,span]){
      for(const x of [.7,1.95])inject([hx+x,hy+y,hz-.12],0,rig ? .87 : 1.16);
    }
    // Smooth the seven posed caudal anchors into one continuous spine.
    // The final control point extends along the last segment, not world X.
    const spine=Array.from({length:7},(_,i)=>cell(14+i));
    // Widen the spacing of surface samples along the tail without
    // moving a simulation anchor or changing the joint solver.
    if(rig)for(let j=6;j>0;j--)spine[j]=spine[j].map((v,k)=>v+.43*(v-spine[0][k]));
    const extension=spine[6].map((v,k)=>v-spine[5][k]);
    const length=Math.max(.01,Math.hypot(...extension));
    spine.push(spine[6].map((v,k)=>v+(rig?2.25:1.7)*extension[k]/length));

    const centerline=[];
    for(let i=0;i<=56;i++){
      const u=i/8,j=Math.floor(u),f=u-j;
      const at=k=>spine[Math.min(7,Math.max(0,j+k))];
      const xyz=at(0).map((v,k)=>((1-f)**3*at(-1)[k]+(4-6*f*f+3*f**3)*v+
        (1+3*f+3*f*f-3*f**3)*at(1)[k]+f**3*at(2)[k])/6);
      centerline.push(xyz);
      if(!rig&&i<=42){
        const bind=rest[anchors[14]];
        inject(xyz,14+j,1.29*(1-i/56),Math.min(1,(44-i)/25),[bind[0]-u*2,0,.28]);
      }
    }
    // Sweep overlapping skin volumes along the posed neck, ribs, hips
    // and caudal links. Material coordinates stay attached as the spine bends.
    const hip=spine[0],visit=water?.visit||0;
    const trunk=[];
    if(rig){
      const phase=stridePhase(water,secondsForPose),drive=water[6];
      const breath=.15*(gills?.[4]||0)*Math.sin(secondsForPose*2.62);
      for(let j=0;j<=24;j++){
        const u=j/24,arch=Math.sin(Math.PI*u),a=hx+(hip[0]-hx)*u;
        const y=hy+(hip[1]-hy)*u+arch*drive*Math.sin(phase-3.4*u);
        const z=hz+(hip[2]-hz)*u-.44*arch-.24*arch*visit;
        const radius=1.31+.09*(water.soft?.sway||0)*arch+(water.throat||0)*.2*Math.exp(-90*(u-.09)**2)+.5*arch+.16*u+breath*arch-.18*visit-.1*Math.exp(-155*(u-.164)**2);
        trunk.push([a,y,z]);
        inject([a,y,z],u<.5?0:14,radius,1,[8-15*u,0,.35],true);
      }
      for(let i=1;i<52;i++){
        const t=i/56;
        inject(centerline[i],14+Math.min(6,i>>3),1.37*(1-t)**.98,Math.min(1,(52-i)/16),[-7-14*t,0,.32],true);
      }
    }
    // Bridge the chest and abdomen with cross sections sampled from the
    // posed axial cells. This keeps the belly attached during lateral flexion.
    if(!rig)for(let row=-8;row<=6;row++){
      let y=0,z=0,n=0;
      for(const q of points){
        const a=p[q.i];
        if(Math.abs(a[0]-row)<.8&&Math.abs(a[1])<2.25){y+=a[1];z+=a[2];n++;}
      }
      if(!n)continue;
      const breadth=1.27+.33*Math.cos((row+1)*.27);
      for(const side of [-1,0,1])inject([row,y/n+side*breadth,z/n],row<0?14:0,rig ? .76 : .94);
    }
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
    const paint=(seconds=0)=>{
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      ctx.globalCompositeOperation='destination-over';
      // Offset each ribbon across the local tangent. The central tissue
      // fades before the thin, curved outer membrane closes at the tip.
      const dorsal=[],ventral=[],ridge=[],keel=[];
      for(let i=0;i<centerline.length;i++){
        const t=i/56,[x,y,z]=centerline[i];
        const a=centerline[Math.max(0,i-5)],b=centerline[Math.min(56,i+5)];
        const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.max(.001,Math.hypot(dx,dy));
        const offset=(w,h)=>project([x+dy*w/d,y-dx*w/d,z+h]);
        const flutter=.09*(water?.soft?.fin||0)+(water?.[6]||0)*.07*Math.sin(stridePhase(water,seconds)-t*5);
        const span=(1-t)**.62*(3.64+1.18*Math.sin(Math.PI*t))*(1+t*flutter);
        dorsal.push(offset(-span*.11,span*1.21));
        ventral.push(offset(span*.09,-span*.79));
        if(t<=.88){
          const core=1.74*(1-t/.89)**1.35;
          ridge.push(offset(-core,core*.62));keel.push(offset(core,-core*.51));
        }
      }
      if(rig){
        // Continue the dorsal edge from the mid-back across the hips.
        for(let j=23;j>=6;j--){
          const [x,y,z]=trunk[j],u=(j-6)/18;
          dorsal.unshift(project([x,y,z+2.73+1.68*Math.sin(u*1.58)]));
          ventral.unshift(project([x,y,z-.28-2.39*u*u]));
        }
      }
      const rgb=water?.tint;
      const tone=rgb?rgb.map((c,k)=>Math.round([176,118,132][k]+c*.23)).join(','):'86,136,124';
      const fin=opacity=>'rgba('+tone+','+opacity+')';
      path([...ridge,...keel.reverse()],fin(.7),0,true);
      path(dorsal,"rgba(229,255,241,.52)",unit*.065);
      path(ventral,fin(.72),unit*.055);
      for(let i=14;i<53;i+=2){
        const a=project(centerline[i-5]),b=dorsal[i+(rig?18:0)];
        path([a,b],'rgba(255,248,242,.09)',unit*.055);
        path([a,ventral[i+(rig?18:0)]],'rgba(255,252,243,.07)',unit*.044);
      }
      if(water?.screen){
        for(let n=1;n<83;n++){
          const j=1+(n*31)%54,q=project(centerline[j]),edge=(n%3?dorsal:ventral)[j+(rig?18:0)];
          const blend=.5+.44*Math.sin(n*43);
          dot({x:q.x+(edge.x-q.x)*blend,y:q.y+(edge.y-q.y)*blend},unit*(.034+.024*Math.cos(n*7)),'rgba(42,77,64,.42)');
        }
      }
      const shell=ctx.createLinearGradient(dorsal[20].x,dorsal[20].y,ventral[20].x,ventral[20].y);
      shell.addColorStop(0,fin(.19));
      shell.addColorStop(.54,fin(.62));
      shell.addColorStop(1,fin(.23));
      path([...dorsal,...ventral.reverse()],shell,0,true);
      for(let k=0;k<2;k++){
        const s=k?1:-1;
        for(let leg=0;leg<2;leg++){
          const [x,y,z]=cell(10+k*2+leg),count=leg?4:5;
          const swim=water?.[5]===2,drive=water?.[6]||0;
          const phase=stridePhase(water,seconds)+(k===leg?Math.PI:0);
          const start=k*9+(leg?5:0);
          const lengths=leg?[1.16,1.68,1.84,1.28]:[1,1.43,1.85,1.69,1.23];
          for(let d=0;d<count;d++){
            const f=d/(count-1)-.5;
            const force=digits?digits[start+d]%64/63:drive;
            const fin=swim&&water.fins?.[k*2+leg];
            const beat=fin?seconds*(1.63+.14*k+.19*leg)+start+.82*d:phase-.34*f;
            const swing=Math.max(0,Math.sin(beat));
            const fold=swim?Math.min(1,.22+.68*(fin?fin[0]:drive)+force*.17+.08*Math.sin(beat)):force*swing;
            const spread=swim?0:force*(1-swing);
            const angle=f*(1.86+.46*spread-.92*fold)+(leg?.42:-.46)-fold*1.51;
            const len=lengths[d]*1.44,curl=fold*(.91+.14*Math.cos(beat));
            const reach=(leg&&water?.visit)||0;
            const joint=u=>{
              const theta=angle-curl*u*.46;
              const dx=f*(1.24-.86*fold)-.55*fold+len*u*Math.sin(theta);
              const dy=.61-.44*fold+len*u*Math.cos(theta);
              const dz=-.13-u*(swim ? .64+.53*curl : 1.09)+.32*spread*u;
              return project([x+dx*(1-reach)+u*reach,y+s*(dy*(1-reach)+reach*f*(.46+2.26*u+.22*Math.sin(u*3.14))),
                z+dz*(1-reach)-reach*(.24+u*len*(1-.62*f*f+.055*Math.sin(beat))+.14*u*force)]);
            };
            const a=joint(0),b=joint(.56),end=joint(1);
            const palm=project([x,y,z]);
            path([palm,a,b],'#e4c6b9',unit*.24);
            path([palm,a,b],'#ffe6d8',unit*.13);
            const tip=joint(.82);
            path([b,tip],'#f3d7cc',unit*.17);
            path([tip,end],'#ffe8d9',unit*.105);
          }
        }
        // Three separately anchored, tapered and feathered gills per side.
        for(let j=0;j<3;j++){
          const near=s*Math.cos(camera.heading||0)>.43;
          ctx.globalCompositeOperation=(water?.screen?near:Math.cos(camera.pitch)*Math.cos(camera.yaw)>.08)?'source-over':'destination-over';
          const n=4+k*3+j;
          const origin=[hx-2.15+.42*j,hy+s*(span+1.05),hz+1.14*(j-1)];
          const fan=rootFan(origin,s,j,n,seconds,water,gills,skin[anchors[n]]);
          const stem=Array.from({length:15},(_,m)=>project(fan(m/14)));
          const branch=()=>{
            for(let i=0;i<14;i++)path([stem[i],stem[i+1]],i<3?'#f8dbce':i<7?'#ef9aa2':'#da657d',unit*(.84-.054*i));
          };
          const behind=ctx.globalCompositeOperation==='destination-over';
          if(behind)branch();
          ctx.beginPath();
          fan.feathers(points=>{
            const [a,b,,c,d]=points.map(p=>project(p));
            ctx.moveTo(a.x,a.y);
            ctx.bezierCurveTo(b.x,b.y,c.x,c.y,d.x,d.y);
          });
          ctx.lineWidth=unit*.14;ctx.strokeStyle='#df657a61';ctx.stroke();
          ctx.lineWidth=unit*.065;ctx.strokeStyle='#bd385ba3';ctx.stroke();
          if(!behind)branch();
          ctx.globalCompositeOperation='destination-over';
        }
      }
      ctx.globalCompositeOperation='source-over';
      ctx.restore();
    };
    paint.finTip=project(spine[7]);
    return paint;
  }
  // A small, repeatable pigment field in body coordinates. No per-frame
  // randomness, texture downloads or changes to the shared organism.
  let pigmentMap;
  function pigmentAt(u,v){
    if(!pigmentMap){
      const map=pigmentMap=new Float32Array(256*256);
      let seed=17;
      const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      for(const [count,radius,amplitude] of [[210,19,23],[1200,5,35],[4200,1.8,48]]){
        for(let i=0;i<count;i++){
          const x=rand()*256,y=rand()*256,r=radius*(.32+.68*rand());
          const a=(rand()-.62)*amplitude*2;
          for(let j=Math.floor(y-r);j<=y+r;j++)for(let k=Math.floor(x-r);k<=x+r;k++){
            const f=1-((k-x)**2+(j-y)**2)/(r*r);
            if(f>0)map[(j&255)*256+(k&255)]+=a*f;
          }
        }
      }
    }
    const x=Math.floor(u),y=Math.floor(v),i=x&255,j=(x+1)&255,k=(y&255)*256,l=((y+1)&255)*256;
    const a=u-x,b=v-y,t=pigmentMap;
    return (1-b)*((1-a)*t[k+i]+a*t[k+j])+b*((1-a)*t[l+i]+a*t[l+j]);
  }
  function skinColor(data,i,rgb,x,y,z,light,glint,blend){
    const belly=Math.min(1,Math.max(0,.41-.46*z));
    const grain=pigmentAt(x*15+4*y,16*z+9*y);
    // Warm transmitted light under the jaw and cool pearl highlights.
    // Preserve the live state tint, with a stronger amber reserve signal.
    const warning=Math.max(0,(135-rgb[2])/73),sat=.18+.36*warning;
    const flecks=pigmentAt(y*28+4*x,27*z-4*x);
    const shade=grain*(.11-.09*belly)+flecks*.16+92*light+glint;
    const r=151+sat*(rgb[0]-116)+shade+9*belly;
    const g=132+sat*(rgb[1]-160)+shade-7*belly;
    const b=130+sat*(rgb[2]-142)+shade-11*belly;
    data[i]+=(r-data[i])*blend;
    data[i+1]+=(g-data[i+1])*blend;
    data[i+2]+=(b-data[i+2])*blend;
  }
  // Cast perspective rays in the skull frame to resolve eye and jaw visibility.
  function headSurface(image,body,p,project,scale,camera,pose){
    const ids=body.anchors,h=p[ids[0]],jaw=p[ids[1]];
    if(!h||!jaw)return;
    const face=pose?.face||body.face||[4,0,0,0,0,0,0];
    const natural=Boolean(pose?.screen&&pose.rig&&pose.tint);
    const open=Math.min(1,face[5]||0),c=project([h[0]+(natural ? .74 : 1.32),h[1],h[2]-.14]);
    const {width:w,height:height,data}=image;
    const ca=Math.cos(camera.heading||0),sa=Math.sin(camera.heading||0);
    const cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
    const unit=c.scale*scale,D=Math.min(w,height)*2.8,limit=unit*(natural ? 7.6 : 6);
    const sat=x=>Math.min(1,Math.max(0,x));
    const time=pose?.seconds||0;
    const eyeRadius=natural ? .425 : .49;
    const eyes=[-1,1].map((side,k)=>{
      const i=ids[2+k],v=p[i]||h;
      if(natural)return [4.25+.05*(v[0]-h[0]),side*2.77+.04*(v[1]-h[1]),.66+.035*(v[2]-h[2]),side];
      return [1.52+.08*(v[0]-h[0]),side*2.76+.09*(v[1]-h[1]),1.29+.07*(v[2]-h[2]),side];
    });
    const lipHeight=(pose?.screen ? .33 : 1.09)+.06*(jaw[2]-h[2]);
    const halfHeight=natural ? unit*5.1 : limit;
    const left=Math.max(0,Math.floor(c.x-limit)),right=Math.min(w,c.x+limit);
    for(let y=Math.max(0,Math.floor(c.y-halfHeight));y<Math.min(height,c.y+halfHeight);y++){
      const v=(y+.5-c.y)/unit,dy=(height*.5+(pose?.y||0)-y-.5)/D;
      const vy=cp*v,Z=-sp*v,ayRay=cp*dy+sp,tz=cp-sp*dy;
      for(let x=left;x<right;x++){
        const u=(x+.5-c.x)/unit,dx=(w*.5+(pose?.x||0)-x-.5)/D;
        const vx=cy*u-sy*Z,z0=sy*u+cy*Z,axRay=cy*dx-sy*tz,zz=sy*dx+cy*tz;
        // Rake the forehead back from the lower jaw in head space.
        const rake=natural ? .52 : 0;
        const X=ca*vx+sa*vy+rake*z0,Y=ca*vy-sa*vx,tx=ca*axRay+sa*ayRay+rake*zz,ty=ca*ayRay-sa*axRay;
        const ax=natural?5.02:3.39,ay=natural?5.32:4.64,az=natural?3.07:1.87;
        // Drop the tip of the muzzle gently below the crown.
        const slope=natural ? .091 : 0;
        const Zs=z0+slope*X,Zt=zz+slope*tx;
        const a=tx*tx/(ax*ax)+ty*ty/(ay*ay)+Zt*Zt/(az*az);
        const b=X*tx/(ax*ax)+Y*ty/(ay*ay)+Zs*Zt/(az*az);
        const d=b*b-a*(X*X/(ax*ax)+Y*Y/(ay*ay)+Zs*Zs/(az*az)-(natural?1.36:1));
        let t=d>=0?(Math.sqrt(d)-b)/a:-1e5,eye=null;
        if(natural&&d>=0){
          // A rounded, broad muzzle with full cheeks. Start on a conservative
          // outer ellipsoid and follow the near ray to the convex surface.
          for(let j=0;j<6;j++){
            const x=(X+t*tx)/ax,y=(Y+t*ty)/ay,z=(Zs+t*Zt)/az;
            const f=x*x*(.42+.58*x*x)+y*y*(.65+.35*y*y)+z*z*(.52+.48*z*z)-1;
            if(f<.0003)break;
            const df=x*(.84+2.32*x*x)*tx/ax+y*(1.3+1.4*y*y)*ty/ay+z*(1.04+1.92*z*z)*Zt/az;
            if(df<=0||j===5){t=-1e5;break;}
            t-=f/df;
          }
        }
        for(const e of eyes){
          const rx=X-e[0],ry=Y-e[1],rz=z0-e[2],aa=1+dx*dx+dy*dy;
          const bb=(rx-rake*rz)*(tx-rake*zz)+ry*ty+rz*zz,dd=bb*bb-aa*((rx-rake*rz)**2+ry*ry+rz*rz-eyeRadius*eyeRadius);
          if(dd>=0){const hit=(Math.sqrt(dd)-bb)/aa;if(hit>t){t=hit;eye=e;}}
        }
        if(t< -10)continue;
        const i=4*(x+y*w),px=X+t*tx,py=Y+t*ty,pz=z0+t*zz;
        let nx=eye?(px-eye[0]-rake*(pz-eye[2]))/eyeRadius:px/(ax*ax),ny=eye?(py-eye[1])/eyeRadius:py/(ay*ay),nz=eye?(pz-eye[2])/eyeRadius:pz/(az*az);
        if(natural&&!eye){
          nz=(pz+slope*px)/(az*az);
          nz*=.52+.96*((pz+slope*px)/az)**2;
          nx=nx*(.42+1.16*(px/ax)**2)+slope*nz;
          nz+=rake*nx;
          ny*=.65+.70*(py/ay)**2;
        }
        const norm=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
        nx*=norm;ny*=norm;nz*=norm;
        const rx=nx*ca-ny*sa,ry=nx*sa+ny*ca;
        const sx=cy*rx+sy*nz,sz=-sy*rx+cy*nz,up=cp*ry-sp*sz,front=sp*ry+cp*sz;
        const light=sat(.79*front-.35*sx-.5*up),gloss=sat(.928*front-.18*sx-.325*up);
        let r,g,blue,mix=natural?sat((px+3.36)*.31):sat((px+2.4)*.59);
        if(eye){
          // Dark eyes with a small moving pupil and soft catchlights.
          const gx=.36+face[1]*.33+(pose?.still?0:.05*Math.sin(time*1.8)),gy=eye[3]*.35+face[2]*.33;
          const look=(nx*gx+ny*gy+nz)/Math.sqrt(1+gx*gx+gy*gy);
          const iris=sat((look-.28)*5)*sat((.79-look)*14),shine=gloss**45;
          const fleck=sat(.87*front+.41*sx+.27*up)**135;
          const sparkle=(shine*269+fleck*146)*(natural ? .83 : 1);
          const edge=natural?58*(1-sat(front))**2:0;
          r=11+16*iris+edge+sparkle;g=16+24*iris+1.4*edge+sparkle;blue=26+25*iris+1.6*edge+sparkle;mix=1;
        }else if(natural){
          if(!data[i+3])mix=1;
          const jawline=pz+1.29-.031*py*py+.15*open;
          const arc=sat(2.87-Math.abs(py));
          const gap=.023+open*.68*arc*sat(1-py*py/6.4);
          const seam=px>1.25?sat((gap-Math.abs(jawline))*unit+.52)*arc*.73:0;
          const pore=px>4?sat(1-4.8*Math.hypot(Math.abs(py)-1.33,pz+.14)):0;
          const lip=px>1.25?arc*sat(1-Math.abs(Math.abs(jawline)-gap-.11)/.20):0;
          const socket=px>1?sat(1-1.22*Math.hypot(px-4.25,Math.abs(py)-2.77,pz-.66)):0;
          skinColor(data,i,pose.tint,px+9,py,pz,light,12*gloss**14-47*pore+13*lip-46*socket+11*(1-front)**2,mix);
          data[i]+=(132-data[i])*seam;
          data[i+1]+=(53-data[i+1])*seam;
          data[i+2]+=(43-data[i+2])*seam;
          data[i+3]=255;
          continue;
        }else{
          const blush=Math.exp(-((px-2.21)**2*4+(Math.abs(py)-2.73)**2*2+(pz-.67)**2*2));
          const edge=(1-sat(front))**2,shine=gloss**18;
          r=238+18*light+18*shine+16*blush;
          g=161+61*light+17*shine-45*blush+13*edge;
          blue=183+37*light+17*shine-22*blush+20*edge;
          const arc=1-(py/2.12)**2;
          if(px>1&&arc>0){
            const seam=pz-lipHeight+.23*arc+.065*open*arc;
            const gap=.045+open*.128*arc;
            const lip=sat(1-Math.abs(Math.abs(seam)-gap)/.17)*sat(arc*6);
            const dark=sat((gap-Math.abs(seam))*unit*.72+.48)*sat(arc*9);
            r+=(211-r)*lip*.4;g+=(111-g)*lip*.42;blue+=(176-blue)*lip*.51;
            const tongue=sat(-seam/gap)*open;
            r+=(103+100*tongue-r)*dark;g+=(42+52*tongue-g)*dark;blue+=(71+53*tongue-blue)*dark;
          }
          // Pigment stays fixed in skull coordinates through each turn.
          const grain=Math.sin(19*px+4*py)*Math.cos(17*py+7*pz);
          const spots=sat((grain-.75)*5)*sat(Math.abs(py)-.7);
          r-=spots*28;g-=spots*24;blue-=spots*18;
          const nostril=sat(1-Math.hypot((px-2.8)*6,(Math.abs(py)-1.05)*7,(pz-1.02)*4));
          r*=1-.15*nostril;g*=1-.32*nostril;blue*=1-.25*nostril;
        }
        if(!data[i+3])mix=1;
        data[i]+=(r-data[i])*mix;data[i+1]+=(g-data[i+1])*mix;data[i+2]+=(blue-data[i+2])*mix;data[i+3]=255;
      }
    }
  }
  // Display the saved stroke between server steps without advancing time.
  function stridePhase(w,t){
    return w?.phase!==undefined?w.phase:w?2*Math.PI*(w[4]+t*(w[5]===2?1.03:.72)):0;
  }
  // One short suction stroke per observed intake. Never hold a saved
  // aperture for the entire interval between organism snapshots.
  function feeding(face,age){
    if(!(face?.[6]>0)||age<0||age>=.69)return [0,0];
    const pulse=(t,d)=>t>0&&t<d?Math.sin(Math.PI*t/d)**2:0;
    return [(.4+.6*Math.min(1,face[5]))*pulse(age,.34),pulse(age-.18,.51)];
  }
  // Direction-specific feedback for full, uninterrupted reversals.
  // Tune the tail delay toward a bounded C-bend, measured in radians.
  function coach(seed){
    const key='ari.turn.77';
    let gain=[1,1],run;
    try{
      const r=JSON.parse(root.localStorage.getItem(key));
      if(r.seed===seed&&Array.isArray(r.g)&&r.g.length===2&&r.g.every(x=>x>=.72&&x<=1.22&&Number.isFinite(x)))gain=r.g;
    }catch{}
    return (m,valid=true)=>{
      if(!m||!valid){run=null;return;}
      const angle=m.q[0],speed=m.v[0],side=speed>0?1:0;
      if(!run&&Math.abs(speed)>.23&&(side?angle<.7:angle>2.44))
        run={side,from:angle,peak:0};
      if(!run){m.delay=1;return;}
      const i=run.side,lag=Math.abs(angle-m.j[7]);
      run.peak=Math.max(run.peak,lag);
      m.delay=gain[i];
      if((i?speed:-speed)<-.42){run=null;return;}
      if(Math.abs(speed)<.32&&lag<.25&&Math.abs(angle-run.from)>1.88){
        gain[i]=Math.max(.72,Math.min(1.22,gain[i]+.36*(1.47-run.peak)));
        try{root.localStorage.setItem(key,JSON.stringify({seed,g:gain}));}catch{}
        const result=[run.peak,gain[i]];
        run=null;
        return result;
      }
    };
  }
  // Damped compliant tissue and tendon coordinates on the display rig.
  function spring(state,key,target,hz,dt){
    const p=state[key]??=[target,0];
    const n=Math.ceil(dt*100);
    for(let i=0;i<n;i++){
      p[1]+=dt/n*hz*((target-p[0])*hz-1.58*p[1]);
      p[0]+=dt/n*p[1];
    }
    return p[0];
  }
  function bodySprings(s,w,rig,m,dt,power,heat){
    const yaw=m?.v[0]||0,phase=w.phase;

    const force=spring(s,'load',power,3,dt);
    w[6]*=force;
    s.flex=spring(s,'muscle',w[6]*Math.sin(phase-1.6)+.21*yaw,16,dt);
    s.sway=spring(s,'flesh',s.flex,8,dt)-s.flex;
    s.fin=spring(s,'membrane',w[6]*Math.sin(phase-5)-.24*yaw,9,dt);
    // A restoring buoyant force opposes vertical velocity and body pitch.
    const vertical=m?.v[2]||0;
    s.heave=spring(s,'buoyancy',m&&w[5]===2 ? .29*(.52-w[2])-vertical:0,4,dt);
    s.trim=spring(s,'float',m&&w[5]===2 ? Math.max(-.56,Math.min(.56,-vertical*3+.17*(w[1]-.6))):0,5,dt);
    s.pull=w.fins.map((f,i)=>{
      const r=rig.limbs[i],k=10+5*(r.tendon||0)+2*r.support;
      const rest=f[0],drag=.038*yaw*(i<2?-1:1);
      f[0]=Math.max(0,Math.min(1,spring(s,'t'+i,rest+drag,k*force,dt)));
      f[3]+=Math.max(-.18,Math.min(.18,f[0]-rest));
      return Math.min(1,Math.abs(rest-f[0])*2+w[6]*(.4+.3*Math.sin(phase+i*1.65)+.24*(heat?.[i]||0)));
    });
    w.soft=s;
  }
  // Hold a supporting foot in bed coordinates until lift or slip.
  function constrain(s,w,p,a,rig){
    const head=p[a[0]],hip=p[a[14]];
    head[2]+=s.trim+s.heave;
    hip[2]+=s.heave-.55*s.trim;
    for(let i=0;i<4;i++){
      const fore=i%2,side=i<2?-1:1,base=fore?head:hip,end=p[a[10+i]],r=rig.limbs[i];
      const key='foot'+i;
      if(w[5]===1&&w[2]<.15&&end[2]<=-5.84-.52*w[6]+.02){
        const lock=s[key]??=end[0]+s.bed;
        end[0]+=Math.max(-.78,Math.min(.78,lock-s.bed-end[0]));
        end[2]=-6.16;
      }else s[key]=null;
      const start=[base[0]+(fore?-4.7:2),base[1]+side*2.03,base[2]-.89];
      end[1]=base[1]+side*Math.max(2.38,side*(end[1]-base[1]));
      const d=Math.hypot(...end.map((x,k)=>x-start[k]));
      const stretch=Math.min(1,(7.55+.34*r.limit)/d);
      for(let k=0;k<3;k++)end[k]=start[k]+(end[k]-start[k])*stretch;
    }
  }
  // Follow the canonical tank target with a damped, pose-only body.
  // Integrate short steps so drag and the joint lag survive frame drops.
  function swimStep(m,target,dt,stroke,phase){
    if(!m||dt>.34)return {q:target.slice(),v:[0,0,0,0],j:Array(8).fill(target[0]),bank:0};
    const {q,v,j}=m,steps=Math.max(1,Math.ceil(dt*90)),h=dt/steps;
    const thrust=stroke*(.25+.75*Math.cos(phase)**2);
    for(let k=0;k<steps;k++){
      for(let i=0;i<4;i++){
        const rate=i?8:13;
        const push=i===1?3.6*Math.cos(q[0]):i===3?6.4*Math.sin(q[0]):0;
        v[i]+=h*((target[i]-q[i])*rate*rate+push*thrust-v[i]*(1.78*rate+.69*Math.abs(v[i])));
        if(!i)v[i]=Math.max(-2.92,Math.min(2.92,v[i]));
        q[i]+=h*v[i];
      }
      j[0]=q[0];
      for(let i=1;i<8;i++){
        const limit=m.limits?.[i-1]?.limit??.41;
        const gap=(j[i]-j[i-1])*Math.exp(-h/((.074+.006*i)*(m.delay||1)));
        j[i]=j[i-1]+Math.max(-limit,Math.min(limit,gap));
      }
      m.bank+=(.135*Math.tanh(v[0]*.56)-m.bank)*(1-Math.exp(-h*8));
    }
    return m;
  }
  // Integrate unit tangents about the chest. Use identical joint transforms
  // for the fallback projections, WebGL positions, normals and hit mask.
  function spineMap(m,head){
    const {sin,cos}=Math,b=sin(m.bank),c=cos(m.bank);
    const joints=m.j.map((a,i)=>{
      const r=Math.max(-1.84,Math.min(1.84,a-m.j[0]));
      return [cos(r),sin(r),0,0];
    });
    for(let i=1;i<8;i++){
      const a=joints[i-1],d=joints[i];
      d[2]=a[2]-2.5*(a[0]+d[0]);
      d[3]=a[3]-2.5*(a[1]+d[1]);
    }
    // Approximate mass from head, trunk and tapering tail cross sections.
    const mass=[32,20,17,14,9,5,2,1],pivot=[0,0,0,0];
    for(let i=0;i<8;i++){
      pivot[2]+=mass[i]*(joints[i][2]+5*i)/100;
      pivot[3]+=mass[i]*joints[i][3]/100;
    }
    const ox=head[0]-2,oy=head[1],oz=head[2];
    return (p,k=0,n=false)=>{
      const x=p[k]-ox,y=p[k+1]-oy,z=p[k+2]-oz;
      const i=Math.max(0,Math.min(6,Math.floor(-x/5))),a=joints[i],d=joints[i+1];
      const f=Math.max(0,Math.min(1,-x/5-i)),u=a[0]+f*(d[0]-a[0]),v=a[1]+f*(d[1]-a[1]);
      const l=x+i*5,t=c*y-b*z;
      p[k]=ox-pivot[2]+a[2]+Math.max(-5,l)*(a[0]+u)*.5+Math.min(0,l+5)*u-t*v;
      p[k+1]=oy-pivot[3]+a[3]+Math.max(-5,l)*(a[1]+v)*.5+Math.min(0,l+5)*v+t*u;
      p[k+2]=oz+y*b+z*c;
      if(n){
        const X=p[k+3],Y=p[k+4],Z=p[k+5],T=c*Y-b*Z;
        p[k+3]=u*X-v*T;p[k+4]=v*X+u*T;p[k+5]=b*Y+c*Z;
      }
      return p;
    };
  }
  function limbPose(w,leg,t,support){
    const fore=leg%2,s=leg<2?-1:1,v=w.visit||0;
    const steer=Math.max(0,s*(w.turn||0))*(fore?1:.19);
    const drift=t*(1.24+.16*leg)+leg*2.39;
    const effort=Math.sqrt(w[6]),flow=w.cruise??effort;
    const adjust=w.quiet?0:Math.max(0,Math.sin(drift))**6*(1-.74*effort);
    const lag=.09*Math.sin(drift-1.3)*flow;
    const fold=Math.max(0,Math.min(1,.21+.68*flow+.07*support+lag-.41*steer-.2*adjust))*(1-v);
    return [fold,steer,adjust,lag];
  }
  function waterPose(p,ids,b,t,rig){
    const w=b.water,drive=w[6],swim=w[5]===2;

    if(b.anchors?.length!==21||b.anchors.some(i=>!p[i]))return p;
    const tailBase=p[b.anchors[14]],tip=p[b.anchors[20]];
    if(!tailBase||!tip)return p;
    const phase=stridePhase(w,t),out=p.slice();
    for(const i of ids){
      let [x,y,z]=p[i];
      // Taper the tail and narrow each wrist around its own anchor.
      if(x< -9.9&&Math.abs(y)<3.2){
        y*=1-.72*Math.min(1,(-x-9.9)/9);
        x-=.22*(-x-9.9);
      }
      if(x<4&&x> -10.5&&Math.abs(y)>4){
        const anchor=p[b.anchors[10+(y>0?2:0)+(x> -3?1:0)]];
        const narrow=Math.min(1,(Math.abs(y)-4)/2.5);
        x+=(anchor[0]-x)*.57*narrow;
        y+=(anchor[1]-y)*.46*narrow;
      }
      const a=Math.min(1,Math.max(0,(tailBase[0]+6-x)/Math.max(1,tailBase[0]+6-tip[0])));
      const foot=Math.min(1,Math.max(0,(Math.abs(y)-2.1)/4.6))*(x<4?1:0);
      const step=phase+(x< -3?Math.PI:0)+(y>0?Math.PI:0);
      // Gentle head sway, shoulder roll and an increasing caudal wave.
      const u=Math.min(1,Math.max(0,(8-x)/Math.max(1,8-tip[0]+.22*Math.max(0,-tip[0]-9.9))));
      const bend=phase-6.4*u;
      const pulse=.96+.04*Math.cos(phase*2);
      const wave=drive*(.42+.36*u+4.1*u**3)*Math.sin(bend)*pulse;
      const roll=.057*drive*Math.cos(bend);
      const curl=(w.turn||0)*(1.62*(1-u)**5+3.8*u*u-(swim&&rig?1.32*Math.sin(Math.PI*u):0));
      y+=curl;
      z+=.115*Math.cos(t*2.68+.21*Math.sin(t)-u)*Math.max(0,1-u*2);
      const swing=Math.max(0,Math.sin(step)),stance=Math.max(0,-Math.sin(step));
      if(rig){
        // Lower the feet below the belly and soften the neck transition.
        z-=foot*(swim?2.61:2.73);
        if(w.screen){
          if(x<=4&&x>=-10&&Math.abs(y)<3.4){
            const trunk=1-((x+2.5)/8)**2;
            z=z*(1+.32*trunk)-.4*trunk;
            y*=1+.12*trunk;
          }
          if(w.visit){
            const under=Math.min(1,Math.max(0,(6-x)/13));
            y*=1-w.visit*(.04+under**2*.54);
            z-=w.visit*(.59+1.4*under-1.52*under**3);
          }
          if(x>3)z*=1-.42*Math.min(1,(x-3)/4);
          if(i===b.anchors[0])z=.05+.08*z;
          if(foot>0)y*=1-.18*foot;
        }else if(x>4)z-=.8*Math.min(1,(x-4)/3);
      }
      const sweep=foot*drive;
      // Swing forward, then pull linearly back against the substrate.
      const cycle=step/(2*Math.PI)%1;
      const reach=w.reach===undefined?1.5*Math.cos(step)-.16*Math.cos(3*step):
        w.reach*(cycle<.5?Math.cos(2*Math.PI*cycle):4*cycle-3);
      const support=rig?.limbs[(y>0?2:0)+(x> -3?1:0)].support||0;
      const streamline=sweep*(1.12+.17*support+.11*Math.sin(bend));
      out[i]=swim?[x+1.14*Math.abs(wave)*a/5-1.84*streamline-y*roll*.48,
        y+wave-Math.sign(y)*streamline*1.42,z+y*roll+.11*wave]:
        [x-sweep*reach,y+drive*.65*Math.sin(phase-5*u)+Math.sign(y)*sweep*(.33*stance-.59*swing),
          z+sweep*1.24*swing+.48*y*roll];
    }
    if(rig){
      // Retain the measured joint lengths. Continue the terminal tangent
      // into the flexible membrane in anatomy(), beyond the final link.
      const a=b.anchors;
      for(const i of a)if(out[i]===p[i])out[i]=p[i].slice();
      const rootPoint=out[a[14]];
      // Redistribute visible axial length without changing any stored
      // coordinates or the solver's seven physical joint lengths.
      if(w.screen){
        const head=out[a[0]],shift=1.75;
        for(let j=0;j<10;j++)out[a[j]][0]+=shift;
        rootPoint[0]-=1.52;
        head[2]+=.21;
        rootPoint[2]*=.22;
        rootPoint[2]-=1.93*(w.visit||0);
        if(!swim){
          const walk=w[5]===1?drive:0;
          const settle=.32*(1-walk);
          head[2]-=settle;
          rootPoint[2]-=settle;
          for(let leg=0;leg<4;leg++){
            const fore=leg%2,side=leg<2?-1:1,base=fore?head:rootPoint;
            const beat=phase+(side>0?Math.PI:0)+(fore?0:Math.PI);
            const lift=Math.max(0,Math.sin(beat)),foot=out[a[10+leg]];
            const cycle=(beat/(2*Math.PI))%1;
            const stride=cycle<.5?Math.cos(2*Math.PI*cycle):4*cycle-3;
            foot[0]=base[0]+(fore?-3.92:-1.61)-walk*(w.reach??1.5)*stride;
            foot[1]=base[1]+side*(6.22+walk*.64*lift);
            foot[2]=-5.84-.52*walk+walk*1.65*lift;
            if(w.settle){
              const shift=Math.max(0,Math.sin(t*.49+leg*Math.PI/2))**32;
              foot[0]+=.58*shift;
              foot[1]-=.32*side*shift;
              foot[2]+=.39*shift;
            }
          }
        }
      }
      if(swim&&w.screen){
        const effort=drive**.72,turn=w.turn||0;
        for(let j=1;j<=6;j++){
          const u=j/6,q=out[a[14+j]];
          q[1]=rootPoint[1]*(1-u)+effort*(.74+3.35*u*u)*Math.sin(phase-3.41-3.85*u)+turn*(w.curving?1.4:6)*u*u;
          q[2]=rootPoint[2]*(1-u)+.2*drive*Math.cos(phase-3*u);
        }
        for(let leg=0;leg<4;leg++){
          const front=leg%2,side=leg<2?-1:1,base=front?out[a[0]]:rootPoint;
          const visit=w.visit||0;
          const [tuck,steer,adjust,lag]=w.fins?.[leg]||limbPose(w,leg,t,rig.limbs[leg].support);
          const wrist=out[a[10+leg]];
          wrist[0]=base[0]+(front?-4.16:.1)-5.64*tuck+1.32*steer+.63*adjust;
          wrist[1]=base[1]+side*(6.18-2.06*tuck+steer+.48*adjust+lag);
          wrist[2]=base[2]-5.32+3.59*tuck+.92*adjust+.57*steer-2.3*lag;
          if(front){
            wrist[0]+=visit*2.5;
            wrist[1]+=.46*side*visit;
            wrist[2]-=visit*(.32+.19*side*Math.sin(t*2.13));
          }else{
            wrist[0]-=2.6*visit;
            wrist[1]-=side*1.96*visit;
            wrist[2]+=visit*(3.76+.29*side*Math.cos(t*2));
          }
        }
      }
      if(w.soft)constrain(w.soft,w,out,a,rig);
      root.AriMorphogenesis.articulate(p,out,a,rig);
    }
    return out;
  }
  // Clear, translucent water. Keep ripples on the displaced foot or tail,
  // independent of the camera angle. Nothing here advances the shared clock.
  // Keep the skin alpha before drawing the water, including soft edges.
  const masks=new WeakMap();
  function hitTest(canvas,e){
    const image=masks.get(canvas);
    if(!image)return true;
    const box=canvas.getBoundingClientRect(),{width:w,height:h,data}=image;
    if(!box.width||!box.height)return false;
    const x=Math.round((e.clientX-box.left)*w/box.width),y=Math.round((e.clientY-box.top)*h/box.height);
    const r=Math.ceil(10*w/box.width);
    if(image.hit)return image.hit(x,y,r);
    for(let j=Math.max(0,y-r);j<=Math.min(h-1,y+r);j++)
      for(let i=Math.max(0,x-r);i<=Math.min(w-1,x+r);i++)
        if(data[4*(j*w+i)+3]>55)return true;
    return false;
  }
  // Refract a continuous light field at low resolution behind the full-size skin.
  const fields=new WeakMap();
  function lightField(ctx,w,h,t,tap){
    let tile=fields.get(ctx);
    if(!tile){
      const c=typeof OffscreenCanvas==="function"?new OffscreenCanvas(144,180):root.document?.createElement?.("canvas");
      if(!c)return;
      c.width=144;c.height=180;
      const g=c.getContext("2d");
      tile={c,g,p:g.createImageData(144,180),time:-1};fields.set(ctx,tile);
    }
    const {c,g,p}=tile;
    const age=t-(tap?.t??-5);
    if(t-tile.time>.16||age<1.6||t<tile.time||tile.w!==w||tile.h!==h){
      tile.time=t;tile.w=w;tile.h=h;
      const m=Math.min(w,h),u=7*w/m,v=7*h/m;
      for(let j=0,k=0;j<180;j++){
        const Y=j/180*v;
        for(let i=0;i<144;i++,k+=4){
          let x=i/144*u,y=Y;
          if(tap&&age>=0&&age<1.6){
            const dx=x-tap.x*u,dy=y-tap.y*v,r=Math.sqrt(dx*dx+dy*dy)+.01;
            const wave=.21*Math.sin(19*r-26*age)*Math.exp(-5*(r-1.8*age)**2)*(1-age/1.6)/r;
            x+=dx*wave;y+=dy*wave;
          }
          // Looking across the water, the bright wave pattern belongs
          // near the surface. Below it the light spreads into oblique rays.
          const depth=j/180,beam=x-.42*y;
          const phase=beam*3+.65*Math.sin(beam*2+t*.47);
          const ray=.5+.5*Math.cos(phase+.18*t);
          const fine=.5+.5*Math.sin(beam*13+.7*Math.cos(phase+t*.39));
          const crest=Math.sin(4*x+17*y+t*.75)+Math.sin(2*x-12*y+t*.46);
          const line=(1-depth)**8/(1+16*crest*crest);
          const glow=(.44*ray*ray+.19*fine*ray)*(1-depth)+.83*line;
          p.data[k]=18+220*glow;p.data[k+1]=111+135*glow;p.data[k+2]=132+110*glow;
          p.data[k+3]=Math.min(1,j/22,(179-j)/39)*(85+106*depth);
        }
      }
      g.putImageData(p,0,0);
    }
    ctx.drawImage(c,0,0,w,h);
  }
  function freshwater(ctx,w,h,t,body,p,project,scale,tap,finTip){
    if(ctx.canvas?.dataset?.pearl!==undefined)return;
    const water=body.water,drive=water[6],phase=stridePhase(water,t),m=Math.min(w,h);
    const anchor=n=>project(p[body.anchors[n]]),unit=scale*anchor(0).scale;
    ctx.save();
    ctx.globalCompositeOperation='destination-over';
    function ring(x,y,r,alpha,flatten=.63){
      if(alpha<=0||r<=0)return;
      ctx.lineWidth=Math.max(.8,m*.003);
      ctx.strokeStyle='rgba(255,255,255,'+alpha+')';
      ctx.beginPath();ctx.ellipse(x,y,r,r*flatten,-.14,0,6.284);ctx.stroke();
      ctx.strokeStyle='rgba(64,137,172,'+alpha*.58+')';
      ctx.beginPath();ctx.ellipse(x,y+1.5,r+1,r*flatten+1,-.14,.2,2.85);ctx.stroke();
    }
    function drop(x,y,r){
      if(r<.4)return;
      const g=ctx.createRadialGradient(x-r*.31,y-r*.42,r*.04,x,y,r);
      g.addColorStop(0,'white');g.addColorStop(.28,'#ffffffc4');g.addColorStop(.6,'#f6fff936');
      g.addColorStop(.86,'#7f958bb8');g.addColorStop(1,'#ffffffdf');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,6.284);ctx.fill();
    }
    function splash(x,y,age,strength){
      ring(x,y,unit*(.7+5*age),strength*(1-age));
      ring(x,y,unit*(.3+3.7*age),strength*(1-age)*.72);
      for(let i=0;i<8;i++){
        const theta=i*2.4,reach=unit*(1+age*(4.8+i%3))*strength;
        const arc=4*age*(1-age);
        drop(x+Math.cos(theta)*reach,y+Math.sin(theta)*reach*.63-unit*arc*(1+i%4)*strength,
          unit*(.22+.19*(i%3))*Math.sin(Math.PI*age)**.6*strength);
      }
    }
    if(tap&&t>=tap.t&&t-tap.t<1.05)splash(tap.x*w,tap.y*h,(t-tap.t)/1.05,1);
    if(water[5]===2&&drive){
      const tail=finTip||anchor(20),cycle=phase/Math.PI+2;
      splash(tail.x-unit*.8,tail.y,cycle%1,Math.min(1,1.75*drive)*Math.max(0,water[2]*4-3));
    }
    if(water.screen&&water[5]!==2&&water[2]<.2){
      for(let j=0;j<4;j++){
        const q=anchor(10+j),x=q.x,y=q.y+unit,r=unit*2.4;
        const opacity=.19*(1-water[2]*5)*(1-drive*Math.max(0,Math.sin(phase+(j===0||j===3?Math.PI:0))));
        const shade=ctx.createRadialGradient(x,y,0,x,y,r);
        shade.addColorStop(0,'rgba(31,78,88,'+opacity+')');shade.addColorStop(1,'rgba(31,78,88,0)');
        ctx.beginPath();ctx.ellipse(x,y,r,.36*r,0,0,6.284);ctx.fillStyle=shade;ctx.fill();
      }
    }
    if(water[5]===1&&drive)for(let j=0;j<4;j++){
      const foot=anchor(10+j),age=(phase/(2*Math.PI)+(j===0||j===3?0:.5))%1;
      if(age<.56)ring(foot.x,foot.y,unit*(.45+age*6),drive*(1-age/.56));
    }
    // Offset soft shadows and refracted sun streaks give depth against a
    // light page without painting an opaque rectangular tank.
    const mid=anchor(14);
    for(const j of [0,14,17]){
      const q=anchor(j),x=(q.x+mid.x)*.5,y=q.y+unit*(1.75+water[2]*4.1),r=unit*(j===17?5:8);
      const shade=ctx.createRadialGradient(x,y,0,x,y,r);
      shade.addColorStop(0,'rgba(26,90,110,'+(.21-.14*water[2])+')');shade.addColorStop(1,'rgba(89,71,72,0)');
      ctx.fillStyle=shade;ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    // Shallow, edge-free water. Taper the glints and their refracted shadows.
    // Propagating wavefronts follow the body and disperse at the touch point.
    const nose=anchor(0);
    for(let i=0;i<3;i++){
      const u=(t*.34+i/3)%1;
      const energy=(.024+.21*drive*water[2])*(water.screen?water[2]**5:1)*Math.sin(Math.PI*u)**2;
      const x=mid.x*.66+nose.x*.34;
      ring(x,mid.y,unit*5+u*m*.26,energy,.54+.05*Math.sin(t));
    }
    if(tap&&t>=tap.t&&t-tap.t<1.6){
      const age=(t-tap.t)/1.6;
      for(let j=0;j<3;j++){
        const u=age-j*.07;
        if(u>0)ring(tap.x*w,tap.y*h,m*.35*Math.sqrt(u),.83*(1-u)**2,.94);
      }
    }
    if(water.screen){
      // Suspended particles in two depth bands. Only touch events splash
      // at depth. The tail wake fades below the surface.
      for(let i=0;i<34;i++){
        const f=i%2 ? .65 : 1;
        const x=((i*.618034+t*.008*f)%1)*w,y=((i*.414214+.98-t*.003*f)%1+1)%1*h;
        ctx.fillStyle=i%3?'rgba(255,255,255,.68)':'rgba(53,132,153,.19)';
        ctx.beginPath();ctx.arc(x,y,m*.0023*f,0,Math.PI*2);ctx.fill();
      }
    }
    if(water.screen)lightField(ctx,w,h,t,tap);
    ctx.restore();
  }
  // Presentation only. The renderer never writes an emotion or advances a cycle.
  function expression(state){
    const l=state.live,w=l.body.water;
    if(w?.[1]<.32||state.energy<.32)return {label:'Low reserves',color:'Amber',rgb:[255,183,62]};

    if(l.fatigue>.34||state.lastAction==='rest'||w?.[5]===0)return {label:'Resting',color:'Lavender',rgb:[164,138,252]};
    if(w?.[5]===2)return {label:'Active swim',color:'Mint',rgb:[93,221,183]};
    return {label:'Exploring',color:'Pink',rgb:[255,157,193]};
  }
  function tint(pixels,rgb,first,last){
    for(let i=first;i<last;i+=4){
      if(!pixels[i+3]||pixels[i]<145)continue;
      const mix=.72*Math.min(1,(pixels[i]-145)/65);
      const light=pixels[i+1]-160;
      for(let c=0;c<3;c++)pixels[i+c]+=(rgb[c]+light*(rgb[c]>200?.43:.96)-pixels[i+c])*mix;
    }
  }
  function draw(canvas,body,camera,xray,pose=null){
    const ctx=canvas.getContext('2d'),B=root.AriMorphogenesis,M=root.AriMechanogenesis;
    const {g,p:base,net,organ}=pose||B.geometry(body);
    const travel=pose?.travel;
    if(travel&&body.water&&!xray&&!pose?.muscles){
      const [lane,lift,near,heading,phase]=travel.pose;
      const motor=body.water.slice();
      motor[2]=lift;motor[6]*=travel.stroke;
      if(!pose.lab&&pose.rig){
        motor.settle=!pose.still&&!body.isolation&&!body.remaining&&motor[5]===0;
        motor.quiet=pose.still||travel.activity==="rest";
        motor.curving=!!travel.motion;motor.cruise=travel.cruise;
        motor[6]*=1-.69*(travel.visit||0);
        motor.throat=pose.throat;
      }
      motor.phase=phase*Math.PI*2;motor.turn=travel.turn;motor.near=near;
      motor.reach=travel.reach;motor.screen=pose.screen;motor.tint=pose.tint;motor.visit=travel.visit;
      if(pose.rig)motor.fins=pose.rig.limbs.map((l,i)=>limbPose(motor,i,pose.seconds||0,l.support));
      if(pose.soft&&pose.rig){
        pose.soft.bed=pose.x/Math.max(.01,pose.fit*Math.min(canvas.width,canvas.height)*.023)*Math.cos(camera.heading);
        bodySprings(pose.soft,motor,pose.rig,travel.motion,pose.dt,pose.power,body.anchors.slice(10,14).map(i=>organ.exc[i]));
      }
      body={...body,water:motor};
    }
    const water=!xray&&!pose?.muscles&&body.water;
    const rig=water&&pose?.rig;
    const natural=Boolean(rig&&pose?.screen&&pose.tint);
    const p=water?waterPose(base,net.ids,body,pose?.seconds||0,rig):base;
    const w=canvas.width,h=canvas.height,N=w*h;
    const center=[0,1,2].map(k=>{
      const values=net.ids.map(i=>base[i][k]);return (Math.min(...values)+Math.max(...values))/2;
    });
    const radius=Math.max(...net.ids.map(i=>Math.hypot(...base[i].map((v,k)=>v-center[k]))))+1;
    const anatomical=body.axolotl===57&&body.anchors?.length===21;
    if(anatomical)center[0]+=natural ? -2.45 : 1.15;
    const scale=Math.min(w*(anatomical?.417:.46),h*(anatomical?.64:.75))/radius*(pose?.fit??1);
    // Turn about the dorsal axis, independently of the inspection camera.
    const ca=Math.cos(camera.heading||0),sa=Math.sin(camera.heading||0);
    const bend=travel?.motion&&anatomical?spineMap(travel.motion,p[body.anchors[0]]):null;
    const rotate=(v,posed=false)=>{
      if(bend&&!posed)v=bend(v.slice());
      const x=v[0]-center[0],y=v[1]-center[1];
      return [(ca*x-sa*y)*scale,(sa*x+ca*y)*scale,(v[2]-center[2])*scale];
    };
    // Place the planted near foot on the sand, independent of viewport ratio.
    let bedOffset=0;
    if(travel&&water&&body.anchors?.length===21&&camera.zoom===1){
      const [,lift,near]=travel.pose;
      const contact=Math.max(0,1-lift*4)*(1-.78*Math.sin(Math.PI*travel.pose[3]));
      if(contact){
        const feet=body.anchors.slice(10,14).filter(i=>base[i]).map(i=>
          root.AriLife3D.orbitPoint(rotate(natural?p[i]:base[i]),camera,w,h).y);
        if(feet.length)bedOffset=contact*(h*(.807+.083*near)-Math.max(...feet)-scale*1.2-(pose?.y||0));
      }
    }
    if(bedOffset)pose={...pose,y:(pose.y||0)+bedOffset};
    const project=(v,posed=false)=>{
      const q=root.AriLife3D.orbitPoint(rotate(v,posed),camera,w,h);
      return {...q,x:q.x+(pose?.x||0),y:q.y+(pose?.y||0)};
    };
    if(natural&&anatomical&&travel&&!pose.lab&&root.AriAxolotlGL){
      const mesh=root.AriAxolotlGL.render(canvas,body,pose,p,camera,center,scale,project,rootFan,bend);
      if(mesh){
        masks.set(canvas,{width:w,height:h,hit:mesh.hit});
        freshwater(ctx,w,h,pose.seconds,body,p,project,scale,pose.tap,mesh.tip);
        return;
      }
    }
    // Cull only hidden skin cells before projection. Inspection modes
    // and the motor system still see every cell.
    const visible=anatomical&&!xray&&!pose?.muscles&&body.anchors.every(i=>p[i])?net.ids.filter(i=>{
      const [x,y,z]=base[i],q=p[i],head=p[body.anchors[0]];
      if(rig&&(x>7.25||x< -8||(y/2.55)**2+(z/1.63)**2>1))return false;
      return !(q[0]>head[0]-2.4&&Math.abs(q[1]-head[1])>3.32||x< -10&&Math.abs(y)<3.4);
    }):net.ids;
    const points=visible.map(i=>{
      const q=root.AriLife3D.orbitPoint(rotate(p[i]),camera,w,h);
      return {...q,x:q.x+(pose?.x||0),y:q.y+(pose?.y||0),i,k:B.kind(g[i]),r:q.scale*M.radius(g[i])*scale};
    });
    if(xray||pose?.muscles)points.sort((a,b)=>b.z-a.z);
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
    const fade=anatomical?new Float32Array(size):null,coat=new Float32Array(size),heat=new Float32Array(size),hue=new Float32Array(size);
    const skin=pose?.skin||readSkin(g,body,net.ids);
    const details=body.axolotl===57&&anatomy(ctx,body.anchors,p,organ,skin,project,scale,camera,points,body.gills,body.water,body.digits,base,rig,pose?.seconds||0);
    // Interpolate material coordinates alongside the existing depth field.
    const coords=natural?[new Float32Array(size),new Float32Array(size),new Float32Array(size)]:null;
    const leftEdge=new Int32Array(H).fill(W),rightEdge=new Int32Array(H);
    for(const q of points){
      const i=q.i,seal=skin[i],hot=q.k===7?organ.exc[i]||0:0;
      const x=q.x/stride+2,y=q.y/stride+2;
      const [px,py]=p[i];
      const arch=anatomical&&px>5.7&&Math.abs(py)>2.5;
      const toes=anatomical&&px<4&&Math.abs(py)>5.4;
      const mid=anatomical&&px<4&&px> -7&&Math.abs(py)<2;
      const tail=anatomical?Math.max(0,Math.min(1,(-px-8)/11)):0;
      const limb=rig&&q.opacity===1&&Math.abs(base[i][1])>4;
      const taper=q.axial||limb?1:rig&&base[i][0]< -8&&Math.abs(base[i][1])<3.2?1-.29*tail:arch?.38:toes?.57:mid?(rig?1:1.18):tail>0?1-.39*tail:anatomical&&Math.abs(py)>3?.76:1;
      const contour=q.axial?1:rig && Math.abs(base[i][1])<3.4 ? (natural ? .73 : .83) : 1;
      const radius=contour*(q.r*2.7+q.scale*scale*(.27+.22*seal))*taper/stride;
      const inv=1/(radius*radius),z=-q.z*Math.min(w,h)*1.85/stride;
      // Keep individual cell pigment, activation and seal under the continuous mantle.
      const interior=rig&&q.opacity===undefined;
      const weight=(interior ? .028 : 1)*Math.exp(Math.max(-30,Math.min(30,1.25*z/unit)));
      const rest=q.material||base[i];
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
          if(q.opacity<1)fade[j]+=b*(1-q.opacity);
          if(coords){
            coords[0][j]+=c*rest[0];coords[1][j]+=c*rest[1];coords[2][j]+=c*rest[2];
          }
          field[j]+=interior ? .05*b : b;front[j]+=c;coat[j]+=c*seal;heat[j]+=c*hot;hue[j]+=c*chroma;
        }
      }
    }
    const image=ctx.createImageData(w,h),pixels=image.data;
    // The log of the depth sum gives a smooth relief. A steep gradient at
    // the contour rounds the edge without blurring the background into it.
    const relief=new Float32Array(size);
    for(let y=0;y<H;y++)for(let j=y*W+leftEdge[y],end=y*W+rightEdge[y];j<=end;j++)
      if(front[j]>0)relief[j]=Math.log(front[j])*unit*.8;
    const nx=new Float32Array(size),ny=new Float32Array(size);
    for(let y=1;y<H-1;y++)for(let j=y*W+Math.max(1,leftEdge[y]),end=y*W+Math.min(W-2,rightEdge[y]);j<=end;j++){
      if(!field[j])continue;
      nx[j]=(relief[j+1]-relief[j-1])*.5;
      ny[j]=(relief[j+W]-relief[j-W])*.5;
    }
    const threshold=.57;
    const seconds=pose?.seconds||0;
    const beams=rig ? new Float32Array(w) : null;
    if(rig)for(let x=0;x<w;x++)beams[x]=Math.sin(.041*x+seconds*.66+.9*Math.sin(.017*x-seconds*.39));
    for(let y=0;y<h;y++){
      const v=y/stride+2,fy=v-Math.floor(v),row=W*Math.floor(v);
      const line=Math.floor(v);
      const begin=Math.max(0,(Math.min(leftEdge[line],leftEdge[line+1])-3)*stride);
      const end=Math.min(w,(Math.max(rightEdge[line],rightEdge[line+1])-1)*stride);
      const stripe=rig?Math.sin(.036*y-seconds*.53):0;
      for(let x=begin;x<end;x++){
        const u=x/stride+2,j=row+Math.floor(u),fx=u-Math.floor(u);
        const a=(1-fx)*(1-fy),b=fx*(1-fy),c=(1-fx)*fy,d=fx*fy;
        const density=a*field[j]+b*field[j+1]+c*field[j+W]+d*field[j+W+1];
        if(density<threshold-.12)continue;
        const sample=t=>a*t[j]+b*t[j+1]+c*t[j+W]+d*t[j+W+1];
        const inv=1/sample(front),seal=sample(coat)*inv,hot=sample(heat)*inv,pigment=sample(hue)*inv;
        const dx=sample(nx),dy=sample(ny);
        const nz=1/Math.sqrt(1+dx*dx+dy*dy);
        const light=Math.max(0,(.76+.23*dx+.49*dy)*nz),rim=(1-nz)**2;
        const gloss=Math.max(0,(.926+.18*dx+.33*dy)*nz),square=gloss*gloss;
        const fourth=square*square,eighth=fourth*fourth,shine=eighth*eighth*square*(rig ? .32 : 1);
        // Broad moving light bands and tissue-bound pigment variation.
        const band=rig?Math.max(0,1-3*Math.abs(beams[x]+stripe+.12*dx)):0;
        const mottling=rig?band*band*17-19*pigment+6*seal:0;
        const m=(y*w+x)*4;
        if(natural){
          const X=sample(coords[0])*inv,Y=sample(coords[1])*inv,Z=sample(coords[2])*inv;
          const groove=X<4&&X> -6?Math.max(0,Math.cos(5.88*X+.38*dy)):0;
          const squareGroove=groove*groove,folds=squareGroove*squareGroove;
          skinColor(pixels,m,pose.tint,X,Y+dy*.82,Z+dy*1.55,light,mottling*.62+shine*10+12*(water?.visit||0)*Math.max(0,1-Math.abs(Y)/4)+rim*21-5*folds*folds*(1-(water?.visit||0))-18*hot,1);
        }else{
          pixels[m]=203+mottling+33*light+19*seal+9*pigment+45*shine+21*rim;
          pixels[m+1]=123+mottling+72*light+17*seal-18*pigment+30*shine+24*rim-30*hot;
          pixels[m+2]=158+mottling+46*light+13*seal+25*shine+34*rim;
        }
        pixels[m+3]=255*Math.min(1,.5+(density-threshold)*Math.min(10,unit*stride*.45))*(fade?1-sample(fade)/density:1);
      }
    }
    if(anatomical&&details)headSurface(image,body,p,project,scale,camera,pose);
    if(details&&pose?.tint&&!natural){
      const head=project(p[body.anchors[0]]);
      const pad=scale*head.scale*9;
      let top=head.y-pad,bottom=head.y+pad;
      for(const q of points){top=Math.min(top,q.y-6*q.r-6*stride);bottom=Math.max(bottom,q.y+6*q.r+6*stride);}
      tint(pixels,pose.tint,4*w*Math.max(0,Math.floor(top)),4*w*Math.min(h,Math.ceil(bottom)));
    }
    if(water)masks.set(canvas,image);
    ctx.putImageData(image,0,0);
    if(details)details(pose?.seconds||0);
    if(water){
      if(anatomical&&body.anchors.every(i=>p[i]))freshwater(ctx,w,h,pose?.seconds||0,body,p,project,scale,pose?.tap,details?.finTip);
      return;
    }
    // Between server poses reuse the completed surface, redrawing only
    // appendages. No extra network request, simulation step or resource credit.
    if(details&&body.gills?.slice(4).some(x=>x>0))return seconds=>{
      ctx.putImageData(image,0,0);details(seconds);
    };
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
  function liveSurface(canvas,{surface,lab=false,muscles=false}){
    const camera=root.AriLife3D.initialCamera();
    let repaint=null,seconds=0,tap=null,clockStart=0;
    const target=surface||canvas;
    let color=null,gaze=null;
    function track(e){
      const box=canvas.getBoundingClientRect();
      if(box.width&&box.height)gaze={x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height,t:seconds};
    }
    function listen(){gaze={x:.5,y:.48,t:seconds};}
    target.addEventListener?.("pointermove",track,{passive:true});
    target.addEventListener?.("ari-attention",listen);
    function ripple(e){
      track(e);
      const box=canvas.getBoundingClientRect();
      if(box.width&&box.height)tap={x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height,t:seconds};
    }
    target.addEventListener?.("pointerdown",ripple,{passive:true});
    let learn,soft,motion=null,cost=18,intake=-Infinity,interest=0,cruise=0,lastStroke=null,old=null,current=null,start=0,previous=-100,finished=false,dirty=true;
    function render(state,now,reduced){
      const b=state.live.body,w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const d=Math.min(2,1080/Math.max(w,h),root.devicePixelRatio||1);
      const width=Math.round(w*d),height=Math.round(h*d);
      if(canvas.width!==width||canvas.height!==height){
        canvas.width=width;canvas.height=height;dirty=true;
      }
      if(!current||current.seed!==state.seed){learn=coach(state.seed);soft=null;motion=null;lastStroke=null;interest=cruise=0;}
      if(!current||current.tick!==state.tick||current.seed!==state.seed){
        learn(null);
        old=current?.seed===state.seed?current:null;
        const g=root.AriMorphogenesis.decode(b),M=root.AriMechanogenesis;
        current={tick:state.tick,seed:state.seed,g,net:{ids:M.ids(g)},p:M.read(g,b.mech).p,organ:root.AriOrganogenesis.read(g,b.org)};
        if(b.tank&&root.AriOrganogenesis.connective?.read){
          const matrix=root.AriOrganogenesis.connective.read(g,b.connective);
          current.rig=root.AriMorphogenesis.skeleton(b,current.p,current.net.ids,current.organ.stiff,matrix);
        }
        current.water=b.water;current.face=b.face;current.skin=readSkin(g,b,current.net.ids);
        clockStart=now- Math.max(0,Date.now()-state.updatedAt);
        // Never replay old harvests on reload or during rapid snapshot updates.
        if(!old)intake=-Infinity;
        if(!reduced&&b.face?.[6]>0&&now-intake>1200&&(old||now-clockStart<340))intake=now;
        start=now;finished=false;dirty=true;
      }
      const active=!lab&&!muscles&&!reduced&&b.water?.[5]===2&&b.tank&&!b.isolation&&!b.remaining;
      const interval=active?(cost<10?15:cost<24?31:cost<42?48:cost<61?65:95):(b.water?95:80);
      if(!dirty&&now-previous<interval)return;
      const started=active?performance.now():0;
      if(!reduced)seconds+=Math.max(0,Math.min(.15,(now-previous)/1000));
      if(!dirty&&finished&&(!b.water||reduced||muscles)){
        if(repaint&&!reduced){repaint(seconds);previous=now;}
        return;
      }
      const t=old&&!reduced?Math.min(1,(now-start)/9500):1;
      const f=t*t*(3-2*t),blend=(a,b)=>a+(b-a)*f;
      const p=f===1?current.p:current.p.map((v,i)=>old.p[i]?v.map((x,k)=>blend(old.p[i][k],x)):v);
      const pos=k=>blend(old?.organ.h[k]??current.organ.h[k],current.organ.h[k]);
      const follow=Math.max(0,Math.min(1,2-camera.zoom));
      let x=width*.14*follow*Math.tanh(pos(0)/3);
      const clearance=blend(old?.water?.[2]??b.water?.[2]??0,b.water?.[2]??0);
      const walking=blend(old?.water?.[5]===1?1:0,b.water?.[5]===1?1:0);
      let y=(height*(-.014+.052*follow*Math.tanh(pos(1)/3)))+
        (b.water&&!muscles?height*follow*(.103-.17*clearance+.077*walking):0);
      const skin=f===1?current.skin:current.skin.map((v,i)=>blend(old.skin[i]??v,v));
      const face=current.face?.map((v,i)=>blend(old?.face?.[i]??v,v));
      const [bite,swallow]=feeding(b.face,reduced?-1:(now-intake)/1000);
      if(face&&!lab&&!muscles)face[5]=bite;
      else if(face&&old?.face?.[6]&&face[6])face[5]*=1-.9*Math.sin(Math.PI*t)**4;
      const throat=swallow+(b.gills?.[1]||0)*(.5+.5*Math.sin(seconds*2.62))**3;
      const targetColor=expression(state).rgb;
      color=!color||reduced?targetColor:color.map((v,k)=>v+(1-Math.exp((previous-now)/332))*(targetColor[k]-v));
      const attention=gaze&&!reduced?Math.max(0,1-(seconds-gaze.t)/2.4):0;
      const viewCamera=b.water&&!muscles?{...camera,pitch:camera.pitch+.38}:camera;
      const elapsed=reduced?0:Math.max(0,(now-clockStart)/1000);
      const travel=!muscles&&b.tank&&root.AriMorphogenesis.tankPose(state,elapsed);
      // Ease only the rendered stroke envelope. Keep position and phase
      // on the shared route and clear the filter on rest or isolation.
      if(travel&&b.water[5]===2&&!reduced&&travel.activity!=='rest'){
        if(lastStroke!==null&&now>previous){
          travel.stroke+=(lastStroke-travel.stroke)*Math.exp((previous-now)/135);
        }
        // The tail can stop beating before the trailing limbs relax.
        const speed=Math.sqrt(travel.stroke*b.water[6]);
        cruise+=(speed-cruise)*(1-Math.exp(-Math.max(0,now-previous)/(speed>cruise?160:720)));
        travel.cruise=cruise;
        lastStroke=travel.stroke;
      }else {lastStroke=null;cruise=0;}
      let fit=muscles?.71:.72;
      if(travel){
        const [lane,lift,near,heading]=travel.pose;
        const r=Math.min(1,height/width*1.55);
        fit=(.64+.067*near)*(1+(1-follow)*.14);
        const span=Math.max(.02,.95-fit*1.21*r);
        travel.reach=Math.min(2.5,span*.099*width/(4*.74*fit*Math.min(.417*width,.64*height)/16));
        x=width*follow*span*(lane-.5);
        y=height*follow*(.155-.38*lift+.045*(near-.5));
        viewCamera.heading=Math.PI*heading;
        viewCamera.yaw=0;
        viewCamera.pitch=1.48+.035*(1-lift);
        viewCamera.heading+=.28*Math.cos(viewCamera.heading)+(b.water[5]===2 ? .058 : 0)*travel.stroke*Math.sin(travel.pose[4]*2*Math.PI);
        if(!active)x+=width*.026*travel.turn*Math.sin(Math.PI*heading);
        // Leave vertical space as the tail follows a turn toward the viewer.
        y*=1-(active?.23:.65)*Math.sin(Math.PI*heading);
        // A presentation-only approach. No new target, reward or movement
        // is written into the shared organism. Skip urgent and resting states.
        const awake=!lab&&current.rig&&b.water[5]===2&&travel.activity!=='rest'&&
          state.energy>=.56&&state.live.fatigue<=.34&&b.water[1]>=.42;
        const approach=Math.max(0,Math.min(1,(4.5-Math.abs(seconds%27-6))/3));
        const desired=awake?Math.max(.86*attention,approach*approach*(3-2*approach)):0;
        interest=reduced||!awake?0:interest+(desired-interest)*(1-Math.exp(-Math.max(0,now-previous)/240));
        const v=travel.visit=interest;
        if(face&&!attention)face[1]+=v*(.16*Math.sin(seconds*1.43)-face[1]);
        viewCamera.heading+=(Math.PI/2+.046*Math.sin(seconds*1.44)-viewCamera.heading)*v;
        viewCamera.pitch+=(1.692+.013*Math.sin(seconds*1.67)-viewCamera.pitch)*v;
        x*=1-v;
        y=y*(1-v)+v*height*(-.035+.009*Math.sin(seconds*1.64));
        fit+=.77*v*v;
      }
      if(attention&&face){
        const dx=gaze.x-.5-x/width,dy=gaze.y-.5-y/height;
        const clamp=v=>Math.max(-1,Math.min(1,v));
        face[1]+=(clamp(dx*3)-face[1])*attention;
        face[2]+=(clamp(-dy*3)-face[2])*attention;
        // Orient toward the stimulus without writing to the shared route.
        viewCamera.heading=(viewCamera.heading||0)+clamp(dx*2)*attention*.17;
        viewCamera.pitch+=clamp(dy*2)*attention*.09;
      }
      const dt=Math.max(0,(now-previous)/1000);
      const power=Math.min(1,Math.max(.5,.79+.31*(state.energy??1)-.32*(state.live.fatigue||0)-.16*(b.water?.[3]||0)));
      if(dt>.34||soft?.mode!==b.water?.[5]){soft=null;learn(null);}
      if(!lab&&!reduced&&!muscles&&current.rig&&travel&&!b.isolation&&!b.remaining)soft??={mode:b.water[5]};
      else soft=null;
      const walkingTurn=soft&&b.water[5]===1;
      if((active||walkingTurn)&&travel&&travel.activity!=='rest'&&current.rig){

        motion=swimStep(motion,[viewCamera.heading,x/width,y/height,fit],dt,walkingTurn?0:power*b.water[6]*travel.stroke,travel.pose[4]*Math.PI*2);
        motion.limits=current.rig.tail;
        learn(motion,!walkingTurn&&travel.visit<.18&&!attention);
        const [angle,lane,lift,depth]=motion.q;
        viewCamera.heading=angle;
        // Continue the arc into depth during a U-turn.
        const curve=walkingTurn?0:Math.sin(angle)*Math.abs(motion.bank)*7;
        // Follow through into depth as the outside arm sweeps back.
        x=(lane+.055*curve*Math.sign(motion.bank))*width;
        y=lift*height;fit=depth+.105*curve;
        travel.turn=Math.tanh(motion.v[0]*.61);
        travel.motion=motion;
      }else {motion=null;learn(null);}
      repaint=draw(canvas,b,viewCamera,false,{...current,soft,power,dt:Math.min(.12,dt),throat,lab,screen:true,seconds,travel,still:reduced,tint:color,tap:reduced?null:tap,face,muscles,skin,p,x,y,fit});
      if(active)cost+=.16*(Math.min(130,performance.now()-started)-cost);
      previous=now;dirty=false;finished=t===1;
      if(finished)old=null;
    }
    return {render,dispose(){root.AriAxolotlGL?.release(canvas);masks.delete(canvas);target.removeEventListener?.("pointermove",track);target.removeEventListener?.("ari-attention",listen);target.removeEventListener?.("pointerdown",ripple);}};
  }
  root.AriUnifiedView=Object.freeze({draw,liveSurface,expression,hitTest});
})(globalThis);

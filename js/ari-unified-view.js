(function(root){
  'use strict';
  // Soft union of projected cell volumes. Both layers share the same XYZ
  // points, cell IDs, radius, projection, excitation and orbit transform.
  // Cell anchors come from the saved body. The membranes, digits and facial
  // features are attached surface geometry, not extra simulated cells.
  function anatomy(ctx,anchors,p,organ,skin,project,scale,camera,points,gills,water,digits,rest,shade){
    if(anchors?.length!==21||anchors.some(i=>!p[i]))return null;
    const cell=n=>p[anchors[n]],head=cell(0),jaw=cell(1);
    const [hx,hy,hz]=head;
    const at=(x,y,z)=>project([hx+x,hy+y,hz+z]);
    const unit=at(0,0,0).scale*scale;
    // The moving plumes replace the static branchial tips in surface mode.
    // Keep all cells in the underlying simulation and diagnostic views.
    for(let i=points.length-1;i>=0;i--){
      const [x,y]=p[points[i].i];
      if((x>hx-2.4&&Math.abs(y-hy)>3.32)||(rest[points[i].i][0]< -10&&Math.abs(rest[points[i].i][1])<3.4))points.splice(i,1);
    }
    const inject=(v,n,r,opacity=1)=>{
      const q=project(v);
      points.push({...q,i:anchors[n],opacity,k:6,r:q.scale*scale*r});
    };
    // Paired cheeks, crown and snout share the same implicit surface as
    // the skull. Their span follows the two sides of the branchial arch.
    const span=Math.max(1.55,Math.min(2.2,(cell(8)[1]-cell(5)[1])*.21));
    for(const y of [-span,0,span]){
      for(const x of [.7,1.95])inject([hx+x,hy+y,hz-.12],0,1.16);
    }
    // Smooth the seven posed caudal anchors into one continuous spine.
    // The final control point extends along the last segment, not world X.
    const spine=Array.from({length:7},(_,i)=>cell(14+i));
    const extension=spine[6].map((v,k)=>v-spine[5][k]);
    const length=Math.max(.01,Math.hypot(...extension));
    spine.push(spine[6].map((v,k)=>v+1.7*extension[k]/length));
    const centerline=[];
    for(let i=0;i<=56;i++){
      const u=i/8,j=Math.floor(u),f=u-j;
      const at=k=>spine[Math.min(7,Math.max(0,j+k))];
      const xyz=at(0).map((v,k)=>((1-f)**3*at(-1)[k]+(4-6*f*f+3*f**3)*v+
        (1+3*f+3*f*f-3*f**3)*at(1)[k]+f**3*at(2)[k])/6);
      centerline.push(xyz);
      if(i<=38&&i%2===0)inject(xyz,14+Math.min(6,j),1.05*(1-i/43),Math.min(1,(40-i)/22));
    }
    // Bridge the chest and abdomen with cross sections sampled from the
    // posed axial cells. This keeps the belly attached during lateral flexion.
    for(let row=-8;row<=6;row++){
      let y=0,z=0,n=0;
      for(const q of points){
        const a=p[q.i];
        if(Math.abs(a[0]-row)<.8&&Math.abs(a[1])<2.25){y+=a[1];z+=a[2];n++;}
      }
      if(!n)continue;
      const breadth=1.27+.33*Math.cos((row+1)*.27);
      for(const side of [-1,0,1])inject([row,y/n+side*breadth,z/n],row<0?14:0,.94);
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
    return (seconds=0)=>{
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
        const flutter=(water?.[6]||0)*.07*Math.sin(stridePhase(water,seconds)-t*5);
        const span=(1-t)**.65*(1.64+1.83*Math.sin(Math.PI*t))*(1+t*flutter);
        dorsal.push(offset(-span,span*.97));
        ventral.push(offset(span*.73,-span*.48));
        if(t<=.88){
          const core=1.57*(1-t/.89)**1.56;
          ridge.push(offset(-core,core*.4));keel.push(offset(core,-core*.3));
        }
      }
      const fin=(fallback,opacity)=>shade?'rgba('+shade.map(Math.round).join(',')+','+opacity+')':fallback;
      path([...ridge,...keel.reverse()],fin('rgba(244,142,173,.68)',.7),0,true);
      path(dorsal,fin('rgba(237,128,165,.63)',.82),unit*.065);
      path(ventral,fin('rgba(237,128,165,.57)',.72),unit*.055);
      for(let i=14;i<53;i+=2){
        const a=project(centerline[i-5]),b=dorsal[i];
        path([a,b],'rgba(255,248,242,.38)',unit*.055);
        path([a,ventral[i]],'rgba(255,252,243,.31)',unit*.044);
      }
      path([...dorsal,...ventral.reverse()],fin('rgba(255,164,193,.48)',.43),0,true);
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
            const beat=phase-.34*f;
            const swing=Math.max(0,Math.sin(beat));
            const fold=swim?force*(.92+.08*Math.sin(beat)):force*swing;
            const spread=swim?0:force*(1-swing);
            const angle=f*(1.75+.46*spread-.92*fold)+(leg?.03:-.18)-fold*.94;
            const len=lengths[d]*1.14,curl=fold*(.91+.14*Math.cos(beat));
            const joint=u=>project([x+f*1.44+len*u*Math.sin(angle-curl*u*.46),
              y+s*(.88+len*u*Math.cos(angle-curl*u*.46)),z-.15-curl*u*u+.21*spread*u]);
            const a=joint(0),b=joint(.56),end=joint(1);
            path([project([x,y,z]),a,b],'#f6a5b5',unit*.32);
            path([b,end],'#ffc0c6',unit*.22);
            dot(end,unit*.12,'#ffdbd8');
          }
        }
        // Three separately anchored, tapered and feathered gills per side.
        for(let j=0;j<3;j++){
          ctx.globalCompositeOperation=Math.cos(camera.pitch)*Math.cos(camera.yaw)>.08?'source-over':'destination-over';
          const n=4+k*3+j,[x,y,z]=cell(n),seal=skin[anchors[n]];
          const stroke=gills?.[n]||0;
          // The three stalks lag one another. Distal filaments bend more
          // than their base and follow the saved local ventilation amplitude.
          const phase=seconds*(3.21+.12*k)-j*.58+k*.25+.32*Math.sin(seconds*1.6+j+k);
          const sweep=stroke*(Math.sin(phase)+.34*Math.sin(2*phase));
          const x0=hx-1.12+j*.85,y0=hy+s*(2.9+.29*j);
          const dx=-3.52+j*2.02+.20*(x-hx),dy=s*(2.75+(j===1?1.11:.12)+.18*Math.abs(y-hy));
          const gill=(t,side=0)=>{
            const arc=Math.sin(t*Math.PI),lag=stroke*Math.sin(phase-t*1.2);
            const bend=t*t*(1.55*sweep+.82*lag);
            return project([x0+dx*t+side-.37*arc+bend,y0+dy*t-side*dx/dy+s*(.47*lag*t+.27*arc),z*t+hz*(1-t)+.68*t+.7*arc+lag*t]);
          };
          const stem=Array.from({length:13},(_,j)=>gill(j/12));
          path(stem,'#cf426b',unit*.46);
          path(stem,'#ff8a99',unit*.33);
          for(let m=1;m<=13;m++){
            const t=m/15,root=gill(t);
            for(const dir of [-1,1]){
              const v=dir*(.56+.24*seal)*Math.sin(Math.PI*t)**.69*(.93+.13*Math.sin(m*7+j)+.14*sweep);
              const tip=gill(t+.155,v),mid=gill(t+.042,v*.78);
              ctx.beginPath();ctx.moveTo(root.x,root.y);ctx.quadraticCurveTo(mid.x,mid.y,tip.x,tip.y);
              ctx.lineWidth=unit*(.29-.14*t);ctx.strokeStyle=m%2?'#fa6081':'#ff8598';ctx.stroke();
              dot(tip,unit*(.125-.05*t),'#ffadb2');
            }
          }
          path(stem,'#ffb3b8',unit*.11);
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
    const ca=Math.cos(camera.heading||0),sa=Math.sin(camera.heading||0);
    const cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
    const unit=c.scale*scale,D=Math.min(w,height)*2.8,limit=unit*6;
    const sat=x=>Math.min(1,Math.max(0,x));
    const eyes=[-1,1].map((side,k)=>{
      const i=ids[2+k],v=p[i]||h;
      return [1.52+.08*(v[0]-h[0]),side*2.76+.09*(v[1]-h[1]),1.29+.07*(v[2]-h[2]),side];
    });
    const lipHeight=1.09+.06*(jaw[2]-h[2]);
    const left=Math.max(0,Math.floor(c.x-limit)),right=Math.min(w,c.x+limit);
    for(let y=Math.max(0,Math.floor(c.y-limit));y<Math.min(height,c.y+limit);y++){
      const v=(y+.5-c.y)/unit,dy=(height*.5+(pose?.y||0)-y-.5)/D;
      const vy=cp*v,Z=-sp*v,ayRay=cp*dy+sp,tz=cp-sp*dy;
      for(let x=left;x<right;x++){
        const u=(x+.5-c.x)/unit,dx=(w*.5+(pose?.x||0)-x-.5)/D;
        const vx=cy*u-sy*Z,z0=sy*u+cy*Z,axRay=cy*dx-sy*tz,zz=sy*dx+cy*tz;
        const X=ca*vx+sa*vy,Y=ca*vy-sa*vx,tx=ca*axRay+sa*ayRay,ty=ca*ayRay-sa*axRay;
        const ax=3.39,ay=4.64,az=1.87;
        const a=tx*tx/(ax*ax)+ty*ty/(ay*ay)+zz*zz/(az*az);
        const b=X*tx/(ax*ax)+Y*ty/(ay*ay)+z0*zz/(az*az);
        const d=b*b-a*(X*X/(ax*ax)+Y*Y/(ay*ay)+z0*z0/(az*az)-1);
        let t=d>=0?(Math.sqrt(d)-b)/a:-1e5,eye=null;
        for(const e of eyes){
          const rx=X-e[0],ry=Y-e[1],rz=z0-e[2],aa=1+dx*dx+dy*dy;
          const bb=rx*tx+ry*ty+rz*zz,dd=bb*bb-aa*(rx*rx+ry*ry+rz*rz-.49*.49);
          if(dd>=0){const hit=(Math.sqrt(dd)-bb)/aa;if(hit>t){t=hit;eye=e;}}
        }
        if(t< -10)continue;
        const i=4*(x+y*w),px=X+t*tx,py=Y+t*ty,pz=z0+t*zz;
        let nx=eye?(px-eye[0])/.49:px/(ax*ax),ny=eye?(py-eye[1])/.49:py/(ay*ay),nz=eye?(pz-eye[2])/.49:pz/(az*az);
        const norm=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
        nx*=norm;ny*=norm;nz*=norm;
        const rx=nx*ca-ny*sa,ry=nx*sa+ny*ca;
        const sx=cy*rx+sy*nz,sz=-sy*rx+cy*nz,up=cp*ry-sp*sz,front=sp*ry+cp*sz;
        const light=sat(.79*front-.35*sx-.5*up),gloss=sat(.928*front-.18*sx-.325*up);
        let r,g,blue,mix=sat((px+2.4)*.59);
        if(eye){
          // Deep umber eyes with a small moving pupil and soft catchlights.
          const gx=.36+face[1]*.33,gy=eye[3]*.35+face[2]*.33;
          const look=(nx*gx+ny*gy+nz)/Math.sqrt(1+gx*gx+gy*gy);
          const iris=sat((look-.28)*5)*sat((.79-look)*14),shine=gloss**45;
          const fleck=sat(.87*front+.41*sx+.27*up)**135;
          const sparkle=shine*269+fleck*146;
          r=30+41*iris+sparkle;g=18+24*iris+sparkle;blue=32+20*iris+sparkle;mix=1;
        }else{
          const blush=Math.exp(-((px-2.21)**2*4+(Math.abs(py)-2.73)**2*2+(pz-.67)**2*2));
          const edge=(1-sat(front))**2,shine=gloss**18;
          r=238+18*light+18*shine+16*blush;
          g=161+61*light+17*shine-45*blush+13*edge;
          blue=183+37*light+17*shine-22*blush+20*edge;
          const arc=1-(py/1.75)**2;
          if(px>1&&arc>0){
            const seam=pz-lipHeight+.19*arc+.065*open*arc;
            const gap=.045+open*.128*arc;
            const lip=sat(1-Math.abs(Math.abs(seam)-gap)/.17)*sat(arc*6);
            const dark=sat((gap-Math.abs(seam))*unit*.72+.48)*sat(arc*9);
            r+=(211-r)*lip*.4;g+=(111-g)*lip*.42;blue+=(176-blue)*lip*.51;
            const tongue=sat(-seam/gap)*open;
            r+=(103+100*tongue-r)*dark;g+=(42+52*tongue-g)*dark;blue+=(71+53*tongue-blue)*dark;
          }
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
  function waterPose(p,ids,b,t){
    const w=b.water,drive=w[6],swim=w[5]===2;

    if(b.anchors?.length!==21||b.anchors.some(i=>!p[i]))return p;
    const root=p[b.anchors[14]],tip=p[b.anchors[20]];
    if(!root||!tip)return p;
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
      const a=Math.min(1,Math.max(0,(root[0]+6-x)/Math.max(1,root[0]+6-tip[0])));
      const foot=Math.min(1,Math.max(0,(Math.abs(y)-2.1)/4.6))*(x<4?1:0);
      const step=phase+(x< -3?Math.PI:0)+(y>0?Math.PI:0);
      // Gentle head sway, shoulder roll and an increasing caudal wave.
      const u=Math.min(1,Math.max(0,(8-x)/Math.max(1,8-tip[0]+.22*Math.max(0,-tip[0]-9.9))));
      const bend=phase-7.7*u;
      const pulse=.86+.14*Math.cos(phase*2);
      const wave=drive*(.54+.49*u+5.25*u**3)*Math.sin(bend-.19*Math.sin(2*bend))*pulse+
        (w.turn||0)*u*u*4.6;
      const roll=.105*drive*Math.cos(bend);
      const swing=Math.max(0,Math.sin(step)),stance=Math.max(0,-Math.sin(step));
      const sweep=foot*drive;
      // Swing forward, then pull linearly back against the substrate.
      const cycle=step/(2*Math.PI)%1;
      const reach=w.reach===undefined?1.5*Math.cos(step)-.16*Math.cos(3*step):
        w.reach*(cycle<.5?Math.cos(2*Math.PI*cycle):4*cycle-3);
      const streamline=sweep*(1.12+.11*Math.sin(bend));
      out[i]=swim?[x+1.14*Math.abs(wave)*a/5-1.84*streamline-y*roll*.48,
        y+wave-Math.sign(y)*streamline*1.42,z+y*roll+.11*wave]:
        [x-sweep*reach,y+drive*.65*Math.sin(phase-5*u)+Math.sign(y)*sweep*(.33*stance-.59*swing),
          z+sweep*1.24*swing+.48*y*roll];
    }
    return out;
  }
  // Clear, translucent water. Keep ripples on the displaced foot or tail,
  // independent of the camera angle. Nothing here advances the shared clock.
  // Cache the planted aquarium at display resolution. Only light, surface
  // ripples and suspended bubbles need to move between organism frames.
  const aquariums=new WeakMap();
  function aquarium(ctx,w,h){
    const prior=aquariums.get(ctx);
    if(prior?.width===w&&prior.height===h)return prior;
    const tile=root.document?.createElement?.('canvas')||
      (root.OffscreenCanvas?new root.OffscreenCanvas(w,h):new ctx.canvas.constructor(w,h));
    tile.width=w;tile.height=h;
    const c=tile.getContext('2d'),tau=Math.PI*2;
    let seed=73;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const grad=(x,y,x2,y2,...colors)=>{
      const g=c.createLinearGradient(x,y,x2,y2);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
    };
    const oval=(x,y,a,b,color,r=0)=>{
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,r,0,tau);c.fill();
    };
    c.fillStyle=grad(0,0,0,h,'#fcfff9','#e5f6e9','#c2e2d6','#93c2b5','#568c81');
    c.fillRect(0,0,w,h);
    c.fillStyle=grad(0,0,w,0,'#43887760','#fbfff000','#fffdea4a','#fffff000','#43887757');
    c.fillRect(0,0,w,h);
    function grass(x,y,H,n,colors){
      for(let i=0;i<n;i++){
        const len=H*(.3+.7*rand()),dx=(rand()-.5)*len*.86,d=Math.min(w*.036,len*(.04+rand()*.09));
        const a=(rand()-.5)*len*.44,k=x+dx;
        c.fillStyle=grad(x,y,k,y-len,...colors);
        c.beginPath();c.moveTo(x,y);
        c.bezierCurveTo(x+a-d,y-len*.42,k-a-d,y-len*.64,k,y-len);
        c.bezierCurveTo(k-a+d,y-len*.66,x+a+d,y-len*.33,x+d*.46,y);c.fill();
        c.strokeStyle='#ffffcb42';c.lineWidth=.002*w;c.beginPath();c.moveTo(x,y);
        c.bezierCurveTo(x+a,y-len*.4,k-a,y-len*.65,k,y-len);c.stroke();
      }
    }
    for(let i=0;i<26;i++){
      const x=rand()*w;
      grass(x,.84*h,h*(.08+Math.pow(Math.abs(x/w-.5)*2,3)*.65)*(.5+rand()*.5),8,['#538e8275','#a1c89465']);
    }
    c.fillStyle=grad(0,.76*h,0,h,'#afaf8d','#ede2c5','#faebce');
    c.beginPath();c.moveTo(0,.77*h);c.bezierCurveTo(.28*w,.74*h,.36*w,.86*h,.71*w,.79*h);
    c.lineTo(w,.75*h);c.lineTo(w,h);c.lineTo(0,h);c.fill();
    for(let i=0;i<1500;i++){
      const a=rand(),z=rand(),r=(.00045+rand()*.003)*w*(.45+z);
      oval(a*w,(.81+.19*z)*h,r,r*.58,rand()<.5?'#7c603b32':'#fffffff0');
    }
    function stone(x,y,r){
      const a=.53+rand()*.36;
      oval(x,y+r*a*.54,r*1.22,r*.39,'#3c4e4436');
      oval(x,y,r,r*a,grad(x,y-r*a,x+r*.2,y+r*a,...(rand()<.5?['#ebe3ca','#9d9c8a','#666958']:['#b9bfb1','#74827c','#43534d'])),rand()*.48-.24);
      oval(x-r*.16,y-r*a*.56,r*.54,r*.095,'#fffce32e',-.1);
    }
    for(let i=0;i<48;i++){
      const x=rand();stone(x*w,h*(.81+rand()*.08),w*(.005+rand()*.026));
    }
    function stem(x,y,H,lean){
      for(let i=0;i<10;i++){
        const q=i/10,xx=x+lean*q+H*.056*Math.sin(q*6),yy=y-H*q;
        const l=H*(.14-.055*q);
        c.strokeStyle='#497d51';c.lineWidth=w*.004;c.beginPath();c.moveTo(xx,yy);
        c.lineTo(x+lean*(q+.1)+H*.056*Math.sin((q+.1)*6),yy-H*.1);c.stroke();
        for(const side of [-1,1]){
          const angle=-side*(.28+rand()*.75);
          oval(xx+side*l*.54,yy-l*.43,l*.74,l*.32,grad(xx,yy,xx+side*l,yy-l,'#296c56','#86b94f','#dde994'),angle);
        }
      }
    }
    for(const side of [0,1]){
      const at=x=>w*(side?1-x:x),sign=side?-1:1;
      grass(at(.055),h*.88,h*(side?.52:.72),14,['#175645','#3d9566','#b9db63']);
      grass(at(.14),h*.86,h*(side?.29:.4),8,['#306f5b','#9bc950']);
      stem(at(.04),h*.84,h*(side?.51:.34),sign*w*.071);
      stem(at(.13),h*.89,h*.29,sign*w*.058);
      stone(at(.052),h*.855,.091*w);stone(at(.153),h*.88,.051*w);
      for(let i=0;i<13;i++){
        const x=rand()*.31;
        stone(at(x),h*(.89+rand()*.09),w*(.006+rand()*.022));
      }
      grass(at(.02),h*.99,h*.23,10,['#245b43','#9dc64c']);
      grass(at(.193),h*.924,h*.093,7,['#43834f','#c8dd69']);
    }
    for(let i=0;i<11;i++){
      const x=w*(.2+rand()*.94),dx=w*(.02+rand()*.1);
      c.fillStyle=grad(x,0,x-w*.3,h*.86,'#ffffed66','#fffef200');
      c.beginPath();c.moveTo(x,0);c.lineTo(x+dx,0);c.lineTo(x+dx-w*.24,h*.9);c.lineTo(x-w*.35,h*.9);c.fill();
    }
    c.fillStyle=grad(0,0,w,0,'#fff9','#fff0','#fff0','#fff0','#fff0','#fff0','#fff0','#fff0','#fff9');
    c.fillRect(0,0,w,h);
    aquariums.set(ctx,tile);return tile;
  }
  function freshwater(ctx,w,h,t,body,p,project,scale,tap,hello){
    const water=body.water,drive=water[6],phase=stridePhase(water,t),m=Math.min(w,h);
    const anchor=n=>project(p[body.anchors[n]]),unit=scale*anchor(0).scale;
    ctx.save();
    ctx.globalCompositeOperation='destination-over';
    function ring(x,y,r,alpha,flatten=.63){
      if(alpha<=0||r<=0)return;
      ctx.lineWidth=Math.max(.8,m*.003);
      ctx.strokeStyle='rgba(255,255,255,'+alpha+')';
      ctx.beginPath();ctx.ellipse(x,y,r,r*flatten,-.14,0,6.284);ctx.stroke();
      ctx.strokeStyle='rgba(98,125,113,'+alpha*.58+')';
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
    if(hello>=0&&hello<1.24){
      const q=anchor(20);
      const u=hello/1.24;
      splash(q.x,q.y,u,1.45);
      // A short fan of water rises above the tail before the ripples fade.
      const rise=4*u*(1-u);
      ctx.save();ctx.lineCap='round';
      for(let i=-2;i<=2;i++){
        const x=q.x+unit*i*(1.4+u),y=q.y-unit*rise*(6.9-Math.abs(i)*1.5);
        drop(x,y,unit*.46*rise);
        ctx.beginPath();ctx.moveTo(q.x,q.y);
        ctx.quadraticCurveTo(q.x+unit*i*.5,y+unit*2,x,y+unit*.9);
        ctx.lineWidth=unit*.34;ctx.strokeStyle='rgba(255,255,255,'+rise*.92+')';ctx.stroke();
        ctx.lineWidth=unit*.56;ctx.strokeStyle='rgba(114,168,164,'+rise*.36+')';ctx.stroke();
      }
      ctx.restore();
      if(hello>.22){const foot=anchor(11);splash(foot.x,foot.y,hello-.22,.85);}
    }
    if(tap&&t>=tap.t&&t-tap.t<1.05)splash(tap.x*w,tap.y*h,(t-tap.t)/1.05,1);
    if(water[5]===2&&drive&&!(hello>=0&&hello<1.24)){
      const tail=anchor(20),cycle=phase/Math.PI+2;
      splash(tail.x-unit*.8,tail.y,cycle%1,Math.min(1,1.75*drive));
    }
    if(water[5]===1&&drive)for(let j=0;j<4;j++){
      const foot=anchor(10+j),age=(phase/(2*Math.PI)+(j===0||j===3?0:.5))%1;
      if(age<.56)ring(foot.x,foot.y,unit*(.45+age*6),drive*(1-age/.56));
    }
    // Offset soft shadows and refracted sun streaks give depth against a
    // light page without painting an opaque rectangular tank.
    const mid=anchor(14);
    for(const j of [0,14,17]){
      const q=anchor(j),x=(q.x+mid.x)*.5,y=q.y+unit*(1.1+water[2]*1.4),r=unit*(j===17?5:8);
      const shade=ctx.createRadialGradient(x,y,0,x,y,r);
      shade.addColorStop(0,'rgba(89,71,72,.15)');shade.addColorStop(1,'rgba(89,71,72,0)');
      ctx.fillStyle=shade;ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    // Side view through glass. Bubbles rise in two narrow streams.
    for(let i=0;i<23;i++){
      const q=(i*.618+t*(.078+.014*(i%4)))%1;
      const x=w*((i%2?.894:.095)+.032*Math.sin(i*6.71+q*9)+.013*Math.sin(t+i));
      drop(x,h*(.837-.765*q),m*(.0038+.0031*(i%4)));
    }
    const floor=anchor(14),nose=anchor(0);
    ctx.fillStyle='rgba(70,74,54,'+(.14-.09*water[2])+')';
    ctx.beginPath();ctx.ellipse((floor.x+nose.x)*.5,h*(.81+.083*(water.near??.6)),unit*10.6,h*.019,0,0,Math.PI*2);ctx.fill();
    for(let j=0;j<3;j++){
      ctx.beginPath();ctx.moveTo(0,0);
      for(let k=0;k<=60;k++){
        const x=k/60,y=.047+j*.012+.009*Math.sin(x*13+t*1.2+j*.65)+.005*Math.sin(x*26-t);
        ctx.lineTo(w*x,h*y);
      }
      ctx.lineTo(w,0);ctx.closePath();
      ctx.lineWidth=Math.max(1,m*.003);ctx.strokeStyle='#ffffffd4';ctx.stroke();
      ctx.fillStyle=j?'#82c3ad33':'#f7fffa';ctx.fill();
    }
    ctx.drawImage(aquarium(ctx,w,h),0,0);
    ctx.restore();
  }
  // Presentation only. The renderer never writes an emotion or advances a cycle.
  function expression(state,hello=false){
    const l=state.live,w=l.body.water;
    if(w?.[1]<.32||state.energy<.32)return {label:'Low reserves',color:'Amber',rgb:[255,183,62]};
    if(hello)return {label:'Greeting',color:'Coral',rgb:[255,123,93]};
    if(l.fatigue>.34||state.lastAction==='rest'||w?.[5]===0)return {label:'Resting',color:'Lavender',rgb:[164,138,252]};
    if(w?.[5]===2)return {label:'Active swim',color:'Mint',rgb:[93,221,183]};
    return {label:'Exploring',color:'Pink',rgb:[255,157,193]};
  }
  function tint(pixels,rgb){
    for(let i=0;i<pixels.length;i+=4){
      if(!pixels[i+3]||pixels[i]<145)continue;
      const mix=.72*Math.min(1,(pixels[i]-145)/65);
      const light=pixels[i+1]-160;
      for(let c=0;c<3;c++)pixels[i+c]+=(rgb[c]+light*(rgb[c]>200?.43:.96)-pixels[i+c])*mix;
    }
  }
  function greeting(ctx,w,h,head,age,still){
    const size=Math.min(w*.049,h*.064),bw=size*5.05,bh=size*2.28;
    const x=Math.max(bw*.56,Math.min(w-bw*.56,head.x-size*.35));
    const y=head.y<h*.31?head.y+Math.min(w,h)*.23:Math.max(bh*.72,Math.min(h-bh*.76,head.y-Math.min(w,h)*.235));
    ctx.save();ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=still?1:Math.min(1,age*6,(2.8-age)*3);
    ctx.translate(x,y+(still?0:size*.1*Math.sin(age*5)));
    ctx.fillStyle='#ffffff';ctx.shadowColor='rgba(63,41,65,.18)';ctx.shadowBlur=size*.58;ctx.shadowOffsetY=size*.2;
    ctx.beginPath();
    const r=bh/2,b=bw/2-r;
    ctx.arc(b,0,r,-Math.PI/2,Math.PI/2);ctx.lineTo(.28*size,r);
    ctx.lineTo(.08*size,r+.48*size);ctx.lineTo(-.48*size,r);
    ctx.arc(-b,0,r,Math.PI/2,Math.PI*1.5);ctx.closePath();ctx.fill();
    ctx.shadowColor='transparent';ctx.fillStyle='#653957';
    ctx.font='bold '+size+'px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('Hello!',0,0);ctx.restore();
  }
  function draw(canvas,body,camera,xray,pose=null){
    const ctx=canvas.getContext('2d'),B=root.AriMorphogenesis,M=root.AriMechanogenesis;
    const {g,p:base,net,organ}=pose||B.geometry(body);
    const travel=pose?.travel;
    if(travel&&body.water&&!xray&&!pose?.muscles){
      const [lane,lift,near,heading,phase]=travel.pose;
      const motor=body.water.slice();
      motor[2]=lift;motor[6]*=travel.stroke;
      motor.phase=phase*Math.PI*2;motor.turn=travel.turn;motor.near=near;
      motor.reach=travel.reach;
      body={...body,water:motor};
    }
    const water=!xray&&!pose?.muscles&&body.water;
    const p=water?waterPose(base,net.ids,body,pose?.seconds||0):base;
    const w=canvas.width,h=canvas.height,N=w*h;
    const center=[0,1,2].map(k=>{
      const values=net.ids.map(i=>base[i][k]);return (Math.min(...values)+Math.max(...values))/2;
    });
    const radius=Math.max(...net.ids.map(i=>Math.hypot(...base[i].map((v,k)=>v-center[k]))))+1;
    const anatomical=body.axolotl===57&&body.anchors?.length===21;
    if(anatomical)center[0]+=1.15;
    const scale=Math.min(w*(anatomical?.417:.46),h*(anatomical?.64:.75))/radius*(pose?.fit??1);
    // Turn about the dorsal axis, independently of the inspection camera.
    const ca=Math.cos(camera.heading||0),sa=Math.sin(camera.heading||0);
    const rotate=v=>{
      const x=v[0]-center[0],y=v[1]-center[1];
      return [(ca*x-sa*y)*scale,(sa*x+ca*y)*scale,(v[2]-center[2])*scale];
    };
    // Place the planted near foot on the sand, independent of viewport ratio.
    let bedOffset=0;
    if(travel&&water&&body.anchors?.length===21&&camera.zoom===1){
      const [,lift,near]=travel.pose;
      const contact=Math.max(0,1-lift*4);
      if(contact){
        const feet=body.anchors.slice(10,14).filter(i=>base[i]).map(i=>
          root.AriLife3D.orbitPoint(rotate(base[i]),camera,w,h).y);
        if(feet.length)bedOffset=contact*(h*(.807+.083*near)-Math.max(...feet)-scale*1.2-(pose?.y||0));
      }
    }
    if(bedOffset)pose={...pose,y:(pose.y||0)+bedOffset};
    const project=v=>{
      const q=root.AriLife3D.orbitPoint(rotate(v),camera,w,h);
      return {...q,x:q.x+(pose?.x||0),y:q.y+(pose?.y||0)};
    };
    const points=net.ids.map(i=>{
      const q=root.AriLife3D.orbitPoint(rotate(p[i]),camera,w,h);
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
    const fade=anatomical?new Float32Array(size):null,coat=new Float32Array(size),heat=new Float32Array(size),hue=new Float32Array(size);
    const skin=pose?.skin||readSkin(g,body,net.ids);
    const details=body.axolotl===57&&anatomy(ctx,body.anchors,p,organ,skin,project,scale,camera,points,body.gills,body.water,body.digits,base,pose?.tint);
    const leftEdge=new Int32Array(H).fill(W),rightEdge=new Int32Array(H);
    for(const q of points){
      const i=q.i,seal=skin[i],hot=q.k===7?organ.exc[i]||0:0;
      const x=q.x/stride+2,y=q.y/stride+2;
      const [px,py]=p[i];
      const arch=anatomical&&px>5.7&&Math.abs(py)>2.5;
      const toes=anatomical&&px<4&&Math.abs(py)>5.4;
      const mid=anatomical&&px<4&&px> -7&&Math.abs(py)<2;
      const tail=anatomical?Math.max(0,Math.min(1,(-px-8)/11)):0;
      const taper=arch?.38:toes?.57:mid?1.18:tail>0?1-.39*tail:anatomical&&Math.abs(py)>3?.76:1;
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
          if(q.opacity<1)fade[j]+=b*(1-q.opacity);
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
        pixels[m]=203+33*light+19*seal+9*pigment+45*shine+21*rim;
        pixels[m+1]=123+72*light+17*seal-18*pigment+30*shine+24*rim-30*hot;
        pixels[m+2]=158+46*light+13*seal+25*shine+34*rim;
        pixels[m+3]=255*Math.min(1,.5+(density-threshold)*Math.min(10,unit*stride*.45))*(fade?1-sample(fade)/density:1);
      }
    }
    if(anatomical&&details)headSurface(image,body,p,project,scale,camera,pose);
    if(details&&pose?.tint)tint(pixels,pose.tint);
    ctx.putImageData(image,0,0);
    if(details)details(pose?.seconds||0);
    if(water){
      if(anatomical&&body.anchors.every(i=>p[i]))freshwater(ctx,w,h,pose?.seconds||0,body,p,project,scale,pose?.tap,pose?.still?-1:pose?.hello);
      if(details&&pose?.hello>=0&&pose.hello<2.8)greeting(ctx,w,h,project(p[body.anchors[0]]),pose.hello,pose.still);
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
  function liveSurface(canvas,{lab,surface,resetButton,muscles=false}){
    const camera=root.AriLife3D.initialCamera();
    let repaint=null,seconds=0,tap=null,clockStart=0;
    const target=surface||canvas;
    let helloStart=-Infinity,helloPending=!lab&&!muscles,lastHello=false,color=null;
    function greet(){helloPending=true;dirty=true;}
    if(!lab&&!muscles)target.addEventListener?.("ari-hello",greet);
    function ripple(e){
      const box=canvas.getBoundingClientRect();
      if(box.width&&box.height)tap={x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height,t:seconds};
    }
    target.addEventListener?.("pointerdown",ripple,{passive:true});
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
        current.water=b.water;current.face=b.face;current.skin=readSkin(g,b,current.net.ids);
        clockStart=now- Math.max(0,Date.now()-state.updatedAt);
        start=now;finished=false;dirty=true;
      }
      if(helloPending){helloPending=false;helloStart=now;}
      const age=(now-helloStart)/1000,hello=age>=0&&age<2.8;
      if(hello!==lastHello){dirty=true;lastHello=hello;}
      if(!dirty&&now-previous<(b.water?95:80))return;
      if(!reduced)seconds+=Math.max(0,Math.min(.15,(now-previous)/1000));
      if(!dirty&&finished&&(!b.water||reduced||muscles)){
        if(repaint&&!reduced){repaint(seconds);previous=now;}
        return;
      }
      const t=old&&!reduced?Math.min(1,(now-start)/(lab?2600:9500)):1;
      const f=t*t*(3-2*t),blend=(a,b)=>a+(b-a)*f;
      const p=f===1?current.p:current.p.map((v,i)=>old.p[i]?v.map((x,k)=>blend(old.p[i][k],x)):v);
      const pos=k=>blend(old?.organ.h[k]??current.organ.h[k],current.organ.h[k]);
      const follow=Math.max(0,Math.min(1,2-camera.zoom));
      let x=lab?0:width*.14*follow*Math.tanh(pos(0)/3);
      const clearance=blend(old?.water?.[2]??b.water?.[2]??0,b.water?.[2]??0);
      const walking=blend(old?.water?.[5]===1?1:0,b.water?.[5]===1?1:0);
      let y=(lab?0:height*(-.014+.052*follow*Math.tanh(pos(1)/3)))+
        (b.water&&!muscles?height*follow*(.103-.17*clearance+.077*walking):0);
      const skin=f===1?current.skin:current.skin.map((v,i)=>blend(old.skin[i]??v,v));
      const face=current.face?.map((v,i)=>blend(old?.face?.[i]??v,v));
      // Close between successive ingestions while retaining the recorded endpoint.
      if(face&&old?.face?.[6]&&face[6])face[5]*=1-.9*Math.sin(Math.PI*t)**4;
      const targetColor=expression(state,hello).rgb;
      color=!color||reduced?targetColor:color.map((v,k)=>v+.26*(targetColor[k]-v));
      if(hello&&!reduced&&face&&age<.8)face[5]=Math.max(face[5],.65*Math.sin(age*Math.PI*2.5)**2);
      const viewCamera=b.water&&!muscles?{...camera,pitch:camera.pitch+.38}:camera;
      const elapsed=reduced?0:Math.max(0,(now-clockStart)/1000);
      const travel=!muscles&&b.tank&&root.AriMorphogenesis.tankPose(state,elapsed);
      let fit=muscles?(lab?.92:.71):lab?.81:.72;
      if(travel){
        const [lane,lift,near,heading]=travel.pose;
        const r=Math.min(1,height/width*1.55);
        fit=(.455+.113*near)*(1+(1-follow)*.14);
        const span=.98-fit*.95*r;
        travel.reach=Math.min(2.5,span*.099*width/(4*.74*fit*Math.min(.417*width,.64*height)/16));
        x=width*follow*span*(lane-.5);
        y=height*follow*(.195-.43*lift+.045*(near-.5));
        viewCamera.heading=Math.PI*heading;
        viewCamera.yaw+=.36-.11*Math.cos(viewCamera.heading);
        viewCamera.pitch+=.44*(1-lift)+.21*Math.sin(heading*Math.PI);
      }
      repaint=draw(canvas,b,viewCamera,false,{...current,seconds,travel,hello:hello?age:-1,still:reduced,tint:color,tap:reduced?null:tap,face,muscles,skin,p,x,y,fit});
      previous=now;dirty=false;finished=t===1;
      if(finished)old=null;
    }
    return {render,dispose(){target.removeEventListener?.("ari-hello",greet);target.removeEventListener?.("pointerdown",ripple);detach();}};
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
  root.AriUnifiedView=Object.freeze({draw,mount,liveSurface,expression});
})(globalThis);

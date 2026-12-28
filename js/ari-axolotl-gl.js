// R77. Indexed skin and appendages, driven by the shared R72 pose.
// Bundled into the homepage renderer. No independent clock or network I/O.
(function(root){
'use strict';
const vertex=`
precision highp float;
attribute vec3 point,normal;
attribute vec4 material;
uniform vec4 frame,orient,origin;
varying vec3 N,P;
varying vec4 M;
vec3 rotate(vec3 p){
  vec2 q=mat2(orient.x,orient.y,-orient.y,orient.x)*p.xy;
  return vec3(q.x,orient.z*q.y-orient.w*p.z,orient.w*q.y+orient.z*p.z);
}
void main(){
  P=rotate(point-origin.xyz)*origin.w;
  N=rotate(normal);M=material;
  float size=min(frame.x,frame.y),w=clamp(1.-P.z/(size*2.8),.541,1.818);
  vec2 pixel=(P.xy+frame.zw*w)*vec2(2.,-2.)/frame.xy;
  gl_Position=vec4(pixel,-P.z/(size*1.85)*w,w);
}`;
const fragment=`
precision highp float;
varying vec3 N,P;
varying vec4 M;
uniform vec4 tint;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec3 p){
  p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float grain(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec3 a=vec3(1.,0.,0.),b=a.yxz,c=a.yzx;
  return mix(mix(mix(hash(i),hash(i+a),f.x),mix(hash(i+b),hash(i+a+b),f.x),f.y),
    mix(mix(hash(i+c),hash(i+a+c),f.x),mix(hash(i+b+c),hash(i+a+b+c),f.x),f.y),f.z);
}
void main(){
  vec3 n=normalize(N),v=normalize(vec3(-P.xy,1850.-P.z)),l=normalize(vec3(-.36,-.85,.66));
  if(dot(n,v)<0.)n=-n;
  vec3 h=normalize(l+v),q=M.xyz;
  float nl=dot(n,l),nv=sat(dot(n,v)),nh=sat(dot(n,h)),kind=M.w;
  float rim=pow(1.-nv,2.8),alpha=1.;
  float caustic=sin(.035*P.x+.015*P.y+tint.w*.83)+sin(.023*P.y-.012*P.x-tint.w*.52);
  float beam=.16*pow(sat(1.-abs(caustic)*.83),4.);
  float warning=sat((.53-tint.b)*3.5);
  vec3 skin=vec3(.91,.72,.67)+(tint.rgb-vec3(.48,.68,.65))*(.39+.65*warning);
  float freckles=grain(q*4.8),variation=grain(q*1.22);
  float spots=smoothstep(.78,.95,freckles)*smoothstep(.12,.8,variation);
  vec3 base=skin*(.93+.115*variation+.055*freckles)-spots*vec3(.13,.165,.16);
  float thin=.24,rough=.46,ao=1.;
  if(kind<.5){
    float ribs=smoothstep(4.,7.,-q.x)*(1.-smoothstep(14.,17.,-q.x));
    float crease=pow(.5+.5*cos(6.1*q.x-.52*q.z),10.);
    base*=1.-.054*ribs*crease;
    base-=vec3(.005,.055,.038)*smoothstep(2.,4.,abs(q.y))*smoothstep(-4.,.0,q.x);
    ao-=.18*smoothstep(1.7,3.,-q.z)*smoothstep(-3.,1.,q.x);
    base=mix(base,vec3(1.,.79,.68),.24*smoothstep(.1,2.6,-q.z));
    float underarm=min(abs(q.x+4.74),abs(q.x+15.86));
    ao-=.28*exp(-.47*underarm*underarm-.72*(q.z+1.22)*(q.z+1.22))*sat(abs(q.y)-1.52);
    ao-=.14*exp(-.32*(q.x+3.2)*(q.x+3.2))*sat(abs(q.y)-2.);
    vec2 eye=vec2(abs(q.y)-3.04,q.z-.49);
    if(q.x>2.5)ao-=.32*exp(-1.55*dot(eye,eye));
    thin+=.25*smoothstep(20.,34.,-q.x);
  }else if(kind<1.5){
    float r=length(q.xy);
    float ring=smoothstep(.5,.72,r)*(1.-smoothstep(.82,1.,r));
    vec3 eye=vec3(.009,.016,.031)+ring*vec3(.075,.105,.13);
    eye+=vec3(.34,.46,.53)*pow(sat(dot(n,normalize(vec3(.21,-.73,.83)))),14.);
    eye+=vec3(1.,.98,.94)*pow(nh,125.)+.18*pow(sat(dot(n,normalize(vec3(.45,.25,1.)))),210.);
    gl_FragColor=vec4(eye+rim*.11,1.);return;
  }else if(kind<2.5){
    base=mix(skin,vec3(.88,.147,.21),smoothstep(.02,.84,q.y));thin=.83;rough=.54;
  }else if(kind<3.5){
    base=mix(vec3(.65,.059,.126),vec3(1.,.24,.33),q.y);thin=1.;rough=.61;
    alpha=1.-.58*smoothstep(.52,1.,q.y);
  }else if(kind<4.5){
    base=mix(skin,vec3(1.,.55,.48),.42);thin=.57;
  }else if(kind<5.5){
    base=vec3(.17,.022,.029);rough=.82;ao=.72;rim=0.;
  }else if(kind<6.5){
    base=mix(skin,vec3(.95,.63,.57),.25);thin=.64;
    ao=.68+.32*smoothstep(0.,.38,q.y);
  }else if(kind<7.5){
    base=vec3(.235,.086,.068);ao=.71;
  }else{
    base=mix(skin,vec3(.8,.87,.96),q.y*.53);
    alpha=.56-.29*q.y+.25*smoothstep(.91,1.,q.y)+.08*variation;
    thin=1.;rough=.38;
  }
  // GGX specular, Schlick Fresnel and wrapped diffuse with a warm
  // transmission term for a thin, water-lit surface.
  float a2=pow(rough,4.),d=nh*nh*(a2-1.)+1.;
  float D=a2/(3.14159*d*d);
  float k=(rough+1.)*(rough+1.)*.125;
  float F=.032+.979*pow(1.-sat(dot(v,h)),5.);
  float spec=D*F*sat(nl)/(4.*mix(nv,1.,k)*mix(sat(nl),1.,k));
  vec3 light=vec3(.36,.31,.32)+vec3(.72,.77,.82)*sat((nl+.44)/1.44);
  light+=vec3(.19,.095,.075)*thin*(rim+sat(-nl));
  vec3 result=base*(light+beam*sat(nl+.33))*ao+spec+.115*rim;
  gl_FragColor=vec4(sqrt(max(result,vec3(0.))),alpha);
}`;
const {sin,cos,PI,hypot}=Math,TAU=2*PI;
const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
const lerp=(a,b,t)=>add(a,add(b,a,-1),t);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
const cache=new WeakMap();
function init(){
  const surface=document.createElement('canvas');
  const gl=surface.getContext('webgl',{alpha:true,premultipliedAlpha:true,depth:true,antialias:true,preserveDrawingBuffer:false});
  if(!gl||!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT).precision)return null;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const vb=gl.createBuffer(),ib=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  for(const [name,size,offset] of [['point',3,0],['normal',3,12],['material',4,24]]){
    const id=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,size,gl.FLOAT,false,40,offset);
  }
  const locations=['frame','orient','origin','tint'].map(n=>gl.getUniformLocation(program,n));
  const data=new Float32Array(26000*10),idx=new Uint16Array(150000);
  const state={surface,gl,program,vb,ib,locations,data,idx,slow:0};
  surface.addEventListener('webglcontextlost',()=>{state.lost=true;});
  return state;
}
function model(state,body,pose,p,rootFan){
  const {data,idx}=state;
  let count=0,index=0;
  const anchor=i=>p[body.anchors[i]],head=anchor(0),hip=anchor(14),w=body.water;
  const time=pose.still?0:(pose.seconds||0),visit=w.visit||0,drive=w[6],phase=w.phase??TAU*w[4];
  const face=pose.face||body.face||[4,0,0,0,0,0,0],breath=(body.gills?.[4]||0)*(.5+.5*sin(time*2.62))**3;
  const throat=pose.throat||0,soft=w.soft,sway=soft?.sway||0,flex=soft?.flex||0;
  const gaze=face[1]||0,look=face[2]||0,tilt=visit*.089*sin(1.32*time)+.065*gaze;
  const yaw=.074*gaze,raise=.061*look+.024*visit*sin(time*1.74);
  function skull(x,y,z){
    const a=y*cos(tilt)-z*sin(tilt),b=z*cos(tilt)+y*sin(tilt)+raise*x;
    return add(head,[x*cos(yaw)-a*sin(yaw)-.385*b,a*cos(yaw)+x*sin(yaw),b]);
  }
  function put(v,n,x,y,z,k){
    const o=count++*10;
    data[o]=v[0];data[o+1]=v[1];data[o+2]=v[2];
    data[o+3]=n[0];data[o+4]=n[1];data[o+5]=n[2];
    data[o+6]=x;data[o+7]=y;data[o+8]=z;data[o+9]=k;
  }
  function strip(n,wrap=true){
    const b=count-n,a=b-n;
    for(let i=0;i<(wrap?n:n-1);i++){
      const j=(i+1)%n;
      idx[index++]=a+i;idx[index++]=b+i;idx[index++]=a+j;
      idx[index++]=a+j;idx[index++]=b+i;idx[index++]=b+j;
    }
  }
  // Parallel transport keeps the elbow, stalk and digit frames from flipping.
  function tube(path,radii,kind,n=8){
    let ref;
    for(let j=0;j<path.length;j++){
      const t=j/(path.length-1),axis=unit(add(path[Math.min(j+1,path.length-1)],path[Math.max(0,j-1)],-1));
      ref=ref||(Math.abs(axis[2])<.85?[0,0,1]:[1,0,0]);
      const b=unit(cross(axis,ref));ref=cross(b,axis);
      for(let i=0;i<n;i++){
        const u=TAU*i/n,c=cos(u),s=sin(u);
        const normal=[ref[0]*c+b[0]*s,ref[1]*c+b[1]*s,ref[2]*c+b[2]*s];
        put(add(path[j],normal,radii[j]),normal,c,t,s,kind);
      }
      if(j)strip(n);
    }
  }
  const curve=(a,b,c,t)=>lerp(lerp(a,b,t),lerp(b,c,t),t);
  const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
  const knots=seq(6,(_,j)=>lerp(hip,anchor(14+j),1.43));
  knots.push(add(knots[6],unit(add(knots[6],knots[5],-1)),2.25));
  const tail=t=>{
    const i=Math.min(6,Math.floor(t*7)),u=t*7-i;
    const at=k=>knots[Math.min(7,Math.max(0,i+k))];
    return at(0).map((x,j)=>.5*(2*x+u*(at(1)[j]-at(-1)[j]+u*(2*at(-1)[j]-5*x+4*at(1)[j]-at(2)[j]+u*(3*x-at(-1)[j]-3*at(1)[j]+at(2)[j])))));
  };
  const trunk=u=>{
    const a=sin(PI*u);
    return add(lerp(head,hip,u),[a*.28*flex,a*drive*(.64+.81*u)*sin(phase-3.4*u),-a*(.45-.29*visit)]);
  };
  // Continuous rings from muzzle through shoulders, belly, hips and tail.
  const rows=[],segments=48;
  for(let j=0;j<=16;j++){
    const a=.002+(PI/2-.002)*j/16,r=sin(a);
    rows.push([skull(4.61*cos(a),0,-.75*cos(a)**2),5.96*r,3.15*r,4.61*cos(a),1]);
  }
  // Tissue and excitation are sampled on the live anchor set.
  const seals=body.anchors.map(i=>pose.skin[i]||0);
  const heat=body.anchors.map(i=>pose.organ.exc[i]||0);
  const seal=seals[0];
  for(let j=1;j<=32;j++){
    const t=j/32,a=sin(PI*t),neck=Math.exp(-44*t*t);
    const fold=Math.exp(-155*(t-.164)**2)*Math.min(1,t*12);
    const tone=seals[14]*t+seal*(1-t);
    const width=3.02+1.09*a+2.94*neck-.33*t+(breath*.18+.11*tone)*a-.34*fold;
    const height=3.11+.78*a+.04*neck-.59*t+breath*.18*a+.09*seal*a-.23*fold;
    rows.push([trunk(t),width,height,-18*t,neck]);
  }
  for(let j=1;j<=42;j++){
    const t=j/42;
    rows.push([tail(t),2.69*(1-t)**1.56+.012,2.52*(1-t)**1.05+.012,-18-19*t,0]);
  }
  const ringStart=count;
  for(let j=0;j<rows.length;j++){
    const [center,ry,rz,x,k]=rows[j];
    const tangent=add(rows[Math.min(rows.length-1,j+1)][0],rows[Math.max(0,j-1)][0],-1);
    const side=unit([tangent[1],-tangent[0],0]);
    for(let i=0;i<segments;i++){
      const a=i*TAU/segments,y=ry*cos(a),z=rz*sin(a);
      const pos=add(center,lerp([side[0]*y,side[1]*y,z],add(skull(0,y,z),head,-1),k));
      if(z<0&&x>-6&&x<4)pos[2]-=.39*throat*Math.exp(-.17*(x+.92)**2)*(z/rz)**4;
      if(soft&&x>-18){
        const belly=sin(PI*Math.max(0,-x/18)),cheek=Math.max(0,1-Math.abs(x-1)/3);
        pos[1]+=.13*sway*cheek*(y/ry)**2+.14*flex*belly*(y/ry)**2;
        pos[2]+=.16*sway*belly*Math.min(0,z/rz);
      }
      put(pos,[0,0,1],x,y,z,0);
    }
    if(j)strip(segments);
  }
  for(let j=0;j<rows.length;j++)for(let i=0;i<segments;i++){
    const loc=(a,b)=>10*(ringStart+Math.min(rows.length-1,Math.max(0,j+a))*segments+(i+b+segments)%segments);
    const diff=(a,b)=>{
      const x=loc(a,b),y=loc(-a,-b);
      return [data[x]-data[y],data[x+1]-data[y+1],data[x+2]-data[y+2]];
    };
    data.set(unit(cross(diff(1,0),diff(0,1))),loc(0,0)+3);
  }
  // Fit features to the actual curved muzzle, including its dropped tip.
  function muzzle(y,z,depth=0){
    let f=.5;
    for(let j=0;j<5;j++)f=Math.max(0,1-(y/5.96)**2-((z+.75*f)/3.15)**2);
    return skull(4.61*Math.sqrt(f)+depth,y,z);
  }
  const gape=face[5]||0;
  const lip=(u,sign)=>{
    const y=(u-.5)*5.42,arc=sin(PI*u);
    const z=-1.16+.035*y*y+(sign*.054+(sign*.66-.31)*gape*arc)*arc**.48;
    return muzzle(y,z,.052);
  };
  if(gape>.01)for(let row=0;row<=6;row++){
    for(let i=0;i<=36;i++){
      const u=i/36;
      put(lip(u,row/3-1),[1,0,0],u,0,0,5);
    }
    if(row)strip(37,false);
  }
  if(gape<=.01)tube(seq(36,u=>lip(u,0)),seq(36,u=>.008+.066*sin(PI*u)),5);
  else for(const sign of [-1,1]){
    tube(seq(36,u=>lip(u,sign)),seq(36,u=>.007+.045*sin(PI*u)),4);
  }
  for(const s of [-1,1]){
    const center=muzzle(s*3.04,.49,-.19);
    const axis=unit([1,.42*s+.24*gaze,.38+.24*look]);
    const across=unit(cross([0,0,1],axis)),up=cross(axis,across);
    for(let j=0;j<=16;j++){
      const a=PI*j/16;
      for(let i=0;i<28;i++){
        const x=sin(a)*cos(TAU*i/28),y=sin(a)*sin(TAU*i/28);
        const n=add(add(add([0,0,0],axis,cos(a)),across,x),up,y);
        put(add(center,n,.526),n,x,y,cos(a),1);
      }
      if(j)strip(28);
    }
    tube([muzzle(s*1.25,-.35,-.06),muzzle(s*1.25,-.35,.032),muzzle(s*1.25,-.35,.04)],[.1,.088,.004],7);
  }
  for(let leg=0;leg<4;leg++){
    const s=leg<2?-1:1,fore=leg%2,reach=fore*visit,z=pose.rig.limbs[leg];
    const a=add(trunk(fore ? .26 : .89),[0,2.03*s,-.89]),c=anchor(10+leg);
    const [x,y,d]=add(c,a,-1),span=Math.max(.1,hypot(x,y));
    const bend=Math.min(2.49,Math.sqrt(Math.max(0,14.5-(span*span+d*d)*.25)))*(.72+.55*z.limit);
    const side=(fore?-1:1)*s*bend/span;
    const b=add(lerp(a,c,.5),[side*y,-side*x+1.22*s*reach,-.32+.93*reach]);
    const path=seq(16,t=>{
      if(t<.39)return lerp(a,b,2*t);
      if(t>.61)return lerp(b,c,2*t-1);
      return curve(lerp(a,b,.78),b,lerp(b,c,.22),(t-.39)/.22);
    });
    const fin=w[5]===2&&w.fins?.[leg];
    const distal=unit(add(c,path[15],-1));
    if(fin){
      distal[0]-=.69*fin[0];distal[1]+=s*.41*fin[1];distal[2]+=fin[3];
    }
    path.push(add(c,distal,.21),add(c,distal,.32));
    tube(path,[...seq(16,t=>.91-.56*t+.085*(soft?.pull[leg]||0)*sin(PI*t*2)+.082*z.support+.046*heat[10+leg]+.066*cos(4*PI*t)),.29,.09],6,14);
    const num=fore?4:5,start=(leg>>1)*9+(fore?5:0);
    for(let j=0;j<num;j++){
      const f=j/(num-1)-.5,force=(body.digits?.[start+j]||0)%64/63;
      const beat=fin?time*(1.57+.17*leg)+leg*2.4-.72*j:phase+(fore===(leg>>1)?PI:0)-.27*f;
      const swim=w[5]===2;
      const fold=swim?Math.min(1,.22+.68*(fin?fin[0]:drive)+.19*force+.08*sin(beat)):force*Math.max(0,sin(beat));
      const angle=f*(1.91-.87*fold)+(fore ? .44 : -.46)-fold*1.55;
      const len=.84*(fore?[1.67,2.26,2.45,1.89]:[1.44,2,2.5,2.28,1.76])[j];
      const toe=seq(9,t=>{
        const u=1-(1-t)**1.71;
        const arc=angle+(fin?.[3]||0)*u*.91-u*(.38*fold+.15*sin(beat-u)*drive)+.11*sin(beat+u+leg)*drive;
        const base=[len*u*sin(arc)+f*.33,s*(.12+len*u*cos(arc)),-.08-u*(swim ? .72+.41*fold : 1)+.12*force*sin(beat)+.15*sin(PI*u)];
        const fan=.54+2.76*u+.3*sin(PI*u)+.13*force;
        return add(c,lerp(base,[u*.89,s*f*fan,-.08-u*len*(1-.4*f*f+.069*sin(beat))],reach));
      });
      tube(toe,[.196,.178,.162,.147,.136,.117,.105,.094,.071,.032],6,7);
    }
  }
  // Each stalk begins just inside a vertex on the posed cheek. Keep
  // the root fixed while the free end trails the ventilation stroke.
  const fans=[];
  for(let k=0;k<2;k++)for(let j=0;j<3;j++){
    const s=k?1:-1,n=4+3*k+j,row=20-j,col=(12-12*s+s*(3*j-3)+segments)%segments;
    const offset=10*(ringStart+row*segments+col);
    const root=add(data.subarray(offset,offset+3),[0,-s*.21,0]);
    const fan=rootFan(root,s,j,n,time,w,body.gills,seals[n]);
    fans.push(fan);
    tube(seq(14,t=>fan(t)),seq(14,t=>.38*(1-t)**.71+.16*Math.exp(-t*12)+.014),2,10);
  }
  // Keep stalks opaque and include the filaments in the existing fin pass.
  const opaque=index;
  const feather=path=>tube(path,[.081,.069,.05,.029,.008],3,4);
  for(const fan of fans)fan.feathers(feather);

  // A single feathered dorsal sheet grows out of the back and
  // wraps the tail. Draw last with depth testing and alpha blending.
  for(const s of [-1,1]){
    for(let j=0;j<=54;j++){
      const t=j/54,u=s>0?(t-.31)/.69:t;
      const a=u<0?trunk(1+u*1.37):tail(u);
      const height=s>0?4.5*sin(PI*(.13+.87*t))**.72*(1-.51*visit):3.02*(1-t)**.57*(1-.63*visit);
      for(let i=0;i<=5;i++){
        const v=i/5;
        put(add(a,[0,.12*v*sin(phase-5*t)+.72*v*v*t*(soft?.fin||0)*cos(3*t),s*height*v]),[0,1,-.08*s],t*13,v,0,8);
      }
      if(j)strip(6,false);
    }
  }
  if(index>idx.length||count*10>data.length)throw Error('Mesh capacity exceeded');
  return {count,index,opaque,tip:knots[7]};
}
function render(canvas,body,pose,p,camera,center,scale,project,rootFan,bend){
  if(typeof document==='undefined')return null;
  let state=cache.get(canvas);
  try{
    if(state===undefined){state=init();cache.set(canvas,state);}
    if(!state||state.lost||state.slow>=6)return null;
    const {surface,gl,locations,data,idx}=state;
    if(gl.isContextLost())return null;
    const start=performance.now(),w=canvas.width,h=canvas.height;
    if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;}
    const {count,index,opaque,tip}=model(state,body,pose,p,rootFan);
    if(bend)for(let k=0;k<count*10;k+=10)bend(data,k,true);
    const angle=camera.heading||0;
    gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,count*10),gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx.subarray(0,index),gl.DYNAMIC_DRAW);
    gl.uniform4f(locations[0],w,h,pose.x||0,pose.y||0);
    gl.uniform4f(locations[1],cos(angle),sin(angle),cos(camera.pitch),sin(camera.pitch));
    gl.uniform4f(locations[2],...center,scale*camera.zoom);
    gl.uniform4f(locations[3],...pose.tint.map(x=>x/255),pose.seconds);
    gl.drawElements(gl.TRIANGLES,opaque,gl.UNSIGNED_SHORT,0);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawElements(gl.TRIANGLES,index-opaque,gl.UNSIGNED_SHORT,opaque*2);
    gl.disable(gl.BLEND);
    if(gl.isContextLost()||(!state.checked&&gl.getError()!==gl.NO_ERROR))throw Error('WebGL unavailable');
    state.checked=true;
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,w,h);ctx.drawImage(surface,0,0);
    state.slow=performance.now()-start>85?state.slow+1:0;
    // Read the deformed mesh on a tap only. Avoid a GPU readback per frame.
    const hit=(x,y,r)=>{
      const points=[];
      const get=i=>points[i]??(points[i]=project([data[i*10],data[i*10+1],data[i*10+2]],true));
      const edge=(a,b)=>(b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x);
      for(let j=0;j<index;j+=3){
        const a=get(idx[j]),b=get(idx[j+1]),c=get(idx[j+2]);
        if(Math.abs(a.x-x)<=r&&Math.abs(a.y-y)<=r)return true;
        if(x<Math.min(a.x,b.x,c.x)||x>Math.max(a.x,b.x,c.x)||y<Math.min(a.y,b.y,c.y)||y>Math.max(a.y,b.y,c.y))continue;
        const u=edge(a,b),v=edge(b,c),w=edge(c,a);
        if(Math.min(u,v,w)>=0||Math.max(u,v,w)<=0)return true;
      }
      return false;
    };
    return {hit,tip:project(tip)};
  }catch(e){
    if(state)state.lost=true;
    else cache.set(canvas,null);
    return null;
  }
}
function release(canvas){
  const state=cache.get(canvas);
  cache.delete(canvas);
  if(state){
    const {gl,program,vb,ib}=state;
    gl.deleteBuffer(vb);gl.deleteBuffer(ib);gl.deleteProgram(program);
    state.surface.width=state.surface.height=1;
  }
}
root.AriAxolotlGL=Object.freeze({render,release});
})(globalThis);

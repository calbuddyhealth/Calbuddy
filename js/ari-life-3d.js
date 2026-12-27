// True XYZ geometry, rendered as depth-tested shaded cells. Camera is view-only;
// it never changes the account organism, its habitat, or its learned policy.
(function(root){
  "use strict";
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tau=Math.PI*2;
  const palette=[[.4,.6,.8],[.53,.68,.98],[.19,.80,.89],[.54,.36,.90],[.30,.58,.94],[.73,.43,.89],[.91,.79,.48],[.91,.34,.58]];
  const initialCamera=()=>({yaw:-.36,pitch:.30,zoom:1});
  function orbitPoint(p,c,w,h){
    const [x,y,z]=p,cy=Math.cos(c.yaw),sy=Math.sin(c.yaw),cp=Math.cos(c.pitch),sp=Math.sin(c.pitch);
    const xx=cy*x+sy*z,zz=-sy*x+cy*z,yy=cp*y-sp*zz,depth=sp*y+cp*zz;
    const m=Math.min(w,h),d=m*2.8,f=clamp(d/(d-depth*c.zoom),.55,1.85)*c.zoom;
    return {x:w/2+xx*f,y:h/2+yy*f,z:clamp(-depth*c.zoom/(m*1.85),-.95,.95),scale:f};
  }
  // Icosahedral surface sampling: actual contact-constrained radial geometry,
  // sampled at 20 or 80 triangles per deformed cell. No independent visual shape.
  const norm=v=>{const size=Math.hypot(...v);return v.map(x=>x/size);};
  const ico=(()=>{const f=(1+Math.sqrt(5))/2,vertices=[[-1,f,0],[1,f,0],[-1,-f,0],[1,-f,0],[0,-1,f],[0,1,f],[0,-1,-f],[0,1,-f],[f,0,-1],[f,0,1],[-f,0,-1],[-f,0,1]].map(norm);
    const faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
    const fine=vertices.slice(),lookup=new Map(),refined=[];
    const middle=(a,b)=>{const key=Math.min(a,b)+":"+Math.max(a,b);if(!lookup.has(key)){lookup.set(key,fine.length);fine.push(norm(vertices[a].map((v,k)=>v+vertices[b][k])));}return lookup.get(key);};
    for(const [a,b,c] of faces){const ab=middle(a,b),bc=middle(b,c),ca=middle(c,a);refined.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);}
    return [{vertices,faces},{vertices:fine,faces:refined}];
  })();
  const meshCache=new WeakMap();
  function meshGeometry(body,net,g,M){
    if(meshCache.has(body))return meshCache.get(body);
    const template=ico[net.ids.length<=250?1:0],meshes=new Map();
    for(const i of net.ids){const shape=net.shapes[i];if(!shape?.compliance)continue;
      const rr=M.radius(g[i]);meshes.set(i,{vertices:template.vertices.map(v=>{const r=rr*M.radial(shape,...v);return v.map(x=>x*r);}),normals:template.vertices,faces:template.faces});}
    meshCache.set(body,meshes);return meshes;
  }
  function light(normal,c,color){
    const [x,y,z]=normal,cy=Math.cos(c.yaw),sy=Math.sin(c.yaw),cp=Math.cos(c.pitch),sp=Math.sin(c.pitch),a=cy*x+sy*z,b=-sy*x+cy*z,ny=cp*y-sp*b,nz=sp*y+cp*b;
    const l=.40+.60*Math.max(0,(-.4*a-.55*ny+.9*nz)/1.13),shine=.28*Math.pow(Math.max(0,(-.2*a-.35*ny+.94*nz)/1.02),12);
    return color.map((v,i)=>i===3?v:clamp(v*l+shine,0,1));
  }
  function hull(vertices){
    const points=vertices.slice().sort((a,b)=>a.x-b.x||a.y-b.y),cross=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x),half=[];
    for(const q of points){while(half.length>=2&&cross(half.at(-2),half.at(-1),q)<=0)half.pop();half.push(q);}
    const lower=half.slice(0,-1);half.length=0;
    for(const q of points.reverse()){while(half.length>=2&&cross(half.at(-2),half.at(-1),q)<=0)half.pop();half.push(q);}
    return lower.concat(half.slice(0,-1));
  }
  const surfaceCache=new WeakMap(),connectiveCache=new WeakMap(),cerebellumCache=new WeakMap();
  function connectiveLinks(body,O,g,p,net,organ){if(!body.connective)return null;if(!connectiveCache.has(body))connectiveCache.set(body,O.connective.links(g,p,net,organ,O.connective.read(g,body.connective)).links);return connectiveCache.get(body);}
  function surface(body,O,g,net,organ){
    if(!body.skin)return null;
    if(!surfaceCache.has(body))surfaceCache.set(body,O.skin.gates(g,net,organ,O.skin.read(g,body.skin)));
    return surfaceCache.get(body);
  }
  function scene(s,w,h,c,{habitat=false,position=null}={}){
    const M=root.AriMechanogenesis,B=root.AriMorphogenesis,O=root.AriOrganogenesis,{g,p,net,organ}=B.geometry(s.live.body),ids=net.ids,m=Math.min(w,h);
    const shell=surface(s.live.body,O,g,net,organ),connective=connectiveLinks(s.live.body,O,g,p,net,organ);
    if(s.live.body.cerebellum&&!cerebellumCache.has(s.live.body))cerebellumCache.set(s.live.body,O.cerebellum.read(g,s.live.body.cerebellum));const coordination=cerebellumCache.get(s.live.body);
    const center=[0,1,2].map(a=>(Math.min(...ids.map(i=>p[i][a]||0))+Math.max(...ids.map(i=>p[i][a]||0)))/2);
    const radius=Math.max(1,...ids.map(i=>Math.hypot(...[0,1,2].map(a=>(p[i][a]||0)-center[a]))))+1;
    const unit=m*.31/8,scale=Math.min(m*(habitat?.076:.18),m*(habitat?.39:.79)/(2*radius));
    const where=position||[organ.h[0],organ.h[1],organ.h[10]||0],origin=habitat?where.map(v=>v*unit):[0,0,0];
    // Zoom follows Ari, not an arbitrary screen point, so the body stays inspectable near habitat edges.
    const focus=origin.map(v=>v*clamp((c.zoom-1)*.75,0,1));
    const project=p=>orbitPoint(p.map((v,i)=>v-focus[i]),c,w,h);
    const points=[],edges=[],cellPoints=new Map(),meshes=meshGeometry(s.live.body,net,g,M);
    const point=(pos,size,color,kind="cell")=>{const q=project(pos);return {...q,size:size*q.scale,color,kind};};
    const line=(a,b,color)=>edges.push({a:project(a),b:project(b),color});
    if(habitat){
      const corners=[];for(const x of [-8,8])for(const y of [-8,8])for(const z of [-8,8])corners.push([x*unit,y*unit,z*unit]);
      for(let i=0;i<8;i++)for(let j=i+1;j<8;j++)if(corners[i].filter((v,k)=>v!==corners[j][k]).length===1)line(corners[i],corners[j],[.36,.53,.72,.16]);
      if(typeof O.substrateHeight==="function")for(let k=-8;k<=8;k+=4)for(let a=-8;a<8;a+=4){
        const h=(x,y)=>[x*unit,y*unit,O.substrateHeight(x,y)*unit];
        line(h(k,a),h(k,a+4),[.18,.58,.57,.22]);line(h(a,k),h(a+4,k),[.18,.58,.57,.22]);
      }
      const env=s.live.remaining?s.live.challenge:"stable";
      O.patchPositions.forEach((pos,i)=>{const rich=root.AriLifeRuntime.field(s,s.tick,env,i);points.push(point(pos.map(v=>v*unit),unit*(1.3+rich),[.09,.72,.63,.35+.45*rich],"resource"));});
      O.obstacles.forEach(([x,y,r])=>points.push(point([x*unit,y*unit,0],2*r*unit,[.43,.50,.65,.65],"obstacle")));
    }
    const seq=root.AriCommunication?.sequence(s.live.comm)||[],signal=seq[0]||0,signalColors=[null,[.1,.93,.98],[.68,.35,1],[1,.67,.14],[.27,.57,1]];
    for(const i of ids){
      const pos=[0,1,2].map(a=>origin[a]+((p[i][a]||0)-center[a])*scale),k=B.kind(g[i]),quality=B.signal(g[i]),inhibited=s.live.body.remaining&&s.live.body.isolation===k;
      let rgb=palette[k].slice();if(signal)rgb=rgb.map((v,j)=>v*.70+signalColors[signal][j]*.30);
      const trained=coordination?.level[i]>=4?.40*coordination.level[i]/15:0;rgb=rgb.map((v,j)=>v*(1-trained)+[.30,.83,1][j]*trained);
      const coating=.55*(shell?.seal[i]||0);rgb=rgb.map((v,j)=>v*(1-coating)+[.93,.86,.58][j]*coating);
      const q=point(pos,2*M.radius(g[i])*scale,[...rgb,inhibited?.48:.94]),mesh=meshes.get(i);
      if(mesh)q.mesh={vertices:mesh.vertices.map(v=>project(v.map((x,k)=>pos[k]+x*scale))),colors:mesh.normals.map(v=>light(v,c,q.color)),faces:mesh.faces};
      cellPoints.set(i,{...q,pos});points.push(q);
    }
    for(const i of ids)for(const j of net.adj[i])if(j>i){const a=cellPoints.get(i),b=cellPoints.get(j),k=B.kind(g[i]),l=B.kind(g[j]),rgb=k===6&&l===6?[.83,.72,.45]:k===7&&l===7?[.86,.28,.51]:[.45,.57,.86];const junction=Math.min(shell?.seal[i]||0,shell?.seal[j]||0);const attachment=connective?.get(root.AriMechanogenesis.pairKey(i,j))?.values,reinforcement=attachment?Math.max(...attachment):0,mode=attachment?attachment.indexOf(reinforcement):0,tint=[[.88,.79,.51],[.96,.62,.72],[.45,.87,.82]][mode];edges.push({a,b,color:[...rgb.map((v,k)=>(v*(1-junction)+[.89,.76,.42][k]*junction)*(1-reinforcement)+tint[k]*reinforcement),Math.max(.46+.32*junction,.46+.48*reinforcement)]});}
    return {points,edges,origin:project(origin),signal};
  }
  function setupGL(canvas){
    const gl=canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:false});if(!gl)return null;
    const vs="attribute vec3 p;attribute vec4 color;attribute float size;varying vec4 v;void main(){gl_Position=vec4(p,1.0);gl_PointSize=size;v=color;}";
    const fs="precision mediump float;varying vec4 v;uniform bool sphere;void main(){if(!sphere){gl_FragColor=v;return;}vec2 q=gl_PointCoord*2.0-1.0;float r=dot(q,q);if(r>1.0)discard;float z=sqrt(max(0.0,1.0-r));float lit=0.38+0.62*max(0.0,dot(vec3(q,z),normalize(vec3(-0.5,-0.7,1.0))));vec3 rgb=mix(v.rgb*lit,vec3(1.0),pow(max(0.0,dot(vec3(q,z),normalize(vec3(-0.36,-0.42,1.0)))),15.0)*0.72);gl_FragColor=vec4(rgb,v.a);}";
    const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;};
    const program=gl.createProgram(),vert=compile(gl.VERTEX_SHADER,vs),frag=compile(gl.FRAGMENT_SHADER,fs);gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.deleteShader(vert);gl.deleteShader(frag);const b=gl.createBuffer(),attrs=[["p",3,0],["color",4,12],["size",1,28]].map(([name,n,offset])=>[gl.getAttribLocation(program,name),n,offset]),sphere=gl.getUniformLocation(program,"sphere"),sizeRange=gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
    function draw(s,w,h,dpr){
      gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      for(const [i,n,offset] of attrs){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);}
      const push=(a,q,color,size)=>a.push(q.x/w*2-1,1-q.y/h*2,q.z,...color,clamp(size*dpr,sizeRange[0],sizeRange[1]));
      const lines=[];for(const {a,b,color} of s.edges){push(lines,a,color,1);push(lines,b,color,1);}
      gl.uniform1i(sphere,0);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lines),gl.DYNAMIC_DRAW);gl.drawArrays(gl.LINES,0,lines.length/8);
      const triangles=[];for(const p of s.points)if(p.mesh)for(const face of p.mesh.faces)for(const i of face)push(triangles,p.mesh.vertices[i],p.mesh.colors[i],1);
      gl.uniform1i(sphere,0);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(triangles),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,triangles.length/8);
      const vertices=[];for(const p of s.points.slice().sort((a,b)=>b.z-a.z))if(!p.mesh)push(vertices,p,p.color,p.size);
      gl.uniform1i(sphere,1);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);gl.drawArrays(gl.POINTS,0,vertices.length/8);
    }
    return {draw,dispose(){gl.deleteBuffer(b);gl.deleteProgram(program);}};
  }
  // Same XYZ projection and occlusion ordering on a Canvas2D fallback.
  function setup2D(canvas){
    const ctx=canvas.getContext("2d");if(!ctx)return null;
    return {draw(s,w,h,dpr){
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);const css=(c,a=c[3])=>"rgba("+c.slice(0,3).map(v=>Math.round(v*255)).join(",")+","+a+")";
      for(const {a,b,color} of s.edges){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=css(color);ctx.lineWidth=1;ctx.stroke();}
      for(const p of s.points.slice().sort((a,b)=>b.z-a.z)){
        const r=Math.max(.8,p.size/2),g=ctx.createRadialGradient(p.x-r*.30,p.y-r*.35,r*.04,p.x,p.y,r);
        g.addColorStop(0,"rgba(248,254,255,"+p.color[3]+")");g.addColorStop(.34,css(p.color));g.addColorStop(1,css(p.color.map((v,i)=>i<3?v*.58:v)));
        ctx.beginPath();if(p.mesh){const outline=hull(p.mesh.vertices);outline.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();}
        else ctx.arc(p.x,p.y,r,0,tau);ctx.fillStyle=g;ctx.fill();
      }
    },dispose(){}};
  }
  function attachOrbit(surface,camera,onChange=()=>{},resetButton=null){
    const map=new Map(),disposers=[];let dragged=false,suppress=0;
    const add=(el,event,fn,opts)=>{if(!el)return;el.addEventListener(event,fn,opts);disposers.push(()=>el.removeEventListener(event,fn,opts));};
    const reset=()=>{Object.assign(camera,initialCamera());onChange();};
    const distance=()=>{const [a,b]=[...map.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
    add(surface,"pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;if(!map.size)dragged=false;map.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});if(map.size>1)dragged=true;try{surface.setPointerCapture(e.pointerId);}catch{}});
    add(surface,"pointermove",e=>{const p=map.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y,old=distance();map.set(e.pointerId,{...p,x:e.clientX,y:e.clientY});
      if(map.size>1){const next=distance();if(old>2)camera.zoom=clamp(camera.zoom*next/old,.65,3.4);dragged=true;}
      else{if(!dragged&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)>5)dragged=true;if(dragged){camera.yaw=(camera.yaw+dx*.011)%tau;camera.pitch=(camera.pitch+dy*.011)%tau;}}
      if(dragged){e.preventDefault();onChange();}
    },{passive:false});
    const finish=e=>{if(!map.has(e.pointerId))return;map.delete(e.pointerId);if(dragged)suppress=Date.now()+450;};
    add(surface,"pointerup",finish);add(surface,"pointercancel",finish);add(surface,"lostpointercapture",finish);
    // A drag or pinch is camera motion, not an Ari contact or a click.
    add(surface,"click",e=>{if(Date.now()<suppress&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();}},true);
    add(surface,"wheel",e=>{e.preventDefault();camera.zoom=clamp(camera.zoom*Math.exp(-e.deltaY*.0015),.65,3.4);onChange();},{passive:false});
    add(surface,"keydown",e=>{switch(e.key){case "ArrowLeft":camera.yaw-=.15;break;case "ArrowRight":camera.yaw+=.15;break;case "ArrowUp":camera.pitch-=.15;break;case "ArrowDown":camera.pitch+=.15;break;case "+":case "=":camera.zoom=clamp(camera.zoom*1.12,.65,3.4);break;case "-":camera.zoom=clamp(camera.zoom/1.12,.65,3.4);break;case "Home":reset();break;default:return;}e.preventDefault();onChange();});
    add(resetButton,"click",reset);
    return ()=>disposers.forEach(f=>f());
  }
  function mount(canvas,readState,options={}){
    if(!canvas)return ()=>{};
    let renderer=null;
    try{renderer=setupGL(canvas);}catch{const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;}
    if(!renderer)renderer=setup2D(canvas);
    if(!renderer)return ()=>{};
    let frame=0,last=0,dirty=true,disposed=false,displayPos=null,displaySeed=null,contextLost=false;
    const camera=initialCamera(),surface=options.surface||canvas,reduce=root.matchMedia?.("(prefers-reduced-motion: reduce)");
    const detach=options.fixed?()=>{}:attachOrbit(surface,camera,()=>{dirty=true;},options.resetButton);
    const onLost=e=>{e.preventDefault();contextLost=true;},onRestored=()=>{try{renderer=setupGL(canvas);contextLost=!renderer;dirty=true;}catch{contextLost=true;}};
    canvas.addEventListener("webglcontextlost",onLost);canvas.addEventListener("webglcontextrestored",onRestored);
    function render(now){
      if(disposed)return;frame=root.requestAnimationFrame(render);
      if(contextLost||document.hidden||!canvas.clientWidth||!canvas.clientHeight||!canvas.getClientRects().length)return;
      const s=readState();if(!s?.live?.body)return;
      const f=root.AriMorphogenesis.inspect(s.live.body),interval=f.n>500?100:f.n>250?66:33;
      if(!dirty&&now-last<interval)return;
      const dt=Math.min(150,now-last||33);last=now;dirty=false;
      const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(root.devicePixelRatio||1,1.75,1000/Math.max(w,h));
      if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){canvas.width=Math.max(1,Math.floor(w*dpr));canvas.height=Math.max(1,Math.floor(h*dpr));}
      const target=[f.x,f.y,f.z||0];
      if(!displayPos||displaySeed!==s.seed||reduce?.matches||Math.hypot(...target.map((v,i)=>v-displayPos[i]))>1.5)displayPos=target;
      else displayPos=displayPos.map((v,i)=>v+(target[i]-v)*Math.min(1,dt/180));
      displaySeed=s.seed;renderer.draw(scene(s,w,h,camera,{habitat:options.habitat,position:displayPos}),w,h,dpr);
    }
    frame=root.requestAnimationFrame(render);
    return ()=>{disposed=true;root.cancelAnimationFrame(frame);detach();canvas.removeEventListener("webglcontextlost",onLost);canvas.removeEventListener("webglcontextrestored",onRestored);renderer.dispose();};
  }
  root.AriLife3D=Object.freeze({mount,scene,orbitPoint,initialCamera,attachOrbit});
})(globalThis);

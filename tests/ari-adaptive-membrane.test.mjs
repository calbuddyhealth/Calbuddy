import test from "node:test";
import assert from "node:assert/strict";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
import "../js/ari-life-3d.js";
import "../js/ari-lab-report.js";
import P from "../js/ari-body-perception.js";
const M=AriMechanogenesis,B=AriMorphogenesis,O=AriOrganogenesis,L=AriLifeRuntime,V=AriLife3D;
function fixture(){
 const s=L.create("membrane-fixture",0),g=B.decode(s.live.body),p=[],e=[];
 const ids=[220,0,1,2,3,4,5],positions=[[0,0,0],[.75,0,0],[-.75,0,0],[0,.75,0],[0,-.75,0],[0,0,.75],[0,0,-.75]];
 ids.forEach((i,k)=>{g[i]=i===220?15:23;p[i]=positions[k];});
 const b=B.hydrate({...s.live.body,grid:O.legacy(g).map(x=>"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[x]).join(""),mech:M.pack(g,p,e),org:O.pack(g,O.read(g)),births:6});
 return {...s,energy:.95,live:{...s.live,body:b,reserve:.35}};
}
test("isolated cells stay round while crowded contacts produce different directional geometry",()=>{
 const single=L.create("one",0);assert.equal(B.inspect(single.live.body).membrane.deformedCells,0);
 const s=fixture(),b=s.live.body,a=B.geometry(b),round=B.geometry(b,false),f=B.inspect(b),control=B.inspect(b,false);
 assert.ok(f.membrane.deformedCells>0);assert.equal(control.membrane.deformedCells,0);
 assert.deepEqual(a.net.adj,round.net.adj);assert.ok(f.pressure<control.pressure);
 const shape=a.net.shapes[0];assert.ok(shape.compliance>0);assert.notEqual(M.radial(shape,1,0,0),M.radial(shape,-1,0,0));
 assert.ok(a.net.ids.every(i=>a.net.shapes[i].aspect>=1&&a.net.shapes[i].aspect<=1.28/.68+.001));
 console.log("Same centers: pressure adaptive",f.pressure,"round",control.pressure,"deformed",f.membrane.deformedCells,"of",f.n);
});
test("adaptive membranes change physical motion and are not only an animation",()=>{
 const s=fixture(),{g,p,e,net}=B.geometry(s.live.body),noise=(i,j)=>AriLife.noise(s.seed,i,j),c=[.8,.5,.3,.4];
 const active=M.relax(g,p,e,noise,c,.95,false,null,true),round=M.relax(g,p,e,noise,c,.95,false,null,false);
 assert.notDeepEqual(active.p,round.p);assert.equal(M.connected(M.graph(g,active.p)).size,net.ids.length);
 const before=JSON.stringify(s),result=L.organProbe(s);assert.ok(result.some(x=>x.label==="Membrane · pressure"));assert.equal(JSON.stringify(s),before);
 const report=AriLabReport.liveReport(s,"local");assert.equal(report.modelRevision,11);assert.ok(report.physiology.membraneComparison.adaptive.pressure<report.physiology.membraneComparison.round.pressure);
});
test("3D surface mesh and telemetry reflect membrane geometry with no persisted cell data",()=>{
 const s=fixture(),b=s.live.body,original=JSON.stringify(s),c=V.initialCamera(),a=V.scene(s,360,360,c);
 const deformed=a.points.filter(p=>p.mesh);assert.equal(deformed.length,B.inspect(b).membrane.deformedCells);
 assert.ok(deformed.every(p=>p.mesh.vertices.length===42&&p.mesh.faces.length===80&&p.mesh.vertices.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z))));
 c.yaw+=1.4;c.pitch+=.8;const rotated=V.scene(s,360,360,c);
 assert.notDeepEqual(deformed[0].mesh.vertices,rotated.points.find(p=>p.mesh).mesh.vertices);
 assert.equal(JSON.stringify(s),original);assert.deepEqual(L.hydrate(JSON.parse(original),"membrane-fixture",s.updatedAt).live.body,b);
 const view=P.observe(s,null,1000);assert.equal(view.status,"available");assert.equal(view.membrane[0],deformed.length);
});
test("WebGL renderer submits real triangle vertices for deformable membranes",()=>{
 const s=fixture(),draws=[],buffers=[],attrs=new Map();
 const constants={VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,ALIASED_POINT_SIZE_RANGE:5,LINES:6,TRIANGLES:7,POINTS:8};
 const gl=new Proxy(constants,{get(t,k){if(k in t)return t[k];if(k==="getParameter")return ()=>[1,512];if(k==="getShaderParameter"||k==="getProgramParameter")return ()=>true;if(k==="getAttribLocation")return (_,name)=>{if(!attrs.has(name))attrs.set(name,attrs.size);return attrs.get(name);};if(k==="bufferData")return (_,vertices)=>buffers.push(vertices);if(k==="drawArrays")return (mode,start,count)=>draws.push({mode,count});return ()=>({});}});
 const canvas={width:360,height:360,clientWidth:360,clientHeight:360,getContext:()=>gl,getClientRects:()=>[{}],addEventListener(){},removeEventListener(){}};
 const previous=Object.fromEntries(["requestAnimationFrame","cancelAnimationFrame","document"].map(k=>[k,globalThis[k]]));let cb;
 try{
  globalThis.requestAnimationFrame=fn=>(cb=fn,1);globalThis.cancelAnimationFrame=()=>{};globalThis.document={hidden:false};
  const dispose=V.mount(canvas,()=>s);cb(100);
  const triangles=draws.find(d=>d.mode===gl.TRIANGLES);
  assert.ok(triangles.count>0);assert.equal(triangles.count,3*80*B.inspect(s.live.body).membrane.deformedCells);
  assert.ok(buffers.every(b=>b.every(Number.isFinite)));dispose();
 }finally{for(const [k,v] of Object.entries(previous)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
});

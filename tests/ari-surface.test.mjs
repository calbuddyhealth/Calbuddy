import test from 'node:test';
import assert from 'node:assert/strict';
import '../server/ari-shared-gait.js';
import '../js/ari-life-3d.js';
import '../js/ari-unified-view.js';
import '../js/ari-lab-report.js';

function fixture(){
  const s=AriLifeRuntime.create('surface',100),b=s.live.body;
  b.unified=2;b.skinRelease=55;
  const g=AriMorphogenesis.decode(b);
  g[221]=60;g[222]=52;
  const p=[];p[220]=[0,0,0];p[221]=[1,0,0];p[222]=[2,0,0];
  b.grid=AriOrganogenesis.legacy(g).map(v=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[v]).join('');
  b.org=AriOrganogenesis.pack(g,AriOrganogenesis.read(g));
  b.mech=AriMechanogenesis.pack(g,p,[]);
  const skin=AriOrganogenesis.skin.read(g,null);
  for(const i of [220,221,222]){skin.thickness[i]=6;skin.integrity[i]=14;}
  b.skin=AriOrganogenesis.skin.pack(g,skin);
  return s;
}
function canvas(){
  return {clientWidth:320,clientHeight:200,frames:[],getContext(){return this;},
    clearRect(){},addEventListener(){},removeEventListener(){},
    createImageData(w,h){return {data:new Uint8ClampedArray(4*w*h)};},
    putImageData(image){this.frames.push(Buffer.from(image.data));},
    beginPath(){},arc(){},fill(){this.colors.push(this.fillStyle);},colors:[]};
}
for(const lab of [false,true])test('skin on the live '+(lab?'lab':'homepage')+' path follows saved contraction and integrity',()=>{
  const s=fixture(),before=JSON.stringify(s),c=canvas(),v=AriUnifiedView.liveSurface(c,{lab});
  v.render(s,100,false);
  assert.ok(c.frames[0].some(x=>x));
  const next=structuredClone(s),b=next.live.body,{g,p}=AriMorphogenesis.geometry(b);
  next.tick++;p[221]=[.82,.45,0];b.mech=AriMechanogenesis.pack(g,p,[]);
  v.render(next,200,false);
  v.render(next,200+(lab?1300:4750),false);
  v.render(next,11000,false);
  assert.ok(c.frames[0].equals(c.frames[1]));
  assert.ok(!c.frames[1].equals(c.frames[2])&&!c.frames[2].equals(c.frames[3]));
  const bare=structuredClone(next);bare.tick++;delete bare.live.body.skin;
  v.render(bare,12000,true);
  assert.ok(!c.frames[3].equals(c.frames[4]));
  v.render(bare,13000,true);assert.equal(c.frames.length,5);
  assert.equal(JSON.stringify(s),before);
  assert.equal(AriLabReport.liveReport(s,'fixture').releaseRevision,56);
  v.dispose();
});
test('muscle inspection reads contractile roles without altering saved anatomy',()=>{
  const s=fixture(),c=canvas(),before=JSON.stringify(s);
  const v=AriUnifiedView.liveSurface(c,{lab:true,muscles:true});
  v.render(s,100,false);
  assert.equal(c.colors.filter(x=>x.startsWith('rgb(255,')).length,1);
  assert.equal(JSON.stringify(s),before);v.dispose();
});

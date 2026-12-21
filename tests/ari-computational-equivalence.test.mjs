import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,O=AriOrganogenesis,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function fixture(n,shape,seed){
 const len=n>441?1000:441,g=Array(len).fill(0),p=[],e=[],ids=[220,...Array.from({length:len},(_,i)=>i).filter(i=>i!==220)].slice(0,n),w=shape==='volume'?10:Math.ceil(Math.sqrt(n));
 ids.forEach((i,j)=>{g[i]=i===220?15:((j%6)+2)*8+6;const x=j%w-w/2,y=Math.floor(j/w)%w-w/2;p[i]=[M.quant(x*.84),M.quant(y*.84),shape==='volume'?(Math.floor(j/(w*w))-4)*.75:0];e[i]=.2;});
 const o=O.read(g);for(const i of ids){o.nut[i]=.8;o.waste[i]=.06;if(g[i]>>3===6)o.stiff[i]=.7;}
 const b=B.hydrate({...B.seed(),births:n-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,e),org:O.pack(g,o),material:8});
 const s=L.create(seed,0);return L.setHabitat({...s,energy:.9,live:{...s.live,body:b,reserve:.3,fatigue:.08}},true);
}
const scenarios=[
 ['founder',L.create('equivalence-founder',0),40],
 ['active-850',fixture(850,'volume','equivalence-850'),8],
 ['capacity-1000',fixture(1000,'volume','equivalence-1000'),4],
 ['scarcity-and-isolated-muscle',L.isolate(L.challenge(fixture(121,'plane','equivalence-stress'),'scarcity',1),7,2),6],
 ['thinking-and-dormancy',fixture(121,'plane','equivalence-thinking'),6]
];
// Golden states were generated with the unmodified Release 32 engine,
// using exactly these initial conditions and the same full simulation steps.
const golden={
  'founder':'f10d72b1f016efc564a61a2d02f58ef50c184cdc8992d1f018c81e470a7f6b73',
  'active-850':'5c1333f80426f9729e19df2d5edcd792bd7c7e8554437ea84cfc094e97feb750',
  'capacity-1000':'52b907c267f8441198ea2fa738aee99aaf4b1470bd327ddb6a3932cefb8ddeb7',
  'scarcity-and-isolated-muscle':'739d8cbbc923d18482fb910f453b1ff3b89c19be520055cfb57a435b2c3c5aba',
  'thinking-and-dormancy':'81b626241356f16961500a39bf9e46ee0c135396a0e66cfff9b789d9aac9600e',
};
for(const [name,initial,count] of scenarios)test('Release 32 exact saved-state equivalence: '+name,()=>{
 let s=initial;
 for(let i=0;i<count;i++)s=L.step(s,name==='thinking-and-dormancy'?{thinking:i%2===0,dormant:i===3,bioelectric:false,locomotionAdaptive:false}:{bioelectric:false,locomotionAdaptive:false});
 assert.equal(createHash('sha256').update(JSON.stringify(s)).digest('hex'),golden[name]);
 assert.equal(M.connected(B.geometry(s.live.body).net).size,B.inspect(s.live.body).n);
});
test('packed spatial keys preserve exact sorted neighbors, check boundaries and out-of-range fallback',()=>{
 const list=[0,1,2,3,4,5,220],p=[];
 p[0]=[-844.8,0,0];p[1]=[-844.1,0,0];p[2]=[844.7,0,0];p[3]=[845.2,0,0];p[4]=[-1.65,-1.65,0];p[5]=[-1.65,-.39,0];p[220]=[-1.65,-2.9,0];
 const ix=M.spatial(list,p);
 for(const point of p.filter(Boolean))for(const radius of [.3,1.26,1.65,2.1])for(const after of [-1,1,4]){
   const expected=list.filter(i=>i>after&&((p[i][0]-point[0])**2+(p[i][1]-point[1])**2+(p[i][2]-point[2])**2)<=radius*radius);
   assert.deepEqual(ix.query(point,radius,after),expected);
 }
});
test('connectivity-only solver matches the complete contact graph even for disconnected and founder-free bodies',()=>{
 for(const positions of [[[0,0,0],[1,0,0],[2,0,0]],[[0,0,0],[1.27,0,0],[2.54,0,0]],[[0,0,0],[0,1,0],[0,2,0]]]){
   for(const list of [[0,1,220],[0,1,2]]){
    const g=Array(441).fill(0),p=[];list.forEach((i,j)=>{g[i]=15;p[i]=positions[j]});
    const expected=M.connected(M.graph(g,p,false)).size===list.length;
    assert.equal(M.connectedAll(list,p),expected);
    assert.equal(M.connectedAll(list,p,220,M.spatial(list,p)),expected);
   }
 }
});

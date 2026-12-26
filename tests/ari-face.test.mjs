import test from 'node:test';
import assert from 'node:assert/strict';
import {enableFace} from '../server/ari-live-body.js';
import {publicProjection} from '../server/ari-shared-life.js';
import '../js/ari-lab-report.js';
const L=AriLifeRuntime,B=AriMorphogenesis,O=AriOrganogenesis,M=AriMechanogenesis;
function make(){
  const s=L.create('feeding',100),b=s.live.body,g=B.decode(b);
  g[221]=60;g[222]=g[223]=36;
  const p=[];p[220]=[0,0,0];p[221]=[1,0,0];p[222]=[0,-1,0];p[223]=[0,1,0];
  b.grid=O.legacy(g).map(v=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[v]).join('');
  const o=O.read(g);for(const i of M.ids(g))o.nut[i]=.9;
  b.org=O.pack(g,o);b.mech=M.pack(g,p,[]);
  Object.assign(b,{unified:2,axolotl:57,skinRelease:55,anchors:[220,221,222,223,...Array(17).fill(-1)]});
  return enableFace(s);
}
test('each eye detects its own side and loss of sensory input restores the original cues',()=>{
  const b=make().live.body,v=B.geometry(b),cues=[.5,.5,.5,.5];
  const sense=j=>L.vision(b,v,cues.map((_,i)=>+(i===j)),cues);
  assert.ok(sense(1).gaze[4]>sense(1).gaze[3]);
  assert.ok(sense(3).gaze[3]>sense(3).gaze[4]);
  assert.equal(sense(0).gaze[0],0);assert.ok(sense(0).cues[0]>.5);
  b.isolation=4;b.remaining=1;
  assert.deepEqual(sense(0).cues,cues);assert.equal(sense(0).gaze[0],4);
});
test('feeding uses the motor cell, preserves surface capture, and never creates extra energy',()=>{
  const s=make(),b=s.live.body;
  const feed=(v,a=0)=>L.physiology(v,a,.8,'stable',false,5);
  const before=structuredClone(s);delete before.live.body.face;
  const on=feed(s),off=feed(L.isolate(s,7,101));
  assert.ok(on.jaw[1]>0&&on.jaw[1]<=on.harvest);
  assert.ok(on.harvest<=feed(before).harvest);
  assert.equal(off.jaw[1],0);assert.ok(off.harvest>0&&off.harvest<on.harvest);
  assert.equal(feed(s,4).harvest,0);assert.equal(feed(s,4).jaw,undefined);
  assert.equal(enableFace(s),s);
});
test('face telemetry crosses projection, hydration and lab export',()=>{
  const s=make();s.live.body.face=[2,-.5,.2,.6,.5,.45,.01];
  const view=publicProjection(s),saved=L.hydrate(JSON.parse(JSON.stringify(s)),'feeding',100);
  assert.deepEqual(saved.live.body.face,view.live.body.face);
  const r=AriLabReport.liveReport(saved,'test');
  assert.equal(r.releaseRevision,58);assert.equal(r.face.oralIntake,.01);
});

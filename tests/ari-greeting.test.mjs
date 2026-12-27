import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../js/ari-unified-view.js';
const state=()=>({tick:1,energy:.7,live:{comm:{},fatigue:.1,body:{water:[.9,.7,0,0,0,2]}}});
test('color priorities preserve reserve warnings and the shared state',()=>{
 const s=state(),m=AriUnifiedView.expression,before=JSON.stringify(s);
 assert.equal(m(s).color,'Mint');assert.equal(JSON.stringify(s),before);
 s.live.body.water[5]=1;assert.equal(m(s).color,'Pink');
 s.live.fatigue=.6;assert.equal(m(s).color,'Lavender');
 s.live.body.water[1]=.15;assert.equal(m(s).color,'Amber');
});
test('only Ari and keyboard activation focus chat, without speech or automatic messages',()=>{
 const hero=new EventTarget(),s=state();
 hero.setAttribute=()=>{};
 let calls=0,focused=0,hit=false;
 const nodes={ariHero:hero,ariFormCanvas:{},ariInput:{focus(){focused++}},ariApp:{classList:{contains:k=>k==='welcome-mode'}}};
 const ctx={Event,document:{getElementById:k=>nodes[k],querySelectorAll:()=>[]},
 AriUnifiedView:{hitTest:()=>hit},AriLifeRuntime:{},AriCommunication:{sequence:()=>[]},AriSharedLifeSession:{open:()=>({getState:()=>s,respond(){calls++;return false},close(){}})}};
 const source=fs.readFileSync(new URL('../js/ari-life-home.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/ari-hello|speechSynthesis/);
 vm.runInNewContext(source,ctx);
 ctx.AriLifeHome.setup();ctx.AriLifeHome.activate('test');
 const tap=()=>hero.dispatchEvent(Object.assign(new Event('click'),{detail:1}));
 tap();assert.deepEqual([calls,focused],[0,0]);
 hit=true;tap();assert.deepEqual([calls,focused],[1,1]);
 hero.dispatchEvent(new Event('click'));assert.deepEqual([calls,focused],[2,2]);
});

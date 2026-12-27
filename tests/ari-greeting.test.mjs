import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../js/ari-unified-view.js';
const state=()=>({tick:1,energy:.7,live:{comm:{},fatigue:.1,body:{water:[.9,.7,0,0,0,2]}}});
test('color priorities preserve reserve warnings and the shared state',()=>{
 const s=state(),m=AriUnifiedView.expression,before=JSON.stringify(s);
 assert.equal(m(s).color,'Mint');assert.equal(m(s,true).color,'Coral');assert.equal(JSON.stringify(s),before);
 s.live.body.water[5]=1;assert.equal(m(s).color,'Pink');
 s.live.fatigue=.6;assert.equal(m(s).color,'Lavender');
 s.live.body.water[1]=.15;assert.equal(m(s,true).color,'Amber');
});
test('hello keeps contact, waits for opt-in and refuses remote speech',()=>{
 const hero=new EventTarget(),voice=Object.assign(new EventTarget(),{setAttribute(){}}),s=state();
 hero.setAttribute=()=>{};
 let calls=0,hello=0,spoken=0,local=true;
 hero.addEventListener('ari-hello',()=>hello++);
 const nodes={ariHero:hero,ariHelloVoice:voice,ariApp:{classList:{contains:k=>k==='welcome-mode'}}};
 const ctx={Event,document:{getElementById:k=>nodes[k],querySelectorAll:()=>[]},
 AriLifeRuntime:{},AriCommunication:{sequence:()=>[]},AriSharedLifeSession:{open:()=>({getState:()=>s,respond(){calls++;return false},close(){}})},
 SpeechSynthesisUtterance:class{},speechSynthesis:{getVoices:()=>[{lang:'en-US',localService:local}],speak(){spoken++}}};
 vm.runInNewContext(fs.readFileSync(new URL('../js/ari-life-home.js',import.meta.url),'utf8'),ctx);
 ctx.AriLifeHome.setup();ctx.AriLifeHome.activate('test');
 hero.dispatchEvent(new Event('click'));assert.deepEqual([calls,hello,spoken],[1,1,0]);
 voice.dispatchEvent(new Event('click'));assert.equal(spoken,1);
 voice.dispatchEvent(new Event('click'));local=false;voice.dispatchEvent(new Event('click'));assert.equal(spoken,1);
});

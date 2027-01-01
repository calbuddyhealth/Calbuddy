import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const home=read('home.html'),life=read('ari-life.html');
function surface(html){
  const doc=new EventTarget(), visibility=new Set(['welcome-mode']);
  const nodes=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([,id])=>
    [id,Object.assign(new EventTarget(),{dataset:{},setAttribute(){},matches(){return false},focus(){doc.activeElement=this;}})]));
  nodes.ariApp.classList={toggle:(k,on)=>on?visibility.add(k):visibility.delete(k),contains:k=>visibility.has(k),add:k=>visibility.add(k),remove:k=>visibility.delete(k)};
  doc.getElementById=id=>nodes[id];doc.querySelectorAll=()=>[];
  const env={document:doc,Event,window:new EventTarget()};
  return {env,doc,nodes,visibility};
}
test('Home offers Ari Life after Goals, without an organism or renderer',()=>{
  assert.match(home,/href="goals.html".*\n<a href="ari-life.html" class="ari-nav-link nav-life">/);
  assert.doesNotMatch(home,/ariHero|ariFormCanvas|ariThinkingSequence|ari-home-view|ari-life-3d|ariInteractToggle/);
  assert.match(life,/href="home.html"/);
  assert.doesNotMatch(life,/ariInput|Chat with Ari|Tap Ari|src="js\/home\.js/);
});
test('Home keeps Nutrition and Training above the avatar without a BMI readout',()=>{
  const nav=home.split('<nav class="ari-home-quick-actions"')[1].split('</nav>')[0];
  assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),
    ['nutrition.html#manualEntrySection','ari-training.html']);
  assert.doesNotMatch(home,/Edit build|\bBMI\b/i);
  assert.doesNotMatch(home,/ari-fitness-avatar|fitnessAvatar/);
  assert.match(read('assets/css/home-pearl.css'),/quick-actions \{\s*top:calc\(var\(--ari-header-top\) \+ var\(--ari-header-height\)/);
});
test('First focus opens chat directly and keeps the draft through keyboard changes',()=>{
  const {env,nodes,visibility}=surface(home);
  assert(!nodes.askAri && !nodes.closeComposer);
  assert.match(home,/id="ariSendBtn".*onclick="sendAriMessage\(\)"/);
  assert.match(read('assets/css/home-pearl.css'),/\.ari-bottom-input \{display:flex/);
  vm.runInNewContext(read('js/home.js')+'\nsetupAriKeyboardStability()',env);
  assert(visibility.has('welcome-mode'));
  nodes.ariInput.dispatchEvent(new Event('focus'));
  assert(!visibility.has('welcome-mode'));
  assert(visibility.has('conversation-mode'));
  assert.equal(vm.runInNewContext('ariConversationStarted',env),false);
  assert.equal(vm.runInNewContext('ariChatHistory.length',env),0);
  nodes.ariInput.value='draft';
  nodes.ariInput.dispatchEvent(new Event('blur'));
  assert(visibility.has('conversation-mode'));
  nodes.ariInput.dispatchEvent(new Event('focus'));
  assert(visibility.has('ari-keyboard-mode'));
  nodes.ariInput.dispatchEvent(new Event('blur'));
  assert(!visibility.has('ari-keyboard-mode'));
  assert.equal(nodes.ariInput.value,'draft');
  vm.runInNewContext('enterAriConversationMode();applyAriAfterResponseEmotion()',Object.assign(env,{clearTimeout(){},setTimeout(){}}));
  assert(visibility.has('conversation-mode'));
  assert(!visibility.has('welcome-mode'));
  assert.equal(nodes.ariApp.dataset.reaction,'reply');
});
test('Ari Life opens the authorized shared session, keeps controls, and never chats on tap',async()=>{
  const {env,nodes,visibility}=surface(life);
  let opened=0,mounted=0;
  Object.assign(env,{AriLifeRuntime:{},AriCommunication:{},AriForm:{mount(){mounted++;}},
    AriSharedLifeSession:{open(id){assert.equal(id,'signed-in');opened++;return {getState:()=>null};}},
    requireAuth:async()=>({user:{id:'signed-in'}})});
  env.window=env;
  vm.runInNewContext(read('js/ari-life-home.js'),env);
  await vm.runInNewContext(read('js/ari-life-page.js'),env);
  assert.equal(opened,1);assert.equal(mounted,1);
  nodes.ariHero.dispatchEvent(new Event('click'));
  assert(!visibility.has('prompt-open'));
  nodes.ariInteractToggle.dispatchEvent(new Event('click'));
  assert.equal(nodes.ariInteractPanel.hidden,false);
  nodes.ariFormSwitch.dispatchEvent(new Event('click'));
  assert.equal(nodes.ariHeroCanvas.hidden,false);
});
test('no shared session starts without a signed-in account',async()=>{
  const {env}=surface(life);
  let started=false;
  env.requireAuth=async()=>null;
  env.window.AriLifeHome={setup(){started=true;}};
  await vm.runInNewContext(read('js/ari-life-page.js'),env);
  assert.equal(started,false);
});
test('Original Ari reacts without a profile or chat request and clears thinking on stop',()=>{
  const {env,nodes,visibility}=surface(home);
  const timers=new Map();
  env.clearTimeout=id=>timers.delete(id);
  env.setTimeout=(fn,ms)=>{timers.set(ms,fn);return ms;};
  nodes.ariPortrait.querySelector=()=>({complete:true,naturalWidth:768});
  nodes.ariThinkingBackdrop.classList={add(){},remove(){}};
  const run=code=>vm.runInNewContext(code,env);
  run(read('js/home.js')+'\nsetupAriPortrait()');
  assert(visibility.has('blink-ready'));
  const state=()=>nodes.ariApp.dataset.reaction;
  nodes.ariPortrait.dispatchEvent(new Event('click'));
  assert.equal(state(),'hello');
  run('startAriThinkingSequence()');
  assert.equal(state(),'thinking');
  assert.equal(timers.size,0);
  run('finishAriThinkingSequence()');
  assert.equal(state(),'idle');
  run('startAriThinkingSequence();finishAriThinkingSequence();applyAriAfterResponseEmotion();finishAriThinkingSequence()');
  assert.equal(state(),'reply');
  timers.get(1700)();
  assert.equal(state(),'idle');
  assert.match(read('assets/css/home-pearl.css'),/prefers-reduced-motion:no-preference\)\{\s*\.blink-ready/);
  assert.equal(home.match(/ari-open.webp/g).length,2);
});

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

function motionHarness(){
  const {env,doc,nodes}=surface(home);
  const stage=new Set(), timers=new Map();
  const pref=Object.assign(new EventTarget(),{matches:false});
  let seq=0,now=0;
  function classes(set=new Set()){
    return {add:(...ks)=>ks.forEach(k=>set.add(k)),remove:(...ks)=>ks.forEach(k=>set.delete(k)),
      toggle:(k,on=!set.has(k))=>on?set.add(k):set.delete(k)};
  }
  nodes.ariThinkingBackdrop.classList=classes(stage);
  nodes.ariThinkingStatus.classList=classes();
  nodes.ariSendBtn.classList=classes();
  doc.querySelector=()=>null;
  env.window.matchMedia=()=>pref;
  env.clearTimeout=id=>timers.delete(id);
  env.setTimeout=(fn,delay)=>{timers.set(++seq,{fn,at:now+delay});return seq};
  function advance(ms){
    const end=now+ms;
    for(;;){
      const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if(!next || next[1].at>end)break;
      now=next[1].at;timers.delete(next[0]);next[1].fn();
    }
    now=end;
  }
  const run=code=>vm.runInNewContext(code,env);
  run(read('js/home.js')+'\nsetupThinkingMotion();enterAriConversationMode();setAriComposerThinking(true)');
  return {advance,run,stage,timers,nodes,pref,doc};
}
test('Quick reply cancels reveal and does not hold the answer',()=>{
  const {run,advance,stage,timers,nodes}=motionHarness();
  advance(190);
  assert(!stage.has('in-view'));
  run('finishAriThinkingSequence();applyAriAfterResponseEmotion();setAriComposerThinking(false)');
  assert.equal(nodes.ariApp.dataset.reaction,'reply');
  assert(!nodes.ariInput.disabled);
  advance(10000);
  assert.equal(stage.size,0);
  assert.equal(timers.size,0);
});
test('Long wait varies gaze, retries preserve timing, Stop restores the composer',()=>{
  const {run,advance,stage,timers,nodes}=motionHarness();
  advance(200);
  run('setAriComposerThinking(true)');
  advance(20);
  assert(stage.has('in-view'));
  advance(850);
  assert(stage.has('looking-up'));
  let blink=false;
  for(let i=0;i<1200;i++){
    advance(50);
    blink ||= stage.has('eyes-shut');
    assert(timers.size<=3);
  }
  assert(blink);
  nodes.ariSendBtn.onclick();
  assert(!nodes.ariInput.disabled);
  assert.equal(nodes.ariSendBtn.textContent,'SEND');
  assert.equal(timers.size,0);
  assert.equal(stage.size,0);
});
test('Backgrounding pauses work, reduced motion keeps the still, errors clear it',()=>{
  const {run,advance,stage,timers,doc,pref}=motionHarness();
  advance(5000);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(timers.size,0);
  assert(!stage.has('in-view'));
  pref.matches=true;doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  advance(30000);
  assert(stage.has('in-view'));
  assert.equal(timers.size,0);
  pref.matches=false;pref.dispatchEvent(new Event('change'));
  advance(250);
  assert.equal(timers.size,2);
  run('finishAriThinkingSequence();setAriComposerThinking(false)');
  assert.equal(timers.size,0);
  assert.equal(stage.size,0);
});
test('Thinking uses the original irises and independently timed hand joints',()=>{
  const css=read('assets/css/home-pearl.css');
  assert.match(css,/\.ari-glance\s*\{[^}]*ari-gesture\.webp"\) 0 0\/100% 120%/);
  assert.match(css,/\.looking-up \.ari-glance\s*\{\s*transform:translate\([^)]*\)\s*\}/);
  assert.doesNotMatch(home+css,/ari-motion\.webp/);
  const sheet=fs.readFileSync(new URL('../assets/ari/ari-gesture.webp',import.meta.url));
  assert.equal(sheet.toString('ascii',8,12),'WEBP');
  assert.equal(sheet.readUIntLE(24,3)+1,600);
  assert.equal(sheet.readUIntLE(27,3)+1,1080);
  const joints=[...css.matchAll(/\.ari-(index|palm|curl) \{--x:(\d+);--y:(\d+);--w:(\d+);--h:(\d+);--u:(\d+);--v:(\d+)/g)];
  assert.equal(joints.length,3);
  for(const [,name,x,y,w,h,u,v] of joints){
    assert(home.includes('class="ari-'+name+'"'));
    assert(+x + +w<=600 && +y + +h<=900 && +u + +w<=600 && +v + +h<=1080);
  }
  for(const name of ['ariWristRest','ariChinTouch','ariFingerFlex']){
    assert(css.includes('animation:'+name));
    assert(css.includes('@keyframes '+name));
  }
});

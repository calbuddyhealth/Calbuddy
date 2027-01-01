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
  nodes.ariApp.classList={contains:k=>visibility.has(k),add:k=>visibility.add(k),remove:k=>visibility.delete(k)};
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
test('independent Ask Ari opens and closes without losing a draft',()=>{
  const {env,doc,nodes,visibility}=surface(home);
  vm.runInNewContext(read('js/home.js')+'\nsetupHomeChatEntry()',env);
  nodes.ariInput.value='draft';
  nodes.askAri.dispatchEvent(new Event('click'));
  assert(visibility.has('prompt-open'));assert.equal(doc.activeElement,nodes.ariInput);
  nodes.closeComposer.dispatchEvent(new Event('click'));assert(!visibility.has('prompt-open'));
  nodes.askAri.dispatchEvent(new Event('click'));
  doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
  assert(!visibility.has('prompt-open'));assert.equal(nodes.ariInput.value,'draft');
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

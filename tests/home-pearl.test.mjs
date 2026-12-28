import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('pearl prompt opens on a hit, closes by button or Escape, and preserves a draft',()=>{
 const tags=new Set(['welcome-mode']);
 const hero=Object.assign(new EventTarget(),{focus(){},setAttribute(){}});
 const doc=new EventTarget();
 let hit=false,focus=0;
 const nodes={ariApp:{classList:{contains:k=>tags.has(k),add:k=>tags.add(k),remove:k=>tags.delete(k)}},
  ariHero:hero,ariFormCanvas:{},closeComposer:new EventTarget(),
  ariInput:{value:'draft',focus(){assert(tags.has('prompt-open'));focus++}}};
 doc.getElementById=id=>nodes[id];
 doc.querySelectorAll=()=>[];
 const env={document:doc,Event,AriLifeRuntime:{},AriSharedLifeSession:{},AriCommunication:{},AriUnifiedView:{hitTest:()=>hit}};
 vm.runInNewContext(fs.readFileSync(new URL('../js/ari-life-home.js',import.meta.url),'utf8'),env);
 env.AriLifeHome.setup();
 const tap=()=>hero.dispatchEvent(Object.assign(new Event('click'),{detail:1}));
 tap();assert(!tags.has('prompt-open'));
 hit=true;tap();assert.equal(focus,1);
 nodes.closeComposer.dispatchEvent(new Event('click'));assert(!tags.has('prompt-open'));
 hero.dispatchEvent(new Event('click'));assert.equal(focus,2);
 doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
 assert(!tags.has('prompt-open'));assert.equal(nodes.ariInput.value,'draft');
});

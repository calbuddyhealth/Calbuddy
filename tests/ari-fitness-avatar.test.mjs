import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const src=read('js/ari-fitness-avatar.js'),env={};
vm.runInNewContext(src,env);
const A=env.AriFitnessAvatar;
const user={id:'u',sex:'female',height_in:70,weight_lbs:200};
test('only current profile measurements drive the avatar',()=>{
  assert.equal(A.build(user).bmi.toFixed(1),'28.7');
  assert.deepEqual(A.build(user),A.build({...user,target_weight_lbs:130,goal_weight:140,goal:'lose',daily_calorie_goal:3000}));
  assert.equal(A.build({...user,weight_lbs:null,target_weight_lbs:180}),null);
  assert.equal(A.build({...user,sex:null}),null);
  assert.equal(A.build({...user,height_in:0}),null);
  assert(A.build(user).defaults);
});
test('both models respond to frame and muscle across current BMI samples; sprite stays in bounds',()=>{
  for(const sex of ['male','female'])for(const bmi of [17,21,24,26,29,32,35,42]){
    const variants=new Set();
    for(const avatar_frame of ['small','medium','large'])for(const avatar_muscularity of ['low','average','high']){
      const model=A.build({...user,sex,avatar_frame,avatar_muscularity,weight_lbs:bmi*4900/703});
      assert(!model.defaults);
      variants.add([model.sex,A.widthAt(model,.5),A.widthAt(model,.78)].join());
      let rows=0;
      A.draw({getContext:()=>({drawImage(img,x,y,w,h,dx,dy,dw,dh){
        assert(x>=0&&x+w<=1024&&y>=40&&y+h<=760);
        assert(sex==='female'?x+w<500:x>490);
        assert(dx>=0&&dx+dw<=620&&dh===1);rows++;
      }})},{},model);
      assert.equal(rows,model.height);
    }
    assert.equal(variants.size,9);
  }
});
test('sign-out and late responses never display another account’s build',()=>{
  let image,draws=0;
  const nodes={fitnessIntro:{classList:{add(){},remove(){}}},buildLabel:{},fitnessAvatar:{hidden:true,removeAttribute(){},setAttribute(){},getContext:()=>({drawImage(){draws++}})}};
  const scope={Image:class{constructor(){image=this}},document:{getElementById:id=>nodes[id]}};
  vm.runInNewContext(src,scope);
  const a=scope.AriFitnessAvatar,ctx={profile:user,userId:'u'};
  a.bind('u');a.render(ctx);a.bind('v');image.onload();
  assert.equal(draws,0);a.render(ctx);assert(nodes.fitnessAvatar.hidden);
  a.bind('u');a.render(ctx);image.onload();
  assert(!nodes.fitnessAvatar.hidden);assert.equal(draws,674);
  a.render(ctx);assert.equal(draws,674);
  a.bind(null);assert(nodes.fitnessAvatar.hidden);
});
test('My Goals round trip keeps build inputs separate from targets and nutrition',async()=>{
  const elements={},fields=new Map();
  const node=id=>elements[id]??={value:'',dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},setAttribute(){}};
  let profile={...user,avatar_tone:3,avatar_frame:'large',avatar_muscularity:'high',age:32,target_weight_lbs:145,activity_level:1.55};
  const table={select(){return this},eq(){return this},maybeSingle:async()=>({data:profile}),upsert:async p=>{profile=p;return {}}};
  const scope={document:{addEventListener(){},getElementById:node,querySelectorAll:()=>[]},localStorage:{getItem:k=>fields.get(k)??null,setItem:(k,v)=>fields.set(k,v),removeItem:k=>fields.delete(k)},getCurrentUser:async()=>({id:'u'}),window:{calbuddySupabase:{from:()=>table}},console};
  vm.runInNewContext(read('js/goals.js'),scope);
  await scope.loadSavedGoals();
  assert.equal(node('avatarFrame').value,'large');
  assert.equal(node('avatarMuscularity').value,'high');
  const before=scope.calculateGoals();
  node('avatarFrame').value='small';node('avatarMuscularity').value='average';
  const after=scope.calculateGoals();
  delete before.nutritionTargets.calculatedAt;delete after.nutritionTargets.calculatedAt;
  assert.deepEqual(after,before);
  vm.runInNewContext('isLoadingGoals=false',scope);
  await scope.persistGoals();
  assert.equal(profile.avatar_frame,'small');assert.equal(profile.avatar_muscularity,'average');
  assert.equal(profile.weight_lbs,200);assert.equal(profile.target_weight_lbs,145);
  assert.equal(profile.avatar_tone,3);assert.ok(!('ethnicity' in profile));
});
test('six tone options affect the skin region independently of ethnicity and measurements',()=>{
  for (const sex of ['female','male']){
    const results=[];
    for(let tone=0;tone<=6;tone++){
      const model=A.build({...user,sex,avatar_tone:tone});
      assert.deepEqual(model,A.build({...user,sex,avatar_tone:tone,ethnicity:'test description'}));
      const data=new Uint8ClampedArray(620*model.height*4);
      const skin=(Math.round(.28*model.height)*620+310)*4;
      const fabric=(Math.round(.59*model.height)*620+310)*4;
      for(const i of [skin,fabric])data.set([193,148,130,255],i);
      A.tint(data,tone,model);
      assert.deepEqual([...data.slice(fabric,fabric+4)],[193,148,130,255]);
      results.push(data[skin]);
    }
    assert.equal(new Set(results).size,7);
  }
});
test('self-description requires explicit save and supports clearing independently',async()=>{
  const fields={},writes=[];
  const table={upsert:async record=>{writes.push(record);return {}},delete:()=>({eq:async(k,v)=>{writes.push([k,v]);return {}}})};
  const scope={document:{addEventListener(){},getElementById:id=>fields[id]??={}},window:{calbuddySupabase:{from(name){assert.equal(name,'ari_identity_preferences');return table}}}};
  vm.runInNewContext(read('js/goals.js'),scope);
  scope.setupIdentity('owner','prior');
  assert.equal(fields.ethnicity.value,'prior');
  fields.ethnicity.value='  test description  ';
  assert.equal(writes.length,0);
  await fields.saveEthnicity.onclick();
  assert.equal(writes[0].ethnicity,'test description');
  assert.equal(writes[0].user_id,'owner');
  await fields.clearEthnicity.onclick();
  assert.deepEqual(writes[1],['user_id','owner']);
  assert.equal(fields.ethnicity.value,'');
});

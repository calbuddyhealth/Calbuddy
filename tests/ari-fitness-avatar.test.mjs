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
      variants.add([model.index,A.widthAt(model,.24),A.widthAt(model,.405)].join());
      let rows=0;
      A.draw({getContext:()=>({drawImage(img,x,y,w,h,dx,dy,dw,dh){
        assert(x>=0&&x+w<=1254&&y>260&&y+h<=1254);
        assert(sex==='female'?y<739:y>=739);
        assert(dx>=0&&dx+dw<=264&&dh===1);rows++;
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
  assert(!nodes.fitnessAvatar.hidden);assert.equal(draws,476);
  a.render(ctx);assert.equal(draws,476);
  a.bind(null);assert(nodes.fitnessAvatar.hidden);
});
test('My Goals round trip keeps build inputs separate from targets and nutrition',async()=>{
  const elements={},fields=new Map();
  const node=id=>elements[id]??={value:'',dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},setAttribute(){}};
  let profile={...user,avatar_frame:'large',avatar_muscularity:'high',age:32,target_weight_lbs:145,activity_level:1.55};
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
});

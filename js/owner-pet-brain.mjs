function clamp(x,min,max){return Math.max(min,Math.min(max,x));}

function unit(seed,index){let x=Math.imul((seed+Math.imul(index+1,0x9e3779b9))|0,0x85ebca6b);x^=x>>>13;x=Math.imul(x,0xc2b2ae35);return ((x^(x>>>16))>>>0)/4294967296;}

function validBrain(b){return b?.version===1&&Array.isArray(b.weights)&&b.weights.length===30&&b.weights.every(x=>Number.isFinite(x)&&Math.abs(x)<=3)&&Array.isArray(b.genome)&&b.genome.length===6&&b.genome.every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&Number.isSafeInteger(b.steps)&&b.steps>=0;}

function createBrain(seed){return {version:1,weights:Array.from({length:30},(_,i)=>(unit(seed,i)-.5)*.6),genome:Array.from({length:6},(_,i)=>.2+.6*unit(seed,i+40)),steps:0};}

function hidden(pet,now){const age=Math.max(0,(now-Date.parse(pet.born_at))/86400000),b=validBrain(pet.brain)?pet.brain:createBrain(pet.seed);const inputs=[1,Math.tanh(age/30),Math.tanh(pet.interactions/15),Math.tanh(pet.mutations/10),b.genome[0]];return Array.from({length:6},(_,j)=>Math.tanh(inputs.reduce((s,x,i)=>s+x*(unit(pet.seed,80+j*5+i)*2-1),0)));}

function policy(pet,now){const b=validBrain(pet.brain)?pet.brain:createBrain(pet.seed),h=hidden(pet,now);const logits=Array.from({length:5},(_,k)=>h.reduce((s,x,i)=>s+x*b.weights[k*6+i],0));const max=Math.max(...logits),exp=logits.map(x=>Math.exp(x-max));const sum=exp.reduce((a,b)=>a+b,0);return {h,prob:exp.map(x=>x/sum)};}

function evolve(pet,action,now){const original=validBrain(pet.brain)?pet.brain:createBrain(pet.seed);const b={...original,weights:[...original.weights],genome:[...original.genome]};const {h,prob}=policy(pet,now);const chosen=prob.indexOf(Math.max(...prob));if(action==="pet"||action==="explore"){const reward=action==="pet"?1:-.7;for(let k=0;k<5;k++)for(let i=0;i<6;i++){let ix=k*6+i;b.weights[ix]=clamp(b.weights[ix]+.18*reward*((k===chosen?1:0)-prob[k])*h[i],-3,3);}b.steps+=1;}if(action==="mutate"||action==="explore"){for(let i=0;i<6;i++)b.genome[i]=clamp(b.genome[i]+(unit(pet.seed,200+pet.revision*6+i)-.5)*.22,0,1);}return b;}

function morphology(pet,now){const b=validBrain(pet.brain)?pet.brain:createBrain(pet.seed),p=policy(pet,now).prob,age=Math.max(0,(now-Date.parse(pet.born_at))/1000),day=age/86400;const slow=.5+.5*Math.sin(day*.37+unit(pet.seed,510)*6.283);const mix=p.map((x,i)=>x*(.7+.3*Math.sin(age*.012+i*1.7)**2));const sum=mix.reduce((a,b)=>a+b,0);return {age,day,weights:mix.map(x=>x/sum),genome:b.genome,learningSteps:b.steps,preference:p.indexOf(Math.max(...p)),hue:(unit(pet.seed,501)*360+day*11+b.genome[1]*80+pet.interactions*.4)%360,complexity:.2+.5*b.genome[2]+.3*slow};}
export {createBrain,validBrain,policy,evolve,morphology};

(() => {
  "use strict";
  const el=id=>document.getElementById(id);
  let pet=null,serverOffset=0,busy=false,frame=0,paused=matchMedia("(prefers-reduced-motion: reduce)").matches,alive=false;
  const ctx=el("shape").getContext("2d");
  const controls=[el("adopt"),el("pet"),el("mutate"),el("name"),el("rename").querySelector("button")];
  function message(text){el("status").textContent=text;}
  function deny(){alive=false;pet=null;cancelAnimationFrame(frame);el("habitat").hidden=true;message("Owner access unavailable.");}
  async function request(body){
    const headers=await window.CalBuddy.getOwnerRequestHeaders();
    const res=await fetch("/api/ari-owner-pet",{method:body?"POST":"GET",headers:{...headers,"Content-Type":"application/json"},cache:"no-store",...(body?{body:JSON.stringify(body)}:{})});
    const data=await res.json().catch(()=>({}));
    if(res.status===401||res.status===403){deny();throw new Error("Owner access unavailable.");}
    if(!res.ok)throw new Error(data.error||"Storage unavailable");
    return data;
  }
  function apply(data){
    pet=data.pet;serverOffset=data.serverTime-Date.now();
    el("adopt").hidden=!!pet;el("living").hidden=!pet;el("events").hidden=!pet;
    if(!pet)return;
    el("petName").textContent=pet.name;el("name").value=pet.name;
    el("interactions").textContent=pet.interactions;el("mutations").textContent=pet.mutations;
    el("history").replaceChildren();
    for(const event of [...pet.history].reverse()){const li=document.createElement("li");li.textContent=event.action+" · "+new Date(event.at).toLocaleString();el("history").append(li);}
    cancelAnimationFrame(frame);draw();
  }
  function draw(){
    if(!alive||!pet||document.hidden)return;
    const age=Math.max(0,(Date.now()+serverOffset-Date.parse(pet.born_at))/1000),days=age/86400;
    el("age").textContent=Math.floor(age/3600)<24?Math.floor(age/60)+" min":Math.floor(days)+" days";
    el("generation").textContent=1+Math.floor(days)+pet.mutations;
    const c=el("shape"),w=c.clientWidth||320,h=c.clientHeight||340,d=Math.min(devicePixelRatio||1,2);
    if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);}
    ctx.setTransform(d,0,0,d,0,0);ctx.globalCompositeOperation="source-over";ctx.fillStyle="#050711";ctx.fillRect(0,0,w,h);
    const t=age*.5,s=pet.seed%997+pet.mutations*1.618, hue=(s+days*13+pet.interactions*.8)%360,R=Math.min(w,h)*.28;
    const glow=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,R*1.9);glow.addColorStop(0,"hsla("+hue+",85%,22%,.65)");glow.addColorStop(1,"transparent");ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation="lighter";
    for(let j=0;j<30;j++){const z=j/29;ctx.beginPath();for(let i=0;i<=200;i++){const a=i*Math.PI/100,b=a+.18*Math.sin(t*.1+z*4+s),r=R*(.28+z*.8)*(1+.22*Math.sin(a*3+t*.43+s+z*2)+.16*Math.cos(a*5-t*.21+z*3+days)+.10*Math.sin(a*(7+Math.floor(days)%5)+t*.17+s+z));const x=w/2+Math.cos(b)*r,y=h/2+Math.sin(b)*r;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();ctx.strokeStyle="hsla("+((hue+j*3.5)%360)+",90%,65%,"+(.08+z*.25)+")";ctx.lineWidth=.8;ctx.stroke();}
    ctx.globalCompositeOperation="source-over";if(!paused)frame=requestAnimationFrame(draw);
  }
  async function act(action,name){
    if(!alive||busy)return;busy=true;controls.forEach(b=>b.disabled=true);message("Saving…");
    try{apply(await request({action,name,revision:pet?.revision}));message("Saved · "+new Date().toLocaleTimeString());}
    catch(e){message(e.message);}
    finally{busy=false;controls.forEach(b=>b.disabled=false);}
  }
  el("adopt").onclick=()=>act("adopt");el("pet").onclick=()=>act("pet");el("mutate").onclick=()=>act("mutate");
  el("rename").onsubmit=e=>{e.preventDefault();act("rename",el("name").value);};
  el("pause").textContent=paused?"Resume motion":"Pause motion";
  el("pause").onclick=()=>{paused=!paused;el("pause").textContent=paused?"Resume motion":"Pause motion";cancelAnimationFrame(frame);if(!paused)draw();};
  document.addEventListener("visibilitychange",()=>{cancelAnimationFrame(frame);if(!document.hidden&&alive)draw();});
  window.addEventListener("pagehide",()=>{cancelAnimationFrame(frame);alive=false;pet=null;el("habitat").hidden=true;});
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload();});
  async function init(){
    try{if(!await window.CalBuddy?.verifyOwnerSession?.({force:true})){deny();return;}const data=await request();alive=true;el("habitat").hidden=false;apply(data);message("Owner verified · persistent storage connected");}
    catch(e){message(e.message||"Owner access unavailable.");}
  }
  init();
})();
import { morphology } from "./owner-pet-brain.mjs";
(() => {
  "use strict";
  const el=id=>document.getElementById(id);
  let pet=null,serverOffset=0,busy=false,frame=0,lastPaint=0,paused=matchMedia("(prefers-reduced-motion: reduce)").matches,alive=false;
  const ctx=el("shape").getContext("2d");
  const controls=[el("adopt"),el("pet"),el("explore"),el("mutate"),el("name"),el("rename").querySelector("button")];
  function message(text){el("status").textContent=text;}
  function deny(){alive=false;pet=null;cancelAnimationFrame(frame);el("habitat").hidden=true;message("Owner access unavailable.");}
  async function request(body){
    const headers=await window.CalBuddy.getOwnerRequestHeaders();
    const res=await fetch("/api/secure-ai-gateway?route=owner_pet",{method:body?"POST":"GET",headers:{...headers,"Content-Type":"application/json"},cache:"no-store",...(body?{body:JSON.stringify(body)}:{})});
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
    cancelAnimationFrame(frame);lastPaint=0;draw();
  }
  function draw(){
    if(!alive||!pet||document.hidden)return;
    const now=performance.now();if(!paused&&lastPaint&&now-lastPaint<40){frame=requestAnimationFrame(draw);return;}lastPaint=now;
    const m=morphology(pet,Date.now()+serverOffset),age=m.age,days=m.day;
    el("learning").textContent=m.learningSteps;el("preference").textContent=["Orbital","Branching","Organic","Crystalline","Network"][m.preference];
    el("age").textContent=Math.floor(age/3600)<24?Math.floor(age/60)+" min":Math.floor(days)+" days";
    el("generation").textContent=1+Math.floor(days)+pet.mutations;
    const c=el("shape"),w=c.clientWidth||320,h=c.clientHeight||340,d=Math.min(devicePixelRatio||1,2);
    if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);}
    ctx.setTransform(d,0,0,d,0,0);ctx.globalCompositeOperation="source-over";ctx.fillStyle="#050711";ctx.fillRect(0,0,w,h);
    const t=age*.5,s=pet.seed%997+m.genome[0]*12,hue=m.hue,R=Math.min(w,h)*.28;
    const [orb,branch,organic,crystal,network]=m.weights,g=m.genome;
    const glow=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,R*1.9);glow.addColorStop(0,"hsla("+hue+",85%,22%,.65)");glow.addColorStop(1,"transparent");ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation="lighter";
    const layers=20+Math.floor(m.complexity*16),samples=180;
    for(let j=0;j<layers;j++){
      const z=j/(layers-1);ctx.beginPath();
      for(let i=0;i<=samples;i++){
        const a=i*Math.PI*2/samples,b=a+.22*Math.sin(t*.1+z*4+s);
        const radial=1+orb*.24*Math.cos(a*3+t*.3+z)+branch*.9*Math.pow(Math.abs(Math.cos(a*(3+Math.round(g[3]*4))+z)),7)+organic*.55*Math.sin(a*5-t*.35+z*5)+crystal*.52*(1-Math.abs(Math.sin(a*4)))-network*.35*Math.cos(a*9+t*.18+z*4);
        const r=R*(.24+z*.83)*radial;
        const x=w/2+Math.cos(b)*r+organic*R*.15*Math.sin(z*6+t*.22),y=h/2+Math.sin(b)*r*(.72+g[4]*.5)+organic*R*.2*Math.cos(a*2-t*.2);
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.closePath();ctx.strokeStyle="hsla("+((hue+j*3.5)%360)+",90%,65%,"+(.08+z*.25)+")";ctx.lineWidth=.8;ctx.stroke();
    }
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6+t*.02,r=R*(.8+branch*.9+network*.4);
      ctx.beginPath();ctx.moveTo(w/2+Math.cos(a)*R*.3,h/2+Math.sin(a)*R*.3);
      ctx.quadraticCurveTo(w/2+Math.cos(a+.4*Math.sin(t*.1+j))*r*.8,h/2+Math.sin(a+.4*Math.sin(t*.1+j))*r*.8,w/2+Math.cos(a)*r,h/2+Math.sin(a)*r);
      ctx.strokeStyle="hsla("+((hue+j*7)%360)+",95%,75%,"+(.08+branch*.4+network*.25)+")";ctx.stroke();
    }
    ctx.globalCompositeOperation="source-over";if(!paused)frame=requestAnimationFrame(draw);
  }
  async function act(action,name){
    if(!alive||busy)return;busy=true;controls.forEach(b=>b.disabled=true);message("Saving…");
    try{apply(await request({action,name,revision:pet?.revision}));message("Saved · "+new Date().toLocaleTimeString());}
    catch(e){message(e.message);}
    finally{busy=false;controls.forEach(b=>b.disabled=false);}
  }
  el("adopt").onclick=()=>act("adopt");el("pet").onclick=()=>act("pet");el("mutate").onclick=()=>act("mutate");el("explore").onclick=()=>act("explore");
  el("rename").onsubmit=e=>{e.preventDefault();act("rename",el("name").value);};
  el("pause").textContent=paused?"Resume motion":"Pause motion";
  el("pause").onclick=()=>{paused=!paused;el("pause").textContent=paused?"Resume motion":"Pause motion";cancelAnimationFrame(frame);if(!paused)draw();};
  document.addEventListener("visibilitychange",async()=>{cancelAnimationFrame(frame);if(!document.hidden&&alive&&!busy){busy=true;controls.forEach(b=>b.disabled=true);try{apply(await request());}catch(e){deny();}finally{busy=false;controls.forEach(b=>b.disabled=false);}}});
  window.addEventListener("pagehide",()=>{cancelAnimationFrame(frame);alive=false;pet=null;el("habitat").hidden=true;});
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload();});
  async function init(){
    try{if(!await window.CalBuddy?.verifyOwnerSession?.({force:true})){deny();return;}const data=await request();alive=true;el("habitat").hidden=false;apply(data);message("Owner verified · persistent storage connected");}
    catch(e){message(e.message||"Owner access unavailable.");}
  }
  init();
})();
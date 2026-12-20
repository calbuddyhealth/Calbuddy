// Shared UI on the real homepage account and the verified live laboratory.
// No text from Ask Ari and no passive microphone input is collected.
(function(root){
  "use strict";
  const semi=root.AriSemiogenesis;
  function mount(container,getSession,{owner=false,community=false,available=()=>true}={}){
    if(!container||!semi)return {update(){},reset(){}};
    const wrap=document.createElement("details");wrap.className="ari-sign-exchange";
    wrap.innerHTML='<summary>Communicate with signs</summary><div class="ari-sign-body"><p>Choose a neutral sign, then interact normally to let Ari learn what follows. No automatic resource grant.</p><div class="ari-sign-glyphs" role="group" aria-label="Compose one or two symbols"><button type="button" data-sign-glyph="1" aria-label="Circle">○</button><button type="button" data-sign-glyph="2" aria-label="Triangle">△</button><button type="button" data-sign-glyph="3" aria-label="Diamond">◇</button><button type="button" data-sign-glyph="4" aria-label="Square">□</button><button type="button" data-sign-tap>Tap rhythm</button><button type="button" data-sign-clear>Clear</button></div><p data-sign-preview>Choose symbols or tap a rhythm.</p><label>Or type a short word<input type="text" maxlength="24" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="A word of your choice" data-sign-word></label><p class="ari-sign-note">Only a word code is saved, not the original text. Do not enter personal information.</p><label>Interaction<select data-sign-mode><option value="0">Send a sign</option><option value="1">Teach a field sector</option></select></label><label data-sign-target-wrap hidden>Target sector<select data-sign-target><option value="0">East · sector 1</option><option value="1">South · sector 2</option><option value="2">West · sector 3</option><option value="3">North · sector 4</option></select></label><button type="button" data-sign-send>Send sign</button><p data-sign-status role="status" aria-live="polite">No sign pending.</p><p class="ari-sign-note" data-sign-memory></p></div>';
    container.append(wrap);
    const el=q=>wrap.querySelector(q),glyphs=Array.from(wrap.querySelectorAll("[data-sign-glyph]")),tap=el("[data-sign-tap]"),clear=el("[data-sign-clear]"),word=el("[data-sign-word]"),mode=el("[data-sign-mode]"),target=el("[data-sign-target]"),send=el("[data-sign-send]"),status=el("[data-sign-status]"),preview=el("[data-sign-preview]"),memory=el("[data-sign-memory]");
    if(community){wrap.querySelector("p").textContent="Choose one glyph to contribute to the shared signal. Community votes are pooled; private words and targets stay out of the shared body.";tap.hidden=true;word.closest("label").hidden=true;word.closest("label").nextElementSibling.hidden=true;mode.closest("label").hidden=true;memory.hidden=true;}
    if(owner){const option=document.createElement("option");option.value="2";option.textContent="Blind recall probe · no training";mode.append(option);}
    let pattern="",rhythm="",lastTap=0,kind="",lastState=null;
    function randomTarget(){const a=new Uint32Array(1);if(root.crypto?.getRandomValues)root.crypto.getRandomValues(a);else a[0]=Math.floor(Math.random()*0xffffffff);target.value=String(a[0]%4);}
    function raw(){return kind==="g"&&pattern?"g:"+pattern:kind==="r"&&rhythm?"r:"+rhythm:kind==="t"&&word.value.trim()?"t:"+word.value:"";}
    function refresh(){
      const active=!!getSession()&&available();
      for(const e of [tap,clear,word,mode,...glyphs])e.disabled=!active;
      const m=Number(mode.value);target.disabled=!active||m===2;el("[data-sign-target-wrap]").hidden=m===0;
      preview.textContent=kind==="g"?pattern.split("").map(x=>["","○","△","◇","□"][Number(x)]).join(" "):kind==="r"?rhythm.split("").map(x=>x==="s"?"·":"—").join(" "):"Choose symbols or tap a rhythm.";
      send.textContent=m===2?"Send & score probe":m===1?"Teach sector":"Send sign";
      send.disabled=!active||!semi.token(raw());
    }
    function update(s){
      lastState=s;const d=s?.live?.semi;
      if(d&&!community){memory.textContent=semi.count(d)+"/"+semi.MAX+" learned sign slots";
        let message="No sign pending.";
        if(d.p){const [key,m,left,guess,confidence]=d.p;message=semi.display(key)+" · "+(guess<0?"Meaning uncertain":(m===0?semi.EVENTS[guess]:semi.SECTORS[guess])+" anticipated ("+confidence+"% of learned outcomes)")+" · "+left+" cycles to respond.";}
        else if(d.last){const [key,m,guess,outcome,confidence]=d.last;message=semi.display(key)+" · Ari "+(guess<0?"abstained":"predicted "+(m===0?semi.EVENTS[guess]:semi.SECTORS[guess]))+"; observed "+(m===0?semi.EVENTS[outcome]:semi.SECTORS[outcome])+(m===2?" · "+(guess===outcome?"correct":"not correct"):"")+(confidence?" · "+confidence+"% prior confidence":"");}
        if(status.textContent!==message)status.textContent=message;
      }
      refresh();
    }
    glyphs.forEach(b=>b.addEventListener("click",()=>{if(community||kind!=="g"||pattern.length>=2)pattern="";kind="g";pattern+=b.dataset.signGlyph;word.value="";rhythm="";refresh();}));
    tap.addEventListener("click",()=>{const now=performance.now();if(kind!=="r"||rhythm.length>=3||now-lastTap>2500){rhythm="s";}else rhythm+=now-lastTap<400?"s":"l";kind="r";lastTap=now;word.value="";pattern="";refresh();});
    clear.addEventListener("click",()=>{pattern="";rhythm="";word.value="";kind="";lastTap=0;refresh();});
    word.addEventListener("input",()=>{kind="t";pattern="";rhythm="";refresh();});
    mode.addEventListener("change",()=>{if(Number(mode.value)===2)randomTarget();refresh();});
    send.addEventListener("click",()=>{
      const session=getSession(),value=raw(),m=Number(mode.value);if(!session||!available()||!semi.token(value))return;
      // The prediction is computed from the sign alone, then the session reveals the target.
      if(m===0){const accepted=session.receiveSign(value,0);if(community)status.textContent=accepted?"Community signal submitted.":"Wait for the shared signal cooldown.";}
      else session.signTrial(value,Number(target.value),m===2);
      if(m===2)randomTarget();
      refresh();
    });
    function reset(){lastState=null;pattern="";rhythm="";kind="";word.value="";lastTap=0;mode.value="0";status.textContent="No sign pending.";memory.textContent="";wrap.open=false;refresh();}
    refresh();return {update,reset};
  }
  root.AriSemiUI=Object.freeze({mount});
})(globalThis);

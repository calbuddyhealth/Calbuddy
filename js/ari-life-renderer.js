// One organic canvas renderer for the public home and owner laboratory.
(function (root) {
  "use strict";
  const tau = Math.PI * 2;
  const mix = (a,b,t) => a + (b-a)*t;

  // Fit a 16 x 16 habitat inside the stage while leaving room for the visible body.
  // This is a display projection, not an additional source of locomotion.
  function habitatProjection(w,h,x,y){
    const unit=Math.min(w,h)*.31/8;
    return {unit,x:w/2+x*unit,y:h/2+y*unit};
  }
  function drawHabitat(ctx,w,h,s){
    const O=root.AriOrganogenesis,L=root.AriLifeRuntime,view=habitatProjection(w,h,0,0),unit=view.unit,env=s.live.remaining?s.live.challenge:"stable";
    const xy=(x,y)=>[view.x+x*unit,view.y+y*unit];
    ctx.save();
    ctx.strokeStyle="rgba(104,148,205,.20)";ctx.lineWidth=1;ctx.strokeRect(...xy(-8,-8),16*unit,16*unit);
    for(let i=-4;i<=4;i+=4){ctx.beginPath();ctx.moveTo(...xy(i,-8));ctx.lineTo(...xy(i,8));ctx.moveTo(...xy(-8,i));ctx.lineTo(...xy(8,i));ctx.stroke();}
    O.patches.forEach(([x,y],i)=>{
      const [cx,cy]=xy(x,y),abundance=L.field(s,s.tick,env,i),r=unit*(.75+abundance*.85),glow=ctx.createRadialGradient(cx,cy,0,cx,cy,r*1.8);
      glow.addColorStop(0,`rgba(42,192,188,${.14+.34*abundance})`);glow.addColorStop(1,"rgba(70,211,197,0)");
      ctx.fillStyle=glow;ctx.fillRect(cx-r*1.8,cy-r*1.8,r*3.6,r*3.6);
      ctx.beginPath();ctx.arc(cx,cy,r,0,tau);ctx.lineWidth=1;ctx.strokeStyle=`rgba(11,148,158,${.24+.40*abundance})`;ctx.stroke();
      ctx.beginPath();ctx.arc(cx,cy,Math.max(2,unit*.14),0,tau);ctx.fillStyle=`rgba(18,154,155,${.40+.45*abundance})`;ctx.fill();
    });
    O.obstacles.forEach(([x,y,r])=>{const [cx,cy]=xy(x,y);ctx.beginPath();ctx.arc(cx,cy,r*unit,0,tau);ctx.fillStyle="rgba(94,112,152,.16)";ctx.fill();ctx.lineWidth=1;ctx.strokeStyle="rgba(83,108,149,.40)";ctx.stroke();});
    ctx.restore();
  }
  // Membranes and junctions reflect the persisted physical contact network.
  const surfaceCache=new WeakMap(),connectiveCache=new WeakMap(),cerebellumCache=new WeakMap();
  function drawMorphology(ctx,w,h,s,phase,activity,pulse,signalTime=0,view=null){
    const m=root.AriMorphogenesis,b=s.live.body,{g,p,e,organ,net}=m.geometry(b),mechanics=root.AriMechanogenesis;
    const O=root.AriOrganogenesis;if(b.skin&&!surfaceCache.has(b))surfaceCache.set(b,O.skin.gates(g,net,organ,O.skin.read(g,b.skin)));const shell=surfaceCache.get(b);if(b.connective&&!connectiveCache.has(b))connectiveCache.set(b,O.connective.links(g,p,net,organ,O.connective.read(g,b.connective)).links);const connective=connectiveCache.get(b);if(b.cerebellum&&!cerebellumCache.has(b))cerebellumCache.set(b,O.cerebellum.read(g,b.cerebellum));const coordination=cerebellumCache.get(b);
    const occupied=net.ids, detailed=occupied.length<=250, segments=detailed?28:12, xs=occupied.map(i=>p[i][0]),ys=occupied.map(i=>p[i][1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const habitat=Boolean(view?.habitat),projected=habitat?habitatProjection(w,h,view.x??organ.h[0],view.y??organ.h[1]):null;
    if(habitat)drawHabitat(ctx,w,h,s);
    const cx=projected?.x??w/2+organ.h[0]*Math.min(w,h)*.008,cy=projected?.y??h/2+organ.h[1]*Math.min(w,h)*.008;
    const scale=Math.min(Math.min(w,h)*(habitat?.075:.23),Math.min(w*(habitat?.35:.77)/(x1-x0+1.8),h*(habitat?.35:.76)/(y1-y0+1.8)));
    const seq=root.AriCommunication?.sequence(s.live.comm)||[],code=seq.length?(seq.length>1&&signalTime%2>1.8?0:seq[Math.floor(signalTime/2)%seq.length]):0, colors=[0,188,268,43,217];
    const cycle=signalTime%1.8;
    const wave=code===1?.5+.5*Math.sin(signalTime*Math.PI*1.25):code===2?Math.max(Math.exp(-((cycle-.22)**2)/.028),Math.exp(-((cycle-.68)**2)/.028)):code===3?.5+.5*Math.sin(signalTime*Math.PI):code===4?.5+.5*Math.sin(signalTime*Math.PI*.9):0;
    const hues=[0,197,181,258,211,282,43,332], loc={};
    const displacement=!habitat&&code===3?Math.sin(signalTime*2.4)*Math.min(w,h)*.035:0, expansion=code===4?1+wave*.075:1;
    for(const i of occupied){
      const x=(p[i][0]-(x0+x1)/2)*scale, y=(p[i][1]-(y0+y1)/2)*scale;
      const offset=root.AriLife.noise(s.seed,i,97)*tau;
      loc[i]=[cx+x*expansion+displacement+(habitat?0:Math.sin(phase*1.1+offset)*scale*.022),cy+y*expansion+(habitat?0:Math.cos(phase*.9+offset)*scale*.022)];
    }
    ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
    if(code){
      const rr=habitat?Math.max(scale*2,scale*Math.max(x1-x0+1.5,y1-y0+1.5)*(.60+.06*wave)):Math.min(w,h)*(.31+.045*wave), halo=ctx.createRadialGradient(cx,cy,rr*.15,cx,cy,rr*1.4);
      halo.addColorStop(0,`hsla(${colors[code]},95%,63%,${.12+.15*wave})`);halo.addColorStop(1,`hsla(${colors[code]},95%,63%,0)`);
      ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);ctx.beginPath();ctx.arc(cx,cy,rr,0,tau);ctx.lineWidth=Math.max(1.4,Math.min(w,h)*.007);ctx.strokeStyle=`hsla(${colors[code]},88%,47%,${.38+.38*wave})`;ctx.stroke();
    }
    // A continuous tissue envelope follows real cell contacts; matrix reinforces those junctions.
    for(const i of occupied){
      const [x,y]=loc[i],hue=hues[m.kind(g[i])];
      ctx.beginPath();ctx.arc(x,y,scale*(.56+.10*e[i]),0,tau);ctx.fillStyle=`hsla(${hue},82%,56%,.20)`;ctx.fill();
      for(const j of net.adj[i])if(j>i){
        const [xx,yy]=loc[j],matrix=(e[i]+e[j])/2;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);
        ctx.lineWidth=scale*(.77+.22*matrix);ctx.strokeStyle=`hsla(${mix(hue,hues[m.kind(g[j])],.5)},68%,56%,${.20+.21*matrix})`;ctx.stroke();
      }
    }
    for(const i of occupied){
      const [x,y]=loc[i],k=m.kind(g[i]),q=m.signal(g[i]),hue=code?mix(hues[k],colors[code],.20+.42*wave):hues[k],inhibited=b.remaining&&b.isolation===k;
      const r=scale*(mechanics.radius(g[i])+.045+.014*Math.sin(phase*2+i*.8)+.025*q+.014*pulse+wave*.025);
      if(detailed){const glow=ctx.createRadialGradient(x,y,r*.15,x,y,r*1.8);
      glow.addColorStop(0,`hsla(${hue},94%,62%,${inhibited?.09:.25+q*.12})`);glow.addColorStop(1,`hsla(${hue},82%,55%,0)`);
      ctx.fillStyle=glow;ctx.fillRect(x-r*1.8,y-r*1.8,r*3.6,r*3.6);}
      let membrane; if(detailed){membrane=ctx.createRadialGradient(x-r*.25,y-r*.25,r*.04,x,y,r*1.15);
      membrane.addColorStop(0,`hsla(${hue},${k===6?25:91}%,${k===6?91:inhibited?67:79}%,.94)`);
      membrane.addColorStop(.38,`hsla(${hue},${k===6?26:84}%,${k===6?81:66}%,.88)`);
      membrane.addColorStop(.86,`hsla(${hue+9},${k===6?24:73}%,${k===6?60:51}%,${inhibited?.40:.91})`);membrane.addColorStop(1,`hsla(${hue},${k===6?30:83}%,62%,.75)`);}else membrane=`hsla(${hue},${k===6?25:74}%,${k===6?78:58+q*12}%,${inhibited?.45:.88})`;
      ctx.beginPath();for(let j=0;j<=segments;j++){const a=j/segments*tau;let rr=scale*mechanics.radius(g[i])*mechanics.radial(net.shapes[i],Math.cos(a),Math.sin(a),0);const xx=x+Math.cos(a)*rr,yy=y+Math.sin(a)*rr;if(j===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.closePath();
      ctx.fillStyle=membrane;ctx.fill();ctx.lineWidth=Math.max(.7,scale*.035);ctx.strokeStyle=`hsla(${hue},94%,72%,.88)`;ctx.stroke();
      const coating=shell?.seal[i]||0;if(coating>.03){ctx.lineWidth=Math.max(.7,scale*(.05+.14*coating));ctx.strokeStyle=`rgba(231,196,113,${.25+.65*coating})`;ctx.stroke();}
      if(detailed){ctx.beginPath();ctx.arc(x-r*.12,y-r*.12,Math.max(1.1,r*.18),0,tau);ctx.fillStyle=`rgba(231,253,255,${inhibited?.20:.55+.32*q+.1*activity})`;ctx.fill();}
      if(coordination?.level[i]>=4){ctx.lineWidth=Math.max(.6,scale*.07);ctx.strokeStyle=`rgba(95,216,255,${.18+.6*coordination.level[i]/15})`;ctx.stroke();}
      // Small stems have a nucleus; mature sensory cells flash with activity.
      if(detailed&&k===4&&!inhibited){ctx.beginPath();ctx.arc(x,y,r*.67,0,tau);ctx.lineWidth=Math.max(.5,r*.075);ctx.strokeStyle=`rgba(207,231,255,${.22+.36*activity})`;ctx.stroke();}
    }
    // The visible tracts correspond only to actual neighboring specialist cells.
    for(const i of occupied)for(const j of net.adj[i])if(j>i){
      const ki=m.kind(g[i]),kj=m.kind(g[j]),a=loc[i],b2=loc[j],attachment=connective?.get(root.AriMechanogenesis.pairKey(i,j))?.values;
      if(attachment){const strength=Math.max(...attachment),mode=attachment.indexOf(strength);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b2);ctx.lineWidth=scale*(.12+.18*strength);ctx.strokeStyle=`rgba(${["218,185,111","235,130,170","98,205,192"][mode]},${.45+.45*strength})`;ctx.stroke();continue;}
      if(ki===6&&kj===6){
        const stiffness=(organ.stiff[i]+organ.stiff[j])/2;
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b2);ctx.lineWidth=scale*(.12+.24*stiffness);ctx.strokeStyle=`rgba(234,226,199,${.45+.48*stiffness})`;ctx.stroke();
        ctx.lineWidth=scale*.045;ctx.strokeStyle="rgba(126,112,90,.60)";ctx.stroke();
      }else if(ki===7&&kj===7||ki===7&&kj===6||ki===6&&kj===7){
        const excitation=(organ.exc[i]+organ.exc[j])/2;
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b2);ctx.lineWidth=scale*(.09+.11*excitation);ctx.strokeStyle=`rgba(197,48,112,${.45+.45*excitation})`;ctx.stroke();
      }else if(ki===3&&kj===3){
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b2);ctx.lineWidth=scale*.07;ctx.strokeStyle="rgba(220,205,255,.63)";ctx.stroke();
      }
    }
    ctx.restore();
  }

  function mount(canvas, readState, readMode = () => "idle",options={}) {
    if (!canvas) return () => {};
    const ctx = canvas.getContext("2d");
    if (!ctx) return () => {};
    const reduce = root.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false, frame = 0, last = 0, renderInterval=32, phase = 0, activity = 0, pulse = 0, signalTime=0, signalId=-1, displayPos=null, displaySeed=null;
    const onPulse = () => { pulse = 1; };
    canvas.addEventListener("ari-life-pulse", onPulse);
    function render(now) {
      if (disposed) return;
      frame = root.requestAnimationFrame(render);
      if (document.hidden || !canvas.getClientRects().length || !canvas.clientWidth || !canvas.clientHeight ||
          getComputedStyle(canvas).visibility === "hidden") { last = now; return; }
      if (now - last < (reduce.matches ? 200 : renderInterval)) return;
      const dt = Math.min(100, now - last || 32); last = now;
      const s = readState();if(!s)return;const n=s.live?.body&&root.AriMorphogenesis?root.AriMorphogenesis.inspect(s.live.body).n:1;renderInterval=n>500?125:n>250?75:32;
      const thinking = readMode() === "thinking", live=s.live;
      const id=live?.comm?.w?.[5]??-1;if(id!==signalId){signalId=id;signalTime=0;}else if(!reduce.matches)signalTime+=dt/1000;
      const fatigue=live?.fatigue||0, morphology=live?.morphology??s.growth;
      activity = mix(activity, thinking ? 1 : 0, 0.08);
      pulse *= 0.94;
      if (!reduce.matches) phase += dt * ((0.00030 + s.energy * 0.00024) * (1-fatigue*.35) + activity * 0.0008 + pulse * 0.0007);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const dpr = Math.min(root.devicePixelRatio || 1, 1.75, 950 / Math.max(w,h));
      const W = Math.max(1, Math.floor(w*dpr)), H = Math.max(1, Math.floor(h*dpr));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
      if(live?.body&&root.AriMorphogenesis){
        let view=null;
        if(options.habitat){
          const f=root.AriMorphogenesis.inspect(live.body),target=[f.x,f.y];
          if(!displayPos||displaySeed!==s.seed||reduce.matches||Math.hypot(displayPos[0]-f.x,displayPos[1]-f.y)>1.5)displayPos=target;
          else displayPos=displayPos.map((v,i)=>mix(v,target[i],Math.min(1,dt/180)));
          displaySeed=s.seed;view={habitat:true,x:displayPos[0],y:displayPos[1]};
        }
        drawMorphology(ctx,w,h,s,phase,activity,pulse,signalTime,view);return;
      }
      const r = Math.min(w,h) * (0.225 + morphology*0.045);
      const cx = w/2 + Math.cos(phase*0.45)*r*0.08, cy = h/2 + Math.sin(phase*0.62)*r*0.09;
      const violet = 245 + (s.seed % 32), cyan = 181 + (s.seed % 15);
      ctx.save(); ctx.translate(cx,cy);
      const halo = ctx.createRadialGradient(0,0,r*0.1,0,0,r*1.9);
      halo.addColorStop(0,"rgba(43,171,240,.18)"); halo.addColorStop(0.42,"rgba(82,101,236,.14)"); halo.addColorStop(1,"rgba(76,164,230,0)");
      ctx.fillStyle = halo; ctx.fillRect(-r*2,-r*2,r*4,r*4);
      const points = 112, lobes = 4 + s.seed % 5;
      const radiusAt = a => r * (1 + (0.10+(live?.traits?.[2]??.5)*.06)*Math.sin(a*lobes+phase*1.7)
        + 0.075*Math.cos(a*3-phase*1.1) + 0.035*Math.sin(a*11+phase)
        + (0.04+pulse*0.045)*Math.sin(phase*2));
      // Translucent membrane, not a prerecorded pose.
      ctx.beginPath();
      for (let i=0;i<=points;i++) {
        const a = i/points*tau, rr = radiusAt(a);
        const x = Math.cos(a)*rr, y = Math.sin(a)*rr;
        if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      }
      ctx.closePath();
      const body = ctx.createRadialGradient(-r*.2,-r*.27,r*.04,0,0,r*1.26);
      body.addColorStop(0,"rgba(241,254,255,.94)");
      body.addColorStop(.22,"rgba(93,220,255,.57)");
      body.addColorStop(.55,"rgba(57,97,219,.57)");
      body.addColorStop(.83,"rgba(67,43,153,.68)");
      body.addColorStop(1,"rgba(22,44,112,.24)");
      ctx.fillStyle=body;ctx.fill();
      ctx.strokeStyle=`hsla(${cyan},95%,49%,.84)`;ctx.lineWidth=Math.max(1.4,r*.012);ctx.stroke();

      // Branching filaments vary with the genome, state and sensory direction.
      const branches = 13 + Math.floor(morphology*17);
      for(let i=0;i<branches;i++){
        const a = i/branches*tau + phase*.18;
        const n = root.AriLife.noise(s.seed,i,4);
        const facing = Math.max(0,Math.cos(a - s.direction*tau/4));
        const len = r*(0.3+n*0.40 + facing*s.curiosity*.18 + activity*.22);
        let px = Math.cos(a)*radiusAt(a)*.83, py=Math.sin(a)*radiusAt(a)*.83;
        ctx.beginPath();ctx.moveTo(px,py);
        for(let j=1;j<=13;j++){
          const f=j/13, bend=a+Math.sin(f*2.9+phase+i*.7)*(.24+activity*.10);
          px+=Math.cos(bend)*len/13;py+=Math.sin(bend)*len/13;ctx.lineTo(px,py);
        }
        ctx.lineWidth=Math.max(.7,r*.010*(1-n*.4));
        ctx.strokeStyle=`hsla(${i%3===0?violet:cyan},85%,50%,${.38+n*.42})`;ctx.stroke();
        ctx.beginPath();ctx.arc(px,py,Math.max(1.2,r*(.014+n*.009)),0,tau);
        ctx.fillStyle=`hsla(${i%3===0?violet:cyan},95%,60%,.8)`;ctx.fill();
      }
      // Internal network. Stable biological topology with changing excitation.
      ctx.save();ctx.beginPath();ctx.arc(0,0,r*.87,0,tau);ctx.clip();
      const nodes = 31, coords=[];
      for(let i=0;i<nodes;i++){
        const a=root.AriLife.noise(s.seed,i,6)*tau+phase*.10;
        const rr=r*Math.sqrt(root.AriLife.noise(s.seed,i,7))*.8;
        coords.push([Math.cos(a)*rr+Math.sin(phase*1.3+i)*r*.025,Math.sin(a)*rr]);
      }
      for(let i=0;i<nodes;i++){
        const [x,y]=coords[i];
        for(let j=i+1;j<nodes;j++){
          const [xx,yy]=coords[j];
          if(Math.hypot(xx-x,yy-y)>r*.40)continue;
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);
          ctx.strokeStyle=`rgba(205,245,255,${.10+.09*activity})`;
          ctx.lineWidth=Math.max(.6,r*.006);ctx.stroke();
        }
        const neuralSignal=live?.activation?.length?Math.abs(live.activation[i%live.activation.length]):0;
        const light = .23+.55*(.5+.5*Math.sin(phase*3+i*.94))*mix(.65,1,activity)+.17*neuralSignal;
        ctx.beginPath();ctx.arc(x,y,Math.max(1.4,r*.015*(1+light)),0,tau);
        ctx.fillStyle=`rgba(224,251,255,${light})`;ctx.fill();
      }
      ctx.restore();
      const nucleus = ctx.createRadialGradient(0,0,0,0,0,r*.35);
      nucleus.addColorStop(0,"rgba(255,255,255,.96)");
      nucleus.addColorStop(.17,`rgba(116,238,255,${.55+activity*.28+s.energy*.15})`);
      nucleus.addColorStop(.6,"rgba(107,89,240,.32)");nucleus.addColorStop(1,"rgba(64,77,210,0)");
      ctx.fillStyle=nucleus;ctx.beginPath();ctx.arc(0,0,r*.35,0,tau);ctx.fill();
      ctx.restore();
    }
    frame=root.requestAnimationFrame(render);
    return () => { disposed=true; root.cancelAnimationFrame(frame);canvas.removeEventListener("ari-life-pulse",onPulse); };
  }
  root.AriLifeRenderer = Object.freeze({ mount, drawMorphology, habitatProjection });
})(globalThis);

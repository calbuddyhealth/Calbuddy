// Live bodies render from their actual cells. Keep the earlier illustration only for unmigrated snapshots.
(function(root){
  'use strict';
  function mount(canvas,read,{lab=false,surface,resetButton,muscles=false}={}){
    let view=null;
    const ctx=canvas.getContext('2d'),reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)');
    let frame,last=0,tick=-1,updated=0,x=0,y=0,dx=0,dy=0,angle=0,heading=0,phase=0,extension=.4,flare=.3;
    const sin=Math.sin,cos=Math.cos,pi=Math.PI;
    function oval(x,y,w,h,color,a=0){
      ctx.beginPath();ctx.ellipse(x,y,w,h,a,0,2*pi);ctx.fillStyle=color;ctx.fill();
    }
    function line(points,color,width){
      ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    function draw(now){
      frame=root.requestAnimationFrame(draw);
      if(document.hidden||canvas.hidden||!canvas.clientWidth||now-last<(reduced?.matches?500:view&&!lab&&!muscles?15:33))return;
      const dt=Math.min(.1,(now-last)/1000);last=now;
      const s=read(),l=s?.live,h=l?.body?.org?.h;
      if(l?.body?.unified===2&&root.AriUnifiedView){
        view??=root.AriUnifiedView.liveSurface(canvas,{lab,surface,resetButton,muscles});
        view.render(s,now,reduced?.matches);return;
      }
      if(view){view.dispose();view=null;}
      const w=canvas.clientWidth,H=canvas.clientHeight,d=Math.min(2,root.devicePixelRatio||1);
      if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(H*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(H*d);}
      ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,H);
      if(!h){tick=-1;return;}
      if(tick!==s.tick){
        const first=tick<0,travel=Math.hypot(h[0]-dx,h[1]-dy);
        if(!first&&travel>.002)heading=Math.atan2(h[1]-dy,h[0]-dx);
        else if(first)heading=-(l.lastChoice<4?l.lastChoice:0)*pi/2-.16;
        dx=h[0];dy=h[1];
        if(first||reduced?.matches){x=dx;y=dy;angle=heading;}
        tick=s.tick;updated=now;
      }
      const age=(now-updated)/1000,rest=l.lastChoice===4||age>(lab?14:36),still=reduced?.matches;
      const ease=still?1:1-Math.exp(-dt*(lab?1.1:.29));
      x+=(dx-x)*ease;y+=(dy-y)*ease;
      angle+=Math.atan2(sin(heading-angle),cos(heading-angle))*(still?1:dt*2.6);
      const activity=Math.min(1,(l.nav?.lastThrust||0)*13);
      extension+=((rest?.06:.62+.35*activity)-extension)*(still?1:dt*2.5);
      flare+=(Math.min(1,.25+2*l.fatigue+.6*(l.hab?.lastPressure||0))-flare)*(still?1:dt*2);
      if(!still)phase+=dt*(1.25+extension*3.1);
      const scale=Math.min(w,H)/315,ox=w*(.5+.21*Math.tanh(x/3)),oy=H*((lab?.5:.455)-.16*Math.tanh(y/3));
      ctx.save();ctx.translate(ox,oy);ctx.rotate(-angle);ctx.scale(scale,scale);
      ctx.lineCap='round';ctx.lineJoin='round';
      const glow=ctx.createRadialGradient(0,0,1,0,0,112);
      glow.addColorStop(0,lab?'#22b8f952':'#3ebaff36');glow.addColorStop(1,'#348cfd00');
      oval(0,0,112,112,glow);
      // Paired limbs move in diagonal sets. The centerline bends into a
      // compact larval curl at rest and extends into a tapered swimmer.
      const spine=[];
      let X=45+16*extension,Y=0;
      for(let i=0;i<=32;i++){
        const u=i/32,a=.92*(1-extension)*u*2.6+(.14+.36*extension)*sin(phase-u*7)*(.4+u);
        const r=(i<4?20+2*i:25*Math.pow(1-(i-4)/29,.87))*(1+.055*sin(phase-u*10))*(1.16-.2*extension);
        spine.push({X,Y,r,a});X-=(4.4+extension*1.1)*cos(a);Y+=(4.4+extension*1.1)*sin(a);
      }
      // Open a broad translucent mantle under load, retract it at rest.
      const span=extension*flare;
      for(const side of [-1,1]){
        const root=spine[5],tip=spine[19];
        const sail=ctx.createLinearGradient(0,0,0,side*76);
        sail.addColorStop(0,'#256ae8b0');sail.addColorStop(1,'#aa7cff49');
        ctx.beginPath();ctx.moveTo(root.X,root.Y);
        ctx.bezierCurveTo(root.X-12,root.Y+side*(20+span*72),tip.X-18,tip.Y+side*(15+span*54),tip.X,tip.Y);
        ctx.fillStyle=sail;ctx.fill();ctx.strokeStyle='#69cad6ad';ctx.lineWidth=1;ctx.stroke();
      }
      for(const side of [-1,1])for(const i of [7,16]){
        const b=spine[i],stride=side*(i===7?1:-1)*sin(phase)*extension;
        ctx.save();ctx.translate(b.X,b.Y);ctx.rotate(-b.a);
        const knee=[-11+stride*8,side*(b.r+10)],foot=[-22+stride*14,side*(b.r+16+stride*4)];
        line([[0,0],knee,foot],'#293eae',10);line([[0,0],knee,foot],'#51d6ed',5);
        for(let j=-1;j<=1;j++)line([foot,[foot[0]-6+j*5,foot[1]+side*(6-j*j)]],'#48bbdc',2.7);
        ctx.restore();
      }
      for(let i=32;i>=0;i--){
        const {X,Y,r,a}=spine[i];
        const skin=ctx.createLinearGradient(X,Y-r,X,Y+r);
        skin.addColorStop(0,'#4261de');skin.addColorStop(.35,'#5de2ee');skin.addColorStop(.73,'#168ad5');skin.addColorStop(1,'#4531a3');
        oval(X,Y,r+1,r,skin,-a);
      }
      for(let i=5;i<30;i+=2){
        const {X,Y,r,a}=spine[i];oval(X,Y,2.7,Math.max(1,r*.22),'#c6fff6aa',-a);
        for(const k of [-1,1])oval(X+k*r*.57*sin(a),Y+k*r*.57*cos(a),1.6,1.6,'#ddfffe');
      }
      ctx.translate(spine[0].X,0);
      for(const k of [-1,1])for(let j=0;j<3;j++){
        const a=k*(1.08+j*.42+.12*sin(phase+j)),length=35+flare*14-j*2;
        ctx.save();ctx.translate(-8,k*13);ctx.rotate(a);
        for(let u=10;u<length;u+=4)for(const side of [-1,1])
          line([[u,0],[u+5,side*7*sin(u/length*pi)]],lab?'#e69dff':'#955de9',2.4);
        line([[0,0],[length,0]],'#9668ef',4);oval(length,0,3.4,3.4,lab?'#ffc2ea':'#e77ab7');ctx.restore();
      }
      const face=ctx.createRadialGradient(9,-6,1,0,0,33);
      face.addColorStop(0,'#d9fff4');face.addColorStop(.57,'#51e8ed');face.addColorStop(1,'#3455c9');
      oval(0,0,25,30,face);
      for(const k of [-1,1]){
        oval(10,17*k,7,6.5,'#e7ffff');oval(11,17*k,5.8,5.4,'#101846');oval(13,17*k-2,2,1.8,'white');
        for(let j=0;j<3;j++)oval(-5-j*4,k*(11+j*2),1.4,1.4,'#dffefa');
      }
      line([[18,-5],[16,0],[18,5]],'#236398',1.7);
      ctx.restore();
    }
    frame=root.requestAnimationFrame(draw);
    return ()=>{view?.dispose();root.cancelAnimationFrame(frame);ctx.clearRect(0,0,canvas.width,canvas.height);};
  }
  root.AriForm={mount};
})(globalThis);

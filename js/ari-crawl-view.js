// The mechanical side view follows the current steering axis, head to the right.
// Local node positions and thickening come from the same solved strain field.
(function(root){
  "use strict";
  function draw(canvas,s,t,travel){
    const ctx=canvas.getContext('2d'),u=Math.min(1,Math.max(0,t))*48;
    const a=s.frames[Math.floor(u)],b=s.frames[Math.ceil(u)],mix=(x,y)=>x+(y-x)*(u%1);
    const free=s.frames.at(-1).offset;
    const shift=mix(a.offset,b.offset)+(s.d-free)*t;
    const px=420,mid=550;
    const x=a.local.map((v,i)=>mid+px*(mix(v,b.local[i])+shift-s.d*t));
    const strain=a.strain.map((v,i)=>mix(v,b.strain[i]));
    ctx.save();ctx.scale(canvas.width/1100,canvas.height/490);
    function oval(x,y,rx,ry,color){
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    }
    function label(str,x,y,color,size=21){
      ctx.fillStyle=color;ctx.font='600 '+size+'px Inter, Arial, sans-serif';ctx.fillText(str,x,y);
    }
    const bg=ctx.createRadialGradient(595,210,10,560,230,660);
    bg.addColorStop(0,'#123d52');bg.addColorStop(1,'#050e21');
    ctx.fillStyle=bg;ctx.fillRect(0,0,1100,490);
    label(s.title||"ARI   /   49      •      AXIAL VIEW",38,49,"#94c5df",19);
    label(s.moving?'CONTRACTION   '+s.bandName:'REST',810,49,'#75f5d1',19);
    const ground=297,phase=(travel+s.d*t)*px;
    for(let i=0;i<230;i++){
      const gx=((i*149.2-phase)%1150+1150)%1150-25;
      const gy=ground+4+(i*31%61);
      oval(gx,gy,1+i%5,1+i%3,'rgba(93,209,197,'+(.09+.15*(i%4)/4)+')');
    }
    for(let i=0;i<16;i++){
      const gx=i*84-(phase%168);
      ctx.fillStyle='#356479';ctx.fillRect(gx,ground+67,2,i%2?9:15);
    }
    oval(mid,ground,395,17,'#03132199');
    const radii=x.map((_,i)=>{
      const stretch=1-((strain[i-1]||0)+(strain[i]||0))/2;
      return (i===0?18:i===1?34:i===10?39:i===9?51:46)/Math.sqrt(stretch);
    });
    const center=i=>ground-radii[i];
    // Rounded translucent hydrostatic sections. Cross-sectional area
    // increases in inverse proportion to segment length.
    for(let i=0;i<10;i++){
      const left=x[i],right=x[i+1],r=(radii[i]+radii[i+1])/2,cy=ground-r;
      const a=strain[i],cx=(left+right)/2;
      const skin=ctx.createLinearGradient(cx,cy-r,cx,ground);
      skin.addColorStop(0,'#bafcf2');skin.addColorStop(.14,'#57d4cc');
      skin.addColorStop(.5,'#1a849c');skin.addColorStop(.85,'#235377');skin.addColorStop(1,'#519fac');
      oval(cx,cy,(right-left)/2+r*.66,r,skin);
      oval(cx,cy-2,(right-left)/2+r*.58,r*.90,'rgba(59,240,200,'+(a*.83)+')');
      oval(cx-3,cy-r*.68,(right-left)*.32,r*.081,'#d2ffff99');
      for(let j=0;j<5;j++)oval(cx+(j-2)*6,cy+r*(.24+.15*Math.sin(i+j)),2.8,2.5,'#c4ffec66');
    }
    ctx.lineCap='round';
    for(const [w,color] of [[12,'#153c62bb'],[4,'#9cebd9']]){
      ctx.beginPath();x.forEach((v,i)=>ctx.lineTo(v,center(i)+1));ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke();
    }
    x.forEach((v,i)=>{
      const y=center(i),q=Math.min(1,(mix(a.friction[i],b.friction[i])-1)/2);
      oval(v,y,9,9,'#124863');oval(v,y,5,5,'#c8fff6');
      if(q>0){
        ctx.shadowBlur=12;ctx.shadowColor='#ffd48b';
        oval(v,ground+3,6+12*q,3+q,'rgba(255,210,123,'+q+')');ctx.shadowBlur=0;
      }
    });
    const tip=x.at(-1);
    oval(tip+24,center(10)-12,6,6,'#d1fff5');
    label('GRIP',38,438,'#ffd18c',20);
    label('Motor cells   '+s.muscles,220,438,'#bfdef0',22);
    label('Travel   '+(travel+s.d*t).toFixed(3),520,438,'#bfdef0',22);
    label('Cells   '+s.cells,875,438,'#bfdef0',22);
    ctx.restore();
  }
  function mount(read){
    const get=id=>document.getElementById(id);
    const canvas=get('crawlCanvas'),run=get('crawlRun'),stop=get('crawlStop'),slip=get('crawlSlip'),status=get('crawlStatus');
    let worker=null,frame=0,total=0,progress=0;
    function finish(message){
      worker?.terminate();worker=null;cancelAnimationFrame(frame);
      run.disabled=!read();stop.disabled=true;slip.disabled=false;status.textContent=message;
    }
    function reset(){
      finish('Start a local copy from the current shared state.');
      canvas.hidden=true;canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);run.disabled=true;
    }
    stop.onclick=()=>finish('Trial stopped. Shared Ari unchanged.');
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&worker)stop.click();});
    run.onclick=()=>{
      const state=read();if(!state||worker)return;
      run.disabled=slip.disabled=true;stop.disabled=false;total=progress=0;
      status.textContent='Preparing the first contraction…';canvas.hidden=true;
      const fail=()=>finish('Trial unavailable. Refresh the lab and try again.');
      try{
        worker=new Worker('js/ari-crawl-worker.js?v=49.0');
        const current=worker;
        current.onerror=()=>{if(worker===current)fail();};
        current.onmessage=({data:s})=>{
          if(worker!==current)return;
          canvas.hidden=false;
          s.bandName=['I','II','III'][s.band];
          const start=performance.now(),reduced=root.matchMedia('(prefers-reduced-motion: reduce)').matches;
          function play(now){
            if(worker!==current)return;
            const t=Math.min(1,(now-start)/1350);
            draw(canvas,s,reduced?1:t,total);
            if(t<1){frame=requestAnimationFrame(play);return;}
            total+=s.d;progress+=s.progress;
            const text=s.step+'/24 · Travel '+total.toFixed(3)+' · Toward food '+progress.toFixed(3)+' · Energy + reserve '+s.stock.toFixed(3);
            if(s.step===24)finish(text+' · Complete. Shared Ari unchanged.');
            else {status.textContent=text;current.postMessage({});}
          }
          play(start);
        };
        current.postMessage({state,slip:slip.checked});
      }catch{fail();}
    };
    return {reset,ready(){if(!worker)run.disabled=!read();}};
  }
  root.AriCrawlView=Object.freeze({mount,draw});
})(globalThis);

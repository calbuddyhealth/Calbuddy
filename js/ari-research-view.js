(function(root){
  'use strict';
  function mount(read){
    const get=id=>document.getElementById('research'+id);
    const run=get('Run'),stop=get('Stop'),pick=get('Gait'),canvas=get('Canvas'),status=get('Status'),table=get('Results');
    let worker=null,frame=0;
    function finish(text){
      worker?.terminate();worker=null;cancelAnimationFrame(frame);
      pick.disabled=false;stop.disabled=true;run.disabled=!read();status.textContent=text;
    }
    function reset(){
      finish('Choose a research gait to compare.');run.disabled=true;canvas.hidden=table.hidden=true;
      table.tBodies[0].replaceChildren();canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
    }
    function discard(){finish('Trial stopped. Shared Ari unchanged.');}
    stop.onclick=discard;
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&worker)discard();});
    get('Panel').addEventListener('toggle',e=>{if(!e.target.open&&worker)discard();});
    run.onclick=()=>{
      const state=read();if(!state||worker)return;
      canvas.hidden=table.hidden=true;
      run.disabled=pick.disabled=true;stop.disabled=false;status.textContent='Preparing four matched copies…';
      const name=pick.selectedOptions[0].textContent;
      const fail=()=>finish('Trial unavailable. Shared Ari unchanged.');
      try{
        const current=worker=new Worker('js/ari-research-worker.js?v=51.0');
        current.onerror=()=>{if(worker===current)fail();};
        current.onmessage=({data})=>{
          if(current!==worker)return;
          const {rows,step,flags,improved}=data;
          const chosen=rows[3],s=chosen.sample;
          s.title='ARI   /   51    •    '+name.toUpperCase();
          const start=performance.now(),reduced=root.matchMedia('(prefers-reduced-motion: reduce)').matches;
          canvas.hidden=table.hidden=false;
          function play(now){
            if(current!==worker)return;
            const t=reduced?1:Math.min(1,(now-start)/1200);
            root.AriCrawlView.draw(canvas,s,t,chosen.summary.distance-s.d);
            if(t<1){frame=requestAnimationFrame(play);return;}
            const body=table.tBodies[0];body.replaceChildren();
            rows.forEach(({summary:v},i)=>{
              const row=body.insertRow();
              for(const x of [['R49','Spacing','R50',name][i],v.progress.toFixed(4),v.harvest.toFixed(4),v.cost.toFixed(4),v.stock.toFixed(4),v.muscle])row.insertCell().textContent=x;
            });
            if(step<6){status.textContent=step+'/6 cycles completed.';current.postMessage({});return;}
            const verdict=flags.length?'Lower performance on '+flags.join(', ')+'.':
              improved?'Promising in this short trial.':'No clear improvement in food progress.';
            finish('6/6 cycles · '+verdict+' Shared Ari unchanged.');
          }
          play(start);
        };
        current.postMessage({state,strategy:pick.value});
      }catch{fail();}
    };
    return {reset,ready(){if(!worker)run.disabled=!read();}};
  }
  root.AriResearchView=Object.freeze({mount});
})(globalThis);

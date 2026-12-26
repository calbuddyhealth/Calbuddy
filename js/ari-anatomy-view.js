(function(root){
  'use strict';
  function draw(canvas,s){
    const c=canvas.getContext('2d');
    c.save();c.scale(canvas.width/1120,canvas.height/560);
    c.fillStyle='#071629';c.fillRect(0,0,1120,560);
    function text(value,x,y,size,color='#dcecff'){
      c.fillStyle=color;c.font='600 '+size+'px Inter, Arial, sans-serif';c.fillText(value,x,y);
    }
    const cells=s.cells.slice().sort((a,b)=>a[2]-b[2]);
    const bounds=[0,1].map(j=>{
      const a=cells.map(v=>v[j]);return [Math.min(...a),Math.max(...a)];
    });
    const scale=410/Math.max(3,...bounds.map(([a,b])=>b-a+1));
    const pos=([x,y])=>[270+(x-(bounds[0][0]+bounds[0][1])/2)*scale,274-(y-(bounds[1][0]+bounds[1][1])/2)*scale];
    const circle=(cell,r)=>{c.beginPath();c.arc(...pos(cell),r,0,Math.PI*2);};
    c.strokeStyle='#16324a';c.lineWidth=1;
    for(let j=65;j<500;j+=36){
      c.beginPath();c.moveTo(42,j);c.lineTo(495,j);c.moveTo(j,63);c.lineTo(j,485);c.stroke();
    }
    for(const cell of cells){
      const motor=cell[3]===7;
      circle(cell,Math.max(3,Math.min(12,scale*.28)));
      c.fillStyle=motor?'#64f4e8':'#5086ad';
      c.globalAlpha=motor?.9:Math.max(.15,Math.min(.68,.38+cell[2]*.04));c.fill();
    }
    c.globalAlpha=1;
    for(const cell of cells.filter(v=>v[5])){
      c.lineWidth=4;c.strokeStyle='#ffbf62';circle(cell,16);c.stroke();
    }
    text('ARI   /   50     •     TOP VIEW',42,42,21,'#9dc4e1');
    text('Muscle',42,526,22,'#64f4e8');text('Edited cell',215,526,22,'#ffbf62');
    text('CYCLE   '+s.step+' / 8',540,48,22,'#77e8da');
    text(s.trial.cells+' cells',540,110,40);
    text('R49',744,172,21);text('Spacing',850,172,21);text('R50',997,172,21,'#77e8da');
    [['Travel','distance'],['To food','progress'],['Harvest','harvest'],['Motor cells','muscle'],['Energy¹','stock']].forEach(([name,key],i)=>{
      const y=218+i*50;
      text(name,540,y,22,'#accee6');
      [s.base,s.fixed,s.trial].forEach((arm,j)=>text(key==='muscle'?String(arm[key]):arm[key].toFixed(4),[744,850,997][j],y,21,j===2?'#77e8da':'#dcecff'));
    });
    text('¹ Includes reserve',540,473,19,'#accee6');
    text(s.changed+' edited   /   '+s.differences.length+' still different',540,526,23,'#ffbf62');
    c.restore();
  }
  function mount(read){
    const get=id=>document.getElementById(id);
    const resume=get('anatomyResume'),run=get('anatomyRun'),stop=get('anatomyStop'),canvas=get('anatomyCanvas'),status=get('anatomyStatus');
    let worker=null;
    function finish(msg){
      worker?.terminate();worker=null;resume.disabled=true;run.disabled=!read();stop.disabled=true;status.textContent=msg;
    }
    function reset(){
      finish('Ready for an owner trial.');run.disabled=true;
      canvas.hidden=true;canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
    }
    resume.onclick=()=>{
      if(!worker||resume.disabled)return;
      resume.disabled=true;status.textContent='Comparing from the retained local copy…';
      worker.postMessage({resume:true});
    };
    function discard(){finish('Stopped. Trial copies discarded.');}
    stop.onclick=discard;
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&worker)discard();});
    get('anatomyPanel').addEventListener('toggle',e=>{if(!e.target.open&&worker)discard();});
    run.onclick=()=>{
      const state=read();if(!state||worker)return;
      run.disabled=true;stop.disabled=false;stop.textContent='Stop';canvas.hidden=true;
      status.textContent='Comparing three copies of the same snapshot…';
      try{
        const current=worker=new Worker('js/ari-anatomy-worker.js?v=50.0');
        current.onerror=()=>{if(worker===current)finish('Trial unavailable. No shared changes.');};
        current.onmessage=({data:s})=>{
          if(worker!==current)return;
          draw(canvas,s);canvas.hidden=false;
          const line=s.step+'/8 · '+s.changed+' muscle cells edited · '+s.differences.length+' positions differ from spacing alone. ';
          if(s.step<8){status.textContent=line;current.postMessage({});return;}
          const note=s.flags.length?'Regression detected in '+s.flags.join(', ')+'.':
            !s.differences.length?'No lasting position difference in this run.':
            s.trial.progress>s.fixed.progress?'Progress beat spacing alone. Longer testing needed.':'No extra progress over spacing alone.';
          const name=['R49','Spacing alone','R50'][s.choice];
          status.textContent=line+note+' '+name+' retained locally. Shared Ari unchanged.';
          resume.disabled=false;stop.textContent='Discard trial';
        };
        current.postMessage({state});
      }catch{finish('Trial unavailable. No shared changes.');}
    };
    return {reset,ready(){if(!worker)run.disabled=!read();}};
  }
  root.AriAnatomyView=Object.freeze({draw,mount});
})(globalThis);

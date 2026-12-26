// One-time development trial on a clone. The regular contact solver owns every subsequent pose.
(function(root){
  "use strict";
  function sites(n){
    const points=[];
    for(let x=-25;x<=17;x++)for(let y=-13;y<=13;y++)for(let z=-5;z<=5;z++){
      const t=Math.abs(y);
      let score=Math.min(
        Math.hypot((x-10)/4.6,y/5,z/2.6),
        Math.hypot((x-1)/10,y/3.6,z/2.35),
        Math.hypot((x+6)/5,y/3,z/2.1));
      if(x<=-5&&x>=-23){
        const w=1+(x+23)*.105;
        score=Math.min(score,Math.hypot((y-1.6*Math.sin((x+5)*.27))/w,z/(w*.76),.13));
      }
      // Paired jointed limbs, toes and lateral head branches.
      for(const base of [-6,5])if(t>=1&&t<=9)
        score=Math.min(score,Math.hypot((x-base+(t>6?(t-6)*.95:0))/1.38,z/1.22,.2));
      if(t>=9&&t<=10)for(const base of [-9,2])score=Math.min(score,Math.hypot((x-base)/2.2,z,.35));
      if(t>=3&&t<=8)for(const k of [-1,1])score=Math.min(score,Math.hypot((x-9-k*(t-3)*.65)/1.12,z,.29));
      points.push({x,y,z,score});
    }
    return points.sort((a,b)=>a.score-b.score).slice(0,n);
  }
  function develop(state){
    const M=root.AriMechanogenesis,B=root.AriMorphogenesis;
    const b=state.live.body,{g,net,e}=B.geometry(b),ids=net.ids;
    if(ids.length<850||ids.length>1000)throw Error('Requires a mature body');
    const slots=sites(ids.length),p=[],used=new Set();
    const role=k=>ids.filter(i=>B.kind(g[i])===k);
    const assign=(i,j)=>{const {x,y,z}=slots[j];p[i]=[x*.8125,y*.8125,z*.75];used.add(j);};
    function fill(list,rank){
      const available=slots.map((s,j)=>({j,v:rank(s)})).filter(o=>!used.has(o.j)).sort((a,b)=>a.v-b.v);
      list.forEach((i,k)=>assign(i,available[k].j));
    }
    fill(role(1),s=>s.x*s.x+s.y*s.y+s.z*s.z);
    const limb=({x,y,z})=>!z&&Math.abs(y)>=2&&Math.abs(y)<=9&&[-6,5].includes(x+Math.max(0,Math.abs(y)-6));
    fill(role(7),({x,y,z})=>limb({x,y,z})?-1:Math.abs(z)*2+Math.abs(Math.abs(y)-1)+Math.max(0,x-10)+.03*Math.abs(x));
    fill(role(4),({x,y,z})=>(!z&&Math.abs(y)===6&&[-5,6].includes(x))?-1:Math.abs(z-1)+Math.abs(Math.abs(y)-1)+.035*Math.abs(x));
    fill(role(3),({x,y,z})=>!z&&[4,7,9].includes(Math.abs(y))&&[-5,6].includes(x+Math.max(0,Math.abs(y)-6))?-1:Math.abs(z+1)+Math.abs(Math.abs(y)-1)+.02*Math.abs(x));
    fill(ids.filter(i=>[2,5,6].includes(B.kind(g[i]))),s=>s.score);
    const copy=structuredClone(state);
    copy.live.body.unified=1;copy.live.body.mech=M.pack(g,p,e,0);
    const decoded=B.hydrate(copy.live.body);
    if(B.inspect(decoded).n!==ids.length)throw Error('Disconnected anatomy '+B.inspect(decoded).n+'/'+ids.length);
    return copy;
  }
  root.AriCellBody=Object.freeze({develop,sites});
})(globalThis);

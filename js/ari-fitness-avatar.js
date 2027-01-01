// The ten figures in the ARI XP sprite sheet are illustrative design anchors.
// All measurement inputs are current, from the signed-in My Goals profile.
(function(root){
  "use strict";
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const muscles=['low','average','high'],frames=['small','medium','large'];
  const anchors=[
    // center x, BMI, muscle offset, frame offset
    [143,21,0,-1],[388,26,0,0],[625,26,1,0],[860,26,1,1],[1110,34,0,1]
  ];
  function build(profile){
    if(!profile||!['male','female'].includes(profile.sex))return null;
    const w=Number(profile.weight_lbs),h=Number(profile.height_in);
    if(!(w>=50&&w<=1000&&h>=36&&h<=96))return null;
    const bmi=w/(h*h)*703;
    const mi=muscles.indexOf(profile.avatar_muscularity),fi=frames.indexOf(profile.avatar_frame);
    const muscle=mi<0?0:mi-1,frame=fi<0?0:fi-1;
    const index=bmi>=31+(muscle===1?3:0)?4:muscle===1?(frame===1?3:2):bmi<23.5?0:1;
    const [cx,reference,m,f]=anchors[index];
    const female=profile.sex==='female';
    return {sex:profile.sex,bmi,index,cx:female?cx:[138,386,623,860,1110][index],
      top:female?262:739,height:female?476:505,
      delta:clamp(bmi,17,43)-reference,muscle:muscle-m,frame:frame-f,
      defaults:mi<0||fi<0};
  }
  // Smoothly vary the silhouette down the figure. Preserve head and footwear.
  function widthAt(model,y){
    const {delta:d,muscle:m,frame:f}=model;
    const knots=[
      [0,1],[.15,1],[.24,1+.008*d+.048*m+.053*f],
      [.31,1+.009*d+.046*m+.05*f],[.405,1+.017*d-.026*m+.036*f],
      [.51,1+.013*d+.032*f],[.61,1+.011*d+.03*m+.034*f],
      [.76,1+.006*d+.018*m+.025*f],[.9,1+.004*d+.012*m+.015*f],[.96,1],[1,1]
    ];
    for(let i=1;i<knots.length;i++){
      const [b,v]=knots[i],[a,u]=knots[i-1];
      if(y<=b){const t=clamp((y-a)/(b-a),0,1);return clamp(u+(v-u)*t*t*(3-2*t),.81,1.19);}
    }
    return 1;
  }
  function draw(canvas,img,model){
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Canvas unavailable');
    canvas.width=264;canvas.height=model.height;
    // Keep each crop inside its column, clear of captions and rules.
    for(let row=0;row<model.height;row++){
      const width=218*widthAt(model,row/model.height);
      ctx.drawImage(img,model.cx-109,model.top+row,218,1,(264-width)/2,row,width,1);
    }
  }
  let image=null,key='',userId=null;
  function reset(){
    key='';
    const canvas=document.getElementById('fitnessAvatar');
    if(canvas){canvas.hidden=true;canvas.width=264;canvas.removeAttribute('aria-label');}
    document.getElementById('fitnessIntro')?.classList.remove('has-avatar');
    const label=document.getElementById('buildLabel');
    if(label)label.textContent='Set up your avatar in My Goals';
  }
  function bind(id){
    if(id!==userId){userId=id;reset();}
  }
  function render(context){
    if(!userId||context?.userId!==userId)return;
    const p=context.profile;
    if(!p||p.id!==userId){reset();return;}
    const model=build(p);
    if(!model){reset();return;}
    const next=JSON.stringify(model);
    if(next===key)return;
    key=next;
    const canvas=document.getElementById('fitnessAvatar');
    const label=document.getElementById('buildLabel');
    const display=()=>{
      if(next!==key||userId!==context.userId||!canvas||!label)return;
      try{
        draw(canvas,image,model);
        const bmi=model.bmi.toFixed(1);
        canvas.setAttribute('aria-label','Illustrative '+model.sex+' fitness avatar, current BMI '+bmi);
        label.textContent='BMI '+bmi+' · '+(model.defaults?'Estimated build · Edit':'Edit build');
        canvas.hidden=false;
        document.getElementById('fitnessIntro').classList.add('has-avatar');
      }catch{reset();}
    };
    if(!image){
      image=new Image();
      image.onerror=()=>{image=null;reset();};
      image.src='assets/images/ari-build.webp?v=83';
    }
    if(image.complete&&image.naturalWidth)display();else image.onload=display;
  }
  root.AriFitnessAvatar=Object.freeze({build,widthAt,draw,bind,render});
})(globalThis);

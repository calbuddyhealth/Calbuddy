// Athletic Ari. The two portraits share a single locally rendered reference sheet.
(function(root){
  "use strict";
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const muscles=['low','average','high'],frames=['small','medium','large'];
  function build(profile){
    if(!profile||!['male','female'].includes(profile.sex))return null;
    const w=Number(profile.weight_lbs),h=Number(profile.height_in);
    if(!(w>=50&&w<=1000&&h>=36&&h<=96))return null;
    const bmi=w/(h*h)*703;
    const mi=muscles.indexOf(profile.avatar_muscularity),fi=frames.indexOf(profile.avatar_frame);
    const female=profile.sex==='female';
    const tone=Number(profile.avatar_tone);
    return {sex:profile.sex,bmi,tone:Number.isInteger(tone)&&tone>=1&&tone<=6?tone:0,cx:female?285:732,top:female?76:40,
      height:female?674:720,sourceWidth:female?414:470,
      delta:clamp(bmi,17,43)-24,muscle:mi<0?0:mi-1,frame:fi<0?0:fi-1,
      defaults:mi<0||fi<0};
  }
  // Anchor at the neck and vary shoulder, rib, waist and hip widths smoothly.
  function widthAt(model,y){
    const {delta:d,muscle:m,frame:f}=model;
    const neck=model.sex==='female'?.38:.29;
    const knots=[
      [0,1],[neck,1],[neck+.115,1+.006*d+.06*m+.065*f],
      [.6,1+.008*d+.048*m+.055*f],[.78,1+.016*d-.036*m+.04*f],
      [1,1+.011*d+.02*m+.055*f]
    ];
    for(let i=1;i<knots.length;i++){
      const [b,v]=knots[i],[a,u]=knots[i-1];
      if(y<=b){const t=clamp((y-a)/(b-a),0,1);return clamp(u+(v-u)*t*t*(3-2*t),.8,1.31);}
    }
    return 1;
  }
  // Use warm chroma to isolate exposed skin. Preserve the source shading,
  // black hair, white fabric, blue trim and bright specular reflections.
  const palette=[null,[245,208,184],[225,173,145],[199,141,105],
    [166,105,75],[124,75,55],[85,50,39]];
  // Source-space boundaries for exposed arms, neck and waist on the two
  // portraits. Each row contains y and left/right edges in sheet pixels.
  const regions={
    male:[
      [[105,685,741],[130,664,754],[179,653,781],[196,667,767],[216,678,768],[255,681,780],[262,676,786],[276,687,774],[286,707,756],[292,725,739]],
      [[287,617,622],[302,568,630],[324,549,629],[368,534,616],[407,537,611],[462,523,606],[525,500,590],[760,495,578]],
      [[290,842,850],[320,844,919],[372,859,930],[417,855,923],[466,849,934],[535,867,958],[679,884,964],[721,910,962],[732,914,915]]
    ],
    female:[
      [[180,283,305],[220,237,329],[264,229,345],[297,255,335],[315,275,340],[340,274,349],[355,264,354],[400,258,344],[416,271,330],[423,291,308]],
      [[358,241,249],[376,161,242],[394,154,235],[430,148,205],[461,148,194],[490,150,198],[519,146,209],[548,140,213],[615,115,201],[750,91,151]],
      [[361,369,371],[378,367,450],[410,372,459],[454,396,455],[481,396,450],[511,386,448],[598,391,465],[750,436,484]],
      [[540,278,300],[545,235,338],[554,217,362],[600,210,369],[617,209,363],[629,258,321],[632,283,307]]
    ]
  };
  function tint(data,tone,model){
    const target=palette[tone];
    if(!target)return;
    for(const region of regions[model.sex]){
      for(let j=1;j<region.length;j++){
        const [y0,l0,r0]=region[j-1],[y1,l1,r1]=region[j];
        for(let y=y0;y<Math.min(y1,model.top+model.height);y++){
          const row=y-model.top,t=(y-y0)/(y1-y0),scale=widthAt(model,row/model.height);
          const left=310+(l0+(l1-l0)*t-model.cx)*scale;
          const right=310+(r0+(r1-r0)*t-model.cx)*scale;
          for(let x=Math.ceil(left);x<right;x++){
            const i=(row*620+x)*4,r=data[i],g=data[i+1],b=data[i+2];
            const bright=r*.3+g*.6+b*.1;
            const edge=clamp(Math.min(x-left,right-x)/4,0,1);
            const warmth=clamp((r-b+24)/50,0,1);
            const amount=edge*warmth*clamp((bright-23)/44,0,1)*clamp((249-bright)/42,0,1);
            const light=bright/164,highlight=Math.pow(Math.max(0,(light-1)*1.8),1.5);
            for(let c=0;c<3;c++){
              const value=target[c]*Math.min(light,1)+(255-target[c])*highlight;
              const detail=data[i+c]-bright-[33,-9,-31][c]*light;
              data[i+c]+=amount*(value+.52*detail-data[i+c]);
            }
          }
        }
      }
    }
  }
  function draw(canvas,img,model){
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Canvas unavailable');
    canvas.width=620;canvas.height=model.height;
    const sw=model.sourceWidth;
    for(let row=0;row<model.height;row++){
      const width=sw*widthAt(model,row/model.height);
      ctx.drawImage(img,model.cx-sw/2,model.top+row,sw,1,(canvas.width-width)/2,row,width,1);
    }
    if(model.tone){
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
      tint(pixels.data,model.tone,model);
      ctx.putImageData(pixels,0,0);
    }
  }
  let image=null,key='',userId=null;
  function reset(){
    key='';
    const canvas=document.getElementById('fitnessAvatar');
    if(canvas){canvas.hidden=true;canvas.width=620;canvas.removeAttribute('aria-label');}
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
      image.src='assets/images/athletic-ari.webp?v=84';
    }
    if(image.complete&&image.naturalWidth)display();else image.onload=display;
  }
  root.AriFitnessAvatar=Object.freeze({build,widthAt,tint,draw,bind,render});
})(globalThis);

// Port of Shane Riddle's 3-segment SNS_Worm_Sim.m. See docs/ARI_R51_LICENSES.txt.
// 1 ms forward Euler. Record normalized axial length rather than video.
export function simulate(){
  const R=20,eps=.1,D=.01;
  const m=v=>1/(1+Math.exp(.05*(R-v)));
  const h=v=>1/(1+.5*Math.exp(.05*v));
  const tau=v=>300*h(v)*Math.sqrt(.5*Math.exp(.05*v));
  const na=R/(m(R)*h(R)*(110-R));
  const syn=(-D+na*m(D)*h(D)*(110-D))/(D+40);
  const g32=(40*syn*eps/((eps+R)*R)-1+syn*eps/R)/(1-194/(R+eps));
  const g24=R/((194/R-1)*(R+eps));
  const g31=(40*syn*(R+eps)/(eps*R)-1-syn*(R+eps)/R)/(1+40/eps);
  const g34=194*g24*(R+eps)/(40*R);
  const gate=v=>Math.min(1,Math.max(0,v/R));
  const length=x=>Math.sqrt(14.6**2-x**2);
  const low=length(11),high=length(6.5);
  let state=[0,1,2].map(j=>[j?-eps:R,j?R+eps:0,j?R:0,0,h(R),h(0),j?11:6.5]);
  const samples=[];
  for(let t=0;t<5000;t++){
    state=state.map(([a,b,c,d,i,k,x],j)=>{
      const update=(v,z,source)=>v+(-v+na*m(v)*z*(110-v)+source)/5;
      const u=update(a,i,(gate(b)*syn+gate(c)*g31)*(-40-a)+(t===0&&j===0?1:0));
      const v=update(b,k,gate(a)*syn*(-40-b)+gate(c)*g32*(194-b));
      const w=c+(-c+.5*gate(state[(j+2)%3][3])*(-40-c)+(length(x)<=low+.01?R:0))/5;
      const y=d+(-d+gate(b)*g24*(194-d)+gate(c)*g34*(-40-d))/5;
      const target=Math.min(R,Math.max(-R,v-u))*4.5/(2*R)+8.75;
      const speed=1.3*(target-x)*2*Math.PI*20/60/300;
      return [u,v,w,y,i+(h(a)-i)/tau(a),k+(h(b)-k)/tau(b),
        x+(x<=6.5?Math.max(0,speed):x>=11?Math.min(0,speed):speed)];
    });
    samples.push(state.map(s=>(length(s[6])-low)/(high-low)));
  }
  return samples;
}

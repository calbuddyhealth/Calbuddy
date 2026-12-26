// One bounded local replay. No session, storage or network data access.
importScripts(...['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime','crawl'].map(n=>'ari-'+n+'.js?v=49.0'));
let state,trial,steps=0;
self.onmessage=({data})=>{
  if(data.state){
    state=data.state;
    trial=AriCrawl.create({gripScale:data.slip?0:1});
  }
  if(!state||steps>=24)return;
  const {next,sample}=trial.step(state);
  state=next;
  self.postMessage({...sample,step:++steps,cells:AriMorphogenesis.inspect(next.live.body).n,stock:next.energy+next.live.reserve});
};

"use strict";
importScripts("ari-genesis-engine.js?v=1.0.0");
self.onmessage=event=>{
  if(event.data?.type!=="run")return;
  try{
    const result=self.AriGenesis.run(event.data.config,p=>self.postMessage({type:"progress",...p}));
    self.postMessage({type:"result",result});
  }catch(e){self.postMessage({type:"error",message:e.message||"Experiment failed."});}
};

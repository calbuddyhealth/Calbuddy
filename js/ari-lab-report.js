// Local-only, versioned owner lab report. Does not run experiments, sync, transmit or mutate the organism.
(function(root){
  "use strict";
  const copy=x=>JSON.parse(JSON.stringify(x));
  const label=(arr,index)=>arr[index]??null;
  const pairs=(labels,values)=>Object.fromEntries(labels.map((name,i)=>[name,values[i]]));
  function liveReport(state,status,probes=[]){
    if(!state?.live)throw new Error("Live organism is not ready.");
    const l=state.live,b=l.body,m=root.AriMorphogenesis,cm=root.AriCommunication,sm=root.AriSemiogenesis,body=m.inspect(b),c=l.comm;
    const dictionary=cm.dictionary(c).map(d=>({...d,patterns:[label(cm.PATTERNS,d.first),...(d.second?[label(cm.PATTERNS,d.second)]:[])],observedNeed:label(cm.NEEDS,d.need),helpfulResponse: d.action?label(cm.RESPONSES,d.action):null,needWindows:pairs(cm.NEEDS,d.needCounts)}));
    const lexicon=sm.inspect(l.semi).map(d=>({...d,event:{...d.event,meaning:label(sm.EVENTS,d.event.guess)},sector:{...d.sector,meaning:label(sm.SECTORS,d.sector.guess)}}));
    const signalTotals=c.stats.slice(1).reduce((sum,row)=>sum.map((v,i)=>v+row[i]),[0,0,0]);
    return {
      origin:"live-account-organism",syncStatus:status,runtimeVersion:root.AriLifeRuntime.VERSION,modelRevision:7,
      summary:{tick:state.tick,energy:state.energy,reserve:l.reserve,fatigue:l.fatigue,homeostaticImbalance:l.drive,forecastError:l.forecastError,activeCycles:l.activeCycles,dormantCycles:l.dormantCycles,lastAction:state.lastAction,environment:l.challenge,remainingInterventionCycles:l.remaining,cellCount:body.n,cellCeiling:body.limit,tissueClusters:body.tissues,depthSpan:body.depthSpan,depthLayers:body.depthLayers,habitatZ:body.z,integratedMuscles:body.integratedMuscle,contractileCells:body.counts[7],habitatDistance: l.nav.distance,habitatRegions:l.nav.seen.toString(2).replaceAll("0","").length,motorTrials:l.nav.n.reduce((a,b)=>a+b,0),learnedSigns:lexicon.length,signCapacity:sm.MAX,signalWindows:signalTotals[0],helpfulResponses:signalTotals[2],provisionalMeanings:dictionary.filter(d=>d.need>=0).length,eligibleLanguageChoices:l.languageEffects[0],languageChangedChoices:l.languageEffects[1]},
      cognitiveCoupling:{...root.AriLifeRuntime.cognitiveSummary(state),interpretation:"Completed chat evidence: measured provider output/reasoning tokens, reported missing evidence and verified durable-memory writes. Revision 7 adds optional model-estimated semantic appraisal and learned experience profiles. Bounded, decaying demand affects simulated energy, fatigue, sensory and transport needs; no raw topics, emotion diagnoses or shape commands. Appraisal is a functional estimate, not proof of awareness. No raw chat or raw turn identifiers stored."},
      navigation:{...l.nav,regions:Array.from({length:16},(_,i)=>({region:i+1,visited:Boolean(l.nav.seen&(1<<i)),sampled:Boolean(l.nav.sampled&(1<<i)),blocked:Boolean(l.nav.blocked&(1<<i)),harvestEstimate:l.nav.sampled&(1<<i)?"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_".indexOf(l.nav.atlas[i])/63:null})),rewardDefinition:"Measured progress toward chosen resource minus contraction and drag energy cost; only motor attempts train."},
      physiology:{adaptation:{...l.adaptation,scoreDefinition:"lower is better: homeostatic imbalance, forecast error, fatigue, energy deficit and waste"},reserveMaximum:root.AriLifeRuntime.RESERVE_MAX,needs:pairs(cm.NEEDS,cm.needs(state)),cellNeeds:pairs(m.names.slice(2),b.needs),cellTypes:pairs(m.names,body.counts),bodyMetrics:body},
      language:{responseWindowActiveCycles:cm.WINDOW,activeWindow:c.w?{remainingActiveCycles:c.w[2],pattern:label(cm.PATTERNS,c.w[0]),need:label(cm.NEEDS,c.w[1]),visible:Boolean(c.w[3]),trial:Boolean(c.w[4])}:null,dictionary,lexicon,outputCombinations:cm.combinations(c).map(d=>({...d,needLabel:label(cm.NEEDS,d.need),firstPattern:label(cm.PATTERNS,d.first),secondPattern:d.second?label(cm.PATTERNS,d.second):null})),signalOutcomes:c.stats.map((d,i)=>({pattern:label(cm.PATTERNS,i),completed:d[0],responses:d[1],helpful:d[2]})),visibilityTrials:c.control.map((d,i)=>({arm:i?"visible":"muted",completed:d[0],responses:d[1],helpful:d[2]})),recentSignalOutcomes:c.trace.map(([tick,pattern,need,visible,response,reduction,reward,trial,second=0])=>({tick,pattern:label(cm.PATTERNS,pattern),secondPattern:second?label(cm.PATTERNS,second):null,need:label(cm.NEEDS,need),visible:Boolean(visible),response:label(cm.RESPONSES,response),needReduction:reduction,netReward:reward,trial:Boolean(trial)}))},
      recentCycles:l.observations.map(([tick,energy,reserve,fatigue,action,env,cognition])=>({tick,energy,reserve,fatigue,action:action===4?"rest":"forage "+(action+1),environment:["stable","shift","scarcity"][env],thinking:Boolean(cognition)})),
      matchedFunctionProbes:probes,state
    };
  }
  function build({live,controlled=[],genesis=[],legacy=null,now=Date.now()}){
    if(!live?.state?.live)throw new Error("Live organism is not ready.");
    return copy({
      format:"ari-xp-owner-lab-report",schemaVersion:1,exportedAt:new Date(now).toISOString(),
      scope:"Current account organism snapshot and owner-device experiment results only.",
      interpretation:["Live organism and isolated experiments are distinct; do not pool their outcomes.","Need associations are provisional; evidence counts decay, and visibility observers are not blinded.","Recent cycle and signal histories are bounded windows, not lifetime logs.","Matched function comparisons use one simulated cycle and do not modify live state. Revision 7 adds semantic appraisal and associative expectation profiles; revision 6 adds conversation-driven physiological demand; compare functional measurements to previous revisions with caution. Revision 5 introduces three-dimensional cellular contact and locomotion; earlier planar distances and tissue metrics are not directly comparable. The spatial atlas remains a horizontal 16-region map.","Trait selection revision 2 uses a composite lived-cycle score; prior accepted/rejected counters are retained, but a partial older trial is restarted.","The synthetic runtime seed and experiment seeds are retained for reproducibility. No account ID, access token or conversation history is included."],
      summary:{...live.summary,controlledRuns:controlled.length,genesisRuns:genesis.length,matchedFunctionProbes:live.matchedFunctionProbes.length},
      live,isolated:{controlled,genesis,legacy}
    });
  }
  function filename(now=Date.now()){return "ari-lab-report-"+new Date(now).toISOString().replace(/[:.]/g,"-")+".json";}
  root.AriLabReport=Object.freeze({liveReport,build,filename});
})(globalThis);

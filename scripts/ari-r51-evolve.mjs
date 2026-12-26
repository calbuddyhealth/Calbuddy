// Low fidelity, deterministic MAP-Elites. No full body or service calls here.
import fs from 'node:fs';
import '../js/ari-crawl.js';
import '../js/ari-research-seeds.js';
import '../js/ari-research.js';
const samples=JSON.parse(fs.readFileSync(process.argv[2]));
if(!samples.length)throw Error('No active training samples');
const archive=new Map(),sum=a=>a.reduce((a,b)=>a+b,0);
let seed=51;
function random(){seed=(1664525*seed+1013904223)>>>0;return seed/2**32;}
function evaluate(genes){
  let score=0,duty=0,contrast=0;
  for(const x of samples){
    const w=AriResearch.wave(x,genes);
    const f=AriCrawl.stroke(x.drive,x.grip,x.width,false,x.lengths,w);
    score+=Math.min(f.at(-1).offset,.33,x.work*65);
    duty+=sum(w.map(row=>row.filter(u=>u>.5).length))/490;
    contrast+=sum(w.map(row=>Math.abs(row[1]-row[8])))/49;
  }
  if(!Number.isFinite(score))throw Error('Bad score');
  const key=[Math.floor(40*duty/samples.length),Math.floor(20*contrast/samples.length)].join(',');
  if(!archive.has(key)||archive.get(key).score<score)archive.set(key,{genes,score});
}
Object.values(AriResearch.seeds).forEach(evaluate);
for(let i=0;i<160;i++){
  const parent=[...archive.values()][Math.floor(random()*archive.size)];
  const child=parent.genes.slice(),j=Math.floor(random()*3);
  child[j]=+Math.max(j===2?.85:0,Math.min(j===2?1.45:1,child[j]+(random()-.5)*.6)).toFixed(4);
  evaluate(child);
}
const best=[...archive.values()].sort((a,b)=>b.score-a.score)[0];
console.error('archive',archive.size,'score',best.score,'samples',samples.length);
console.log('// R51 offline selection. See scripts/ari-r51-evolve.mjs.\nglobalThis.AriElite=Object.freeze({genes:Object.freeze('+JSON.stringify(best.genes)+')});');

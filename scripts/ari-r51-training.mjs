import fs from 'node:fs';
for(const n of ['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime','crawl'])await import('../js/ari-'+n+'.js');
let s=JSON.parse(fs.readFileSync(process.argv[2])).live.state;
const samples=[];
const trial=AriCrawl.create({anatomical:true,profile:x=>{samples.push(x);return null;}});
for(let i=0;i<12;i++)s=trial.step(s).next;
process.stdout.write(JSON.stringify(samples));

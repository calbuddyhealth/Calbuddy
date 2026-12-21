import fs from 'node:fs';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';
const s=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).live.state;
const L=AriLifeRuntime;
const before=JSON.stringify(s),started=performance.now();const rows=L.organProbe(s);
if(JSON.stringify(s)!==before)throw Error('Probe mutated input');
fs.writeFileSync(process.argv[3],JSON.stringify({tick:s.tick,elapsedMs:performance.now()-started,rows},null,2));
console.log('Completed',rows.length,'rows;',rows.filter(x=>x.available).length,'available');

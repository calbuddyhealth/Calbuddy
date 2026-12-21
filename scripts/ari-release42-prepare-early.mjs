import fs from 'node:fs';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
// Offline compatibility fixture, not a live migration or a restoration.
const raw=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).live.state;
const L=AriLifeRuntime,B=AriMorphogenesis;
assert.equal(raw.live.v,L.VERSION);
const defaults=L.create('offline-compatibility-fixture',raw.updatedAt).live;
const body=B.hydrate(raw.live.body);
let s={...raw,live:{...defaults,...raw.live,body,comm:AriCommunication.hydrate(raw.live.comm),semi:AriSemiogenesis.hydrate(raw.live.semi),nav:raw.live.nav||{...defaults.nav,distance:B.inspect(body).distance}}};
for(let i=0;i<48;i++)s=L.step(s);
fs.writeFileSync(process.argv[3],JSON.stringify({live:{state:s}}));
console.log({tick:s.tick,cells:B.inspect(s.live.body).n,pressure:B.inspect(s.live.body).pressure});

// Rebuild homepage scripts after editing any listed source.
// Preserve line boundaries for automatic semicolon insertion.
import {readFileSync, writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
for(const name of ['ari-organogenesis','ari-form','ari-life-3d','ari-communication','ari-life-runtime','ari-mechanogenesis','ari-morphogenesis','ari-home-view']){
  const source=readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8');
  if(source.includes('`')||source.includes('/*'))throw Error('Multiline literals and block comments require a parser');
  let output=source.split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('//')).join('\n')+'\n';
  if(name==='ari-home-view'){
    const mesh=readFileSync(new URL('../js/ari-axolotl-gl.js',import.meta.url),'utf8');
    output=mesh.split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('//')).join('\n')+'\n'+output;
  }
  new Script(output);
  writeFileSync(new URL('../js/'+name+'.min.js',import.meta.url),output);
}

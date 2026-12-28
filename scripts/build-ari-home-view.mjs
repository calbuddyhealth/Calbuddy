// Run after editing js/ari-home-view.js. This single-file packer only
// handles the renderer's restricted source style. Preserve newlines for ASI.
import {readFileSync, writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
const source=readFileSync(new URL('../js/ari-home-view.js',import.meta.url),'utf8');
if(source.includes('`')||source.includes('/*'))throw Error('Multiline literals and block comments require a parser');
const output=source.split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('//')).join('\n')+'\n';
new Script(output);
writeFileSync(new URL('../js/ari-home-view.min.js',import.meta.url),output);

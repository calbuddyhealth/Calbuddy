// Rebuild homepage scripts after editing any listed source.
// Preserve line boundaries for automatic semicolon insertion.
import {readFileSync, writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
const require=createRequire(import.meta.url);

// Optional build-only compression. Install @babel/parser@7 and @babel/traverse@7
// with --no-save, or use the existing Playwright development installation.
// Leave property names, shorthand, mutable bindings and test hooks untouched.
function compact(code){
  let parse,traverse;
  try{
    const parser=require('@babel/parser');
    traverse=require('@babel/traverse').default;
    parse=text=>parser.parse(text);
  }catch(e){
    if(e.code!=='MODULE_NOT_FOUND')throw e;
    try{
      const tools=require(join(dirname(require.resolve('playwright/package.json')),'lib/transform/babelBundle.js'));
      parse=text=>tools.babelParse(text,'home.js',false);
      traverse=tools.traverse;
    }catch{
      console.warn('Building without optional local name compression');
      return code;
    }
  }
  const source=parse(code);
  const scopes=new Set(),names=new Set(['if','in','do','of','as']);
  const alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  traverse(source,{
    enter(path){if(path.scope)scopes.add(path.scope);},
    Identifier(path){names.add(path.node.name);}
  });
  const ranges=[],next=new Map();
  for(const scope of scopes){
    let i=next.get(scope.parent)||0;
    next.set(scope,i);
    const entries=Object.entries(scope.bindings).sort((a,b)=>b[1].references-a[1].references);
    for(const [name,binding] of entries){
      if(name.length<=2||!binding.constant||['root','rootFan','model','pose','travel','feeding','limbPose','waterPose','swimStep','spineMap','coach','constrain','bodySprings'].includes(name))continue;
      const {identifier,path,referencePaths}=binding;
      if(path.isPattern()||path.parent.shorthand||path.node.id?.type?.endsWith('Pattern')||referencePaths.some(p=>p.parent.shorthand))continue;
      const ids=[identifier,...referencePaths.map(p=>p.node)];
      if(ids.some(x=>code.slice(x.start,x.end)!==name))continue;
      let key;
      do{
        if(i>=52*52)throw Error('Too many local bindings');
        key=alphabet[i%52]+alphabet[Math.floor(i/52)];
        i++;
      }while(names.has(key)||scope.hasBinding(key));
      next.set(scope,i);
      for(const n of ids)ranges.push([n.start,n.end,key]);
    }
  }
  let result='',offset=0;
  for(const [a,b,key] of ranges.sort((x,y)=>x[0]-y[0])){
    if(a<offset)throw Error('Overlapping bindings');
    result+=code.slice(offset,a)+key;
    offset=b;
  }
  result+=code.slice(offset);
  // Compare every identifier reference to the declaration it resolves to.
  // Reject any shadowing or changes to unbound names and property keys.
  function bindings(ast){
    const ids=new Map(),signature=[];
    traverse(ast,{Identifier(p){
      const b=(p.isReferencedIdentifier()||p.isBindingIdentifier())&&p.scope.getBinding(p.node.name);
      if(b&&!ids.has(b))ids.set(b,ids.size);
      signature.push(b?ids.get(b):p.node.name);
    }});
    return JSON.stringify(signature);
  }
  if(bindings(source)!==bindings(parse(result)))throw Error('Binding mismatch in homepage bundle');
  return result;
}
for(const name of ['ari-organogenesis','ari-form','ari-life-3d','ari-communication','ari-life-runtime','ari-mechanogenesis','ari-morphogenesis','ari-home-view']){
  const source=readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8');
  if(source.includes('`')||source.includes('/*'))throw Error('Multiline literals and block comments require a parser');
  let output=source.split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('//')).join('\n')+'\n';
  if(['ari-morphogenesis','ari-form','ari-mechanogenesis','ari-organogenesis'].includes(name))output=compact(output);
  if(name==='ari-home-view'){
    const mesh=readFileSync(new URL('../js/ari-axolotl-gl.js',import.meta.url),'utf8');
    output=mesh.split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('//')).join('\n')+'\n'+output;
    output=compact(output);
  }
  new Script(output);
  writeFileSync(new URL('../js/'+name+'.min.js',import.meta.url),output);
}

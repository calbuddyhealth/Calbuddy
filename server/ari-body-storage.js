import {deflateSync,inflateSync} from 'node:zlib';

// Allow for JSONB separator spaces. Leave small legacy rows unchanged.
export const storageBytes=s=>Buffer.byteLength(JSON.stringify(s).replace(/[,:]/g,'$& '));
const limit=65536,maxOutputLength=192*1024;
export function packState(s){
  if(storageBytes(s)<=54000)return s;
  const b=s.live.body,raw=Buffer.from(JSON.stringify(b));
  if(raw.length>maxOutputLength)throw Error('Body exceeds decoder bound');
  const body={codec:'zlib1',bytes:raw.length,data:deflateSync(raw,{level:1}).toString('base64')};
  const row={...s,live:{...s.live,body}};
  if(storageBytes(row)>limit)throw Error('Snapshot exceeds storage bound');
  return row;
}
export function unpackState(s){
  const b=s.live.body;
  if(!b.codec && !b.data && !b.bytes)return s;
  if(b.codec!=='zlib1'||typeof b.data!=='string'||b.data.length>limit)throw Error('Invalid body encoding');
  const raw=inflateSync(Buffer.from(b.data,'base64'),{maxOutputLength});
  if(raw.length!==b.bytes)throw Error('Incorrect body length');
  const body=JSON.parse(raw);
  if(body.v!==1||![441,1000,1500].includes(body.grid?.length))throw Error('Invalid decoded body');
  return {...s,live:{...s.live,body}};
}

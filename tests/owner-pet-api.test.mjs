import test from "node:test";
import assert from "node:assert/strict";
import handler from "../server/ari-owner-pet.js";
import {createBrain,validBrain} from "../js/owner-pet-brain.mjs";

const owner="11111111-1111-4111-8111-111111111111";
const other="22222222-2222-4222-8222-222222222222";
const keys=["SUPABASE_URL","SUPABASE_ANON_KEY","SUPABASE_SERVICE_ROLE_KEY","ARI_OWNER_USER_ID","ARI_OWNER_EMAIL"];
function response(){return {statusCode:0,payload:null,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(x){this.payload=x;return this;}};}
function row(){return {user_id:owner,seed:123,name:"Pet",born_at:"2026-12-12T00:00:00Z",updated_at:"2026-12-12T00:00:00Z",interactions:0,mutations:0,revision:0,brain:createBrain(123),history:[]};}
async function fixture(fn){
 const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]])),fetchBefore=globalThis.fetch;
 Object.assign(process.env,{SUPABASE_URL:"https://fixture.invalid",SUPABASE_ANON_KEY:"anon",SUPABASE_SERVICE_ROLE_KEY:"service",ARI_OWNER_USER_ID:owner,ARI_OWNER_EMAIL:""});
 let pet=null,calls=[],forceConflict=false;
 globalThis.fetch=async (url,options={})=>{
   const u=new URL(url);const method=options.method||"GET";
   calls.push({path:u.pathname,query:u.search,method});
   if(u.pathname==="/auth/v1/user"){const token=options.headers.Authorization;return Response.json({id:token==="Bearer owner"?owner:other,email:"fixture@example.invalid"});}
   assert.equal(u.pathname,"/rest/v1/ari_owner_pet");
   assert.equal(options.headers.Authorization,"Bearer service");
   if(method==="GET"){assert.equal(u.searchParams.get("user_id"),"eq."+owner);return Response.json(pet?[pet]:[]);}
   if(method==="POST"){const data=JSON.parse(options.body);assert.equal(data.user_id,owner);pet=pet||{...row(),...data};return Response.json([pet]);}
   if(method==="PATCH"){assert.equal(u.searchParams.get("user_id"),"eq."+owner);assert.equal(u.searchParams.get("revision"),"eq."+pet.revision);if(forceConflict)return Response.json([]);pet={...pet,...JSON.parse(options.body)};return Response.json([pet]);}
   throw new Error("unexpected request");
 };
 async function call(method,token,body){const res=response();await handler({method,headers:token?{authorization:"Bearer "+token}:{},body},res);return res;}
 try{await fn({call,calls,setConflict:()=>{forceConflict=true;}});}finally{globalThis.fetch=fetchBefore;for(const k of keys){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}}
}
test("pet route fails closed without owner session and body flags cannot grant access",()=>fixture(async({call,calls})=>{
 assert.equal((await call("GET")).statusCode,401);
 assert.equal((await call("POST","other",{action:"adopt",ownerMode:true,user_id:owner})).statusCode,403);
 assert.equal(calls.filter(c=>c.path.includes("/rest/")).length,0);
}));
test("owner adoption is stable, feedback persists, and stale/concurrent writes conflict",()=>fixture(async({call,setConflict})=>{
 let r=await call("GET","owner");assert.equal(r.statusCode,200);assert.equal(r.payload.pet,null);
 r=await call("POST","owner",{action:"adopt"});assert.equal(r.statusCode,200);const p=r.payload.pet;assert.ok(validBrain(p.brain));
 r=await call("POST","owner",{action:"adopt"});assert.equal(r.payload.pet.seed,p.seed);
 r=await call("POST","owner",{action:"pet",revision:0});assert.equal(r.statusCode,200);assert.equal(r.payload.pet.brain.steps,1);assert.equal(r.payload.pet.seed,p.seed);
 assert.equal((await call("POST","owner",{action:"mutate",revision:0})).statusCode,409);
 setConflict();assert.equal((await call("POST","owner",{action:"mutate",revision:1})).statusCode,409);
 r=await call("GET","owner");assert.equal(r.payload.pet.revision,1);assert.equal(r.payload.pet.born_at,p.born_at);
}));
test("malformed request and unsupported method are rejected",()=>fixture(async({call})=>{
 assert.equal((await call("POST","owner","{")).statusCode,400);
 assert.equal((await call("DELETE","owner")).statusCode,405);
}));

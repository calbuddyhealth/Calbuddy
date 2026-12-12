import { createBrain, evolve } from "../js/owner-pet-brain.mjs";
import { randomInt } from "node:crypto";
import { verifyOwnerRequest, setOwnerSecurityHeaders, sendOwnerAuthorizationError } from "./ari-owner-auth.js";

export default async function handler(req,res) {
  setOwnerSecurityHeaders(res);
  if (!["GET","POST"].includes(req.method)) {
    res.setHeader("Allow","GET, POST");
    return res.status(405).json({error:"Method not allowed"});
  }
  const auth = await verifyOwnerRequest(req);
  if (!auth.authorized) return sendOwnerAuthorizationError(res,auth);
  const url = String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/,"");
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) return res.status(503).json({error:"Pet storage unavailable"});
  const root = url + "/rest/v1/ari_owner_pet";
  const filter = "?user_id=eq."+encodeURIComponent(auth.user.id);
  const headers = {apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"application/json"};
  async function db(path,options={}) {
    const response = await fetch(root+path,{...options,headers:{...headers,...options.headers},cache:"no-store",signal:AbortSignal.timeout(8000)});
    if(!response.ok) throw new Error("storage");
    return response.json();
  }
  try {
    let [pet] = await db(filter+"&limit=1");
    if(req.method==="GET") return res.status(200).json({pet:pet||null,serverTime:Date.now()});
    let body;
    try { body = typeof req.body==="string"?JSON.parse(req.body):req.body; } catch { return res.status(400).json({error:"Invalid JSON"}); }
    if(!body||typeof body!=="object"||Array.isArray(body))return res.status(400).json({error:"Invalid request"});
    if(!["adopt","pet","explore","mutate","rename"].includes(body.action))return res.status(400).json({error:"Unknown action"});
    if(body.action==="adopt"){
      if(!pet){
        const seed=randomInt(1,2147483647);
        await db("?on_conflict=user_id",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify({user_id:auth.user.id,seed,brain:createBrain(seed)})});
        [pet]=await db(filter+"&limit=1");
      }
      return res.status(200).json({pet,serverTime:Date.now()});
    }
    if(!pet)return res.status(409).json({error:"Adopt first"});
    if(body.revision!==pet.revision)return res.status(409).json({error:"State changed. Reopen habitat to refresh."});
    const patch={revision:pet.revision+1,updated_at:new Date().toISOString()};
    const history=Array.isArray(pet.history)?pet.history.slice(-29):[];
    if(body.action==="rename"){
      const name=typeof body.name==="string"?body.name.trim():"";
      if(!name||name.length>40)return res.status(400).json({error:"Name must contain 1–40 characters"});
      patch.name=name;
    }
    if(body.action==="pet")patch.interactions=pet.interactions+1;
    if(body.action==="mutate"||body.action==="explore")patch.mutations=pet.mutations+1;
    if(["pet","mutate","explore"].includes(body.action))patch.brain=evolve(pet,body.action,Date.now());
    patch.history=[...history,{action:body.action,at:patch.updated_at}];
    const [saved]=await db(filter+"&revision=eq."+pet.revision,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify(patch)});
    if(!saved)return res.status(409).json({error:"State changed. Reopen habitat to refresh."});
    return res.status(200).json({pet:saved,serverTime:Date.now()});
  } catch {
    return res.status(503).json({error:"Pet state could not be loaded or saved. No reset was performed."});
  }
}

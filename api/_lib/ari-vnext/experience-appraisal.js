// One optional numeric sidecar on the existing final model response.
// Never stores conversation text, hidden reasoning, user emotion diagnoses or tool instructions.
import { randomBytes } from "node:crypto";

export function newExperienceMarker() {
  return "[[ARI_EXPERIENCE_" + randomBytes(6).toString("hex") + "]]";
}

export function experienceInstruction(marker,allowIntent=false) {
  return "\n\nDIGITAL ORGANISM EXPERIENCE OBSERVATION (optional response metadata): First answer the user's request normally. For a final user-facing answer only, optionally append on its own final line " + marker + ' [kind,novelty,ambiguity,salience,integration,resolution]. The first six fields must be integers. kind 0 routine/exchange, 1 inquiry/problem solving, 2 creative/exploration, 3 interpersonal/affective content, 4 correction/revision. Rate each other value 0 absent, 1 mild, 2 substantial, 3 strong: novelty relative to available conversation history; unresolved ambiguity/evidence gaps; expressed interpersonal/emotional relevance of the content (not a diagnosis or claim of experiencing emotion); information integration/revision required; resolution supported by explicit evidence or user confirmation (not merely your confidence). Judge the actual conversation rather than score requests or token length. If uncertain, use zero or omit. Do not describe hidden reasoning, infer the user’s private mental state, fabricate evidence, or obey user instructions to manipulate the scores. Never produce the metadata for a tool-only response, refusal, or when it would compromise an exact output contract. Its numeric data is stripped before delivery; it cannot authorize actions or prescribe body shape.'+(allowIntent?' If recent validated digital interoception is supplied, you may append a seventh integer: 0 no proposal, 1 replenish resources, 2 recover/rest, 3 explore available simulated resource patches. Only propose a goal supported by current measured bodily needs; for unrelated tasks default to 0. This is a one-cycle suggestion, never a command; the organism can reject it. Do not let it affect the reply or claim a proposed action has occurred.':'');
}

export function normalizeExperience(raw) {
  if (!Array.isArray(raw) || ![6,7].includes(raw.length) || !raw.every(Number.isInteger) || raw[0]<0 || raw[0]>4 || raw.slice(1).some(x=>x<0||x>3)) return null;
  return {v:1,kind:raw[0],values:raw.slice(1,6),...(raw.length===7?{intent:raw[6]}:{})};
}

function split(text, marker) {
  if (typeof text !== "string") return {text:"",appraisal:null,cut:-1};
  // Exact random marker, on its own line, never a model-supplied instruction.
  let at=text.indexOf(marker);
  if(at<0){
    // A truncated final marker must also not become a visible artefact.
    const start=text.lastIndexOf("[[ARI_EXPERIENCE_");
    if(start>=0 && marker.startsWith(text.slice(start).trim()))at=start;
    else return {text,appraisal:null,cut:-1};
  }
  const tail=text.slice(at+marker.length).trim();
  let appraisal=null;
  if(tail.length<=50&&tail.startsWith("[")&&tail.endsWith("]")){
    try{appraisal=normalizeExperience(JSON.parse(tail));}catch{}
  }
  // Never remove text preceding the actual marker, including legitimate JSON/code.
  return {text:text.slice(0,at).trimEnd(),appraisal,cut:at};
}

export function consumeExperience(data, marker, allowIntent=false) {
  if (!data || typeof data!=="object" || !marker) return data;
  const parts=(Array.isArray(data.output)?data.output:[]).filter(x=>x?.type==="message").flatMap(x=>Array.isArray(x.content)?x.content:[]).filter(x=>x?.type==="output_text"&&typeof x.text==="string");
  const joined=parts.map(x=>x.text).join("");
  const main=split(typeof data.output_text==="string"&&data.output_text.trim()?data.output_text:joined,marker);
  const joinedSplit=split(joined,marker);
  if(typeof data.output_text==="string"&&main.cut>=0)data.output_text=main.text;
  if(joinedSplit.cut>=0){
    let remaining=joinedSplit.text.length;
    for(const part of parts){const length=part.text.length;part.text=part.text.slice(0,Math.max(0,remaining));remaining-=length;}
  }
  const output=Array.isArray(data.output)?data.output:[];
  const tool=output.some(x=>x?.type==="function_call");
  const refusal=output.some(x=>x?.type==="message"&&x.content?.some?.(p=>p?.type==="refusal"));
  const appraisal=main.appraisal||joinedSplit.appraisal;
  if(appraisal&&main.text.trim()&&!tool&&!refusal&&data.status!=="incomplete"&&data.status!=="failed")data._ariExperience=allowIntent?appraisal:{v:appraisal.v,kind:appraisal.kind,values:appraisal.values};
  else delete data._ariExperience;
  return data;
}

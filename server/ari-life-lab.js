// Owner-only synthetic model comparison; never receives member data, credentials, tools or arbitrary prompts.
const STRATEGIES = new Set(["adaptive","cautious","explorer"]);
const SCENARIOS = {
  stable:"One of four sectors usually provides more simulated resources; the favorable sector changes every 96 cycles.",
  shift:"One of four sectors provides more resources, but it moves every 28 simulated cycles.",
  scarcity:"The four sectors contain approximately half the usual simulated resources."
};
const STRATEGY_RULES = "adaptive: learning rate .24, exploration .32, rest threshold .34; cautious: learning rate .34, exploration .16, rest threshold .45; explorer: learning rate .21, exploration .60, rest threshold .30.";
const modelId = value => typeof value === "string" && /^[a-zA-Z0-9._/-]{1,100}$/.test(value) ? value : "";

export function lifeLabConfiguration(env = process.env) {
  const openaiModel = modelId(env.ARI_LIFE_OPENAI_MODEL || env.OPENAI_ARI_ADVANCED_MODEL || "gpt-5.6");
  const passModel = modelId(env.ARI_LIFE_TOKEN_PASS_MODEL);
  return { openai: Boolean(env.OPENAI_API_KEY && openaiModel),
    tokenPass: Boolean(env.ARI_LIFE_TOKEN_PASS_KEY && passModel.includes("/")),
    openaiModel, passModel };
}

export function parseLifeStrategy(text) {
  const value=String(text||"").trim().toLowerCase();
  if (STRATEGIES.has(value)) return value;
  try {const strategy=JSON.parse(value)?.strategy;if(STRATEGIES.has(strategy))return strategy;}catch{}
  throw new Error("Model did not return an allowed strategy. No automatic retry was made.");
}

async function choose(provider, scenario, prior, {env,fetchImpl}) {
  const config=lifeLabConfiguration(env), pass=provider==="Token Pass";
  const prompt="Synthetic artificial-life experiment. Choose exactly one strategy name from adaptive, cautious, explorer. Objective: increase simulated resource yield while reducing prediction errors and avoiding excessive rest. "+SCENARIOS[scenario]+" "+STRATEGY_RULES+(prior?" An independent first model chose "+prior+". Evaluate that choice and select the strategy you predict will perform best.":"")+" Return only the strategy name.";
  const endpoint=pass?"https://ai-gateway.vercel.sh/v1/chat/completions":"https://api.openai.com/v1/responses";
  const key=pass?env.ARI_LIFE_TOKEN_PASS_KEY:env.OPENAI_API_KEY, model=pass?config.passModel:config.openaiModel;
  const body=pass?{model,messages:[{role:"user",content:prompt}],max_tokens:512}:{model,input:prompt,max_output_tokens:512,store:false};
  let response;
  try{response=await fetchImpl(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});}
  catch{throw new Error(provider+" request failed or timed out. No fallback or retry was made.");}
  if(!response.ok)throw new Error(provider+" returned HTTP "+response.status+". Verify the model, scoped key, and remaining credits. No fallback was attempted.");
  const json=await response.json();
  const content=pass?json.choices?.[0]?.message?.content:
    (json.output_text||json.output?.flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join(""));
  return {provider,model:modelId(json.model)||model,strategy:parseLifeStrategy(content),
    usage: {input: Number(json.usage?.input_tokens||json.usage?.prompt_tokens)||0,output:Number(json.usage?.output_tokens||json.usage?.completion_tokens)||0}};
}

// Called only after server's verifyOwnerRequest; no new Vercel function or scheduled jobs.
export async function handleLifeLab(req,res,{env=process.env,fetchImpl=globalThis.fetch}={}) {
  const config=lifeLabConfiguration(env);
  if(req.method==="GET")return res.status(200).json({success:true,ownerOnly:true,providers:{openai:config.openai,tokenPass:config.tokenPass}});
  let body=req.body||{};
  if(typeof body==="string")try{body=JSON.parse(body);}catch{return res.status(400).json({success:false,error:"Invalid JSON."});}
  if(!body||!Object.hasOwn(SCENARIOS,body.scenario)||!["openai","token_pass","both"].includes(body.source))return res.status(400).json({success:false,error:"Select a predefined scenario and provider."});
  const wantsOpenAI=body.source!=="token_pass",wantsPass=body.source!=="openai";
  if((wantsOpenAI&&!config.openai)||(wantsPass&&!config.tokenPass))return res.status(503).json({success:false,error:"Requested model access is not configured. Token Pass requires its dedicated scoped key and an eligible model ID."});
  try{
    const strategies=[];
    if(wantsOpenAI)strategies.push(await choose("OpenAI",body.scenario,null,{env,fetchImpl}));
    if(wantsPass)strategies.push(await choose("Token Pass",body.scenario,strategies[0]?.strategy,{env,fetchImpl}));
    return res.status(200).json({success:true,strategies});
  }catch(error){return res.status(502).json({success:false,error:error.message||"Model experiment failed."});}
}

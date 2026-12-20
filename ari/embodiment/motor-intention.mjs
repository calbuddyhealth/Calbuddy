// ANSE V1 experimental motor-intention contract. No runtime side effects.
const ACTIONS = new Set(["seek_resource","rest","explore","stop"]);
export function validateIntention(input, observation, now = Date.now()) {
  if (!input || !observation || !Number.isSafeInteger(now)) return {ok:false,reason:"invalid"};
  if (!ACTIONS.has(input.action) || typeof input.id !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(input.id)) return {ok:false,reason:"invalid_intention"};
  if (!Number.isSafeInteger(observation.revision) || input.revision !== observation.revision) return {ok:false,reason:"stale_revision"};
  if (!Number.isSafeInteger(input.expiresAt) || input.expiresAt <= now || input.expiresAt > now+30000) return {ok:false,reason:"invalid_expiry"};
  if (!Number.isFinite(input.strength) || input.strength < 0 || input.strength > 1) return {ok:false,reason:"invalid_strength"};
  return {ok:true,intention:Object.freeze({id:input.id,action:input.action,revision:input.revision,expiresAt:input.expiresAt,strength:input.strength})};
}
// Acceptance is not execution. Caller must supply trusted observations,
// enforce owner authorization, replay protection and local arbitration.
// This module deliberately cannot mutate organism state or invoke OpenAI.

// ARI XP: deterministic, bounded artificial-life simulation. No network or AI calls.
(function (root) {
  "use strict";
  const VERSION = 1, STEP_MS = 4000, MAX_CATCHUP = 60;
  const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
  const finite = (n, fallback = 0) => typeof n === "number" && Number.isFinite(n) ? n : fallback;
  const unit = (n, fallback = 0) => clamp(finite(n, fallback));
  const count = (n, max = 10000000) => Math.floor(clamp(finite(n), 0, max));
  const SCENARIOS = Object.freeze(["stable", "shift", "scarcity"]);
  const STRATEGIES = Object.freeze({
    instinct: { learning: 0, curiosity: 0.18, rest: 0.28 },
    adaptive: { learning: 0.24, curiosity: 0.32, rest: 0.34 },
    cautious: { learning: 0.34, curiosity: 0.16, rest: 0.45 },
    explorer: { learning: 0.21, curiosity: 0.60, rest: 0.30 }
  });

  function seedFor(value) {
    let n = 2166136261;
    for (const ch of String(value)) { n ^= ch.charCodeAt(0); n = Math.imul(n, 16777619); }
    return n >>> 0 || 1;
  }

  function noise(seed, tick, channel = 0) {
    let n = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(channel + 1, 0x85ebca6b)) >>> 0;
    n ^= n >>> 16; n = Math.imul(n, 0x7feb352d); n ^= n >>> 15;
    n = Math.imul(n, 0x846ca68b); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }

  function create(seed, now = Date.now()) {
    return { version: VERSION, seed: seedFor(seed), tick: 0, updatedAt: now,
      energy: 0.72, stability: 0.78, curiosity: 0.54, growth: 0.12,
      predictionError: 0.5, memory: [0.5, 0.5, 0.5, 0.5], visits: [0, 0, 0, 0],
      direction: 0, contacts: 0, lastAction: "rest", reward: 0, discoveries: 0 };
  }

  function hydrate(raw, seed, now = Date.now()) {
    const initial = create(seed, now);
    if (!raw || raw.version !== VERSION || raw.seed !== initial.seed) return initial;
    const array = (values, fn, fallback) => Array.from({length: 4}, (_, i) => fn(values?.[i], fallback));
    return { ...initial, tick: count(raw.tick), updatedAt: clamp(finite(raw.updatedAt, now), 0, now),
      energy: unit(raw.energy, initial.energy), stability: unit(raw.stability, initial.stability),
      curiosity: unit(raw.curiosity, initial.curiosity), growth: unit(raw.growth, initial.growth),
      predictionError: unit(raw.predictionError, initial.predictionError),
      memory: array(raw.memory, unit, 0.5), visits: array(raw.visits, n => count(n), 0),
      direction: count(raw.direction, 3), contacts: count(raw.contacts),
      discoveries: count(raw.discoveries), reward: unit(raw.reward),
      lastAction: ["rest", "explore", "contact"].includes(raw.lastAction) ? raw.lastAction : "rest" };
  }

  function signal(seed, tick, sector, scenario) {
    const change = Math.floor(tick / (scenario === "shift" ? 28 : 96));
    const favored = (seed + change) % 4;
    const variation = noise(seed, tick, sector) * 0.18;
    const abundance = sector === favored ? 0.78 : 0.13 + 0.12 * noise(seed, change, sector);
    return clamp((abundance + variation) * (scenario === "scarcity" ? 0.52 : 1));
  }

  function step(state, options = {}) {
    const scenario = SCENARIOS.includes(options.scenario) ? options.scenario : "stable";
    const strategy = STRATEGIES[options.strategy] || STRATEGIES.adaptive;
    const tick = state.tick + 1, resting = options.dormant || state.energy < strategy.rest;
    const next = { ...state, tick, updatedAt: finite(options.now, state.updatedAt + STEP_MS),
      memory: [...state.memory], visits: [...state.visits] };
    if (resting) {
      next.energy = clamp(state.energy + 0.06);
      next.stability = clamp(state.stability + 0.035);
      next.curiosity = clamp(state.curiosity + 0.018);
      next.reward = 0; next.lastAction = "rest";
      return next;
    }
    const scores = state.memory.map((value, i) => (strategy.learning ? value : 0.5)
      + strategy.curiosity * Math.sqrt(Math.log(tick + 1) / (state.visits[i] + 1))
      + noise(state.seed, tick, i + 4) * 0.13);
    const direction = scores.indexOf(Math.max(...scores));
    const resource = signal(state.seed, tick, direction, scenario);
    const expected = strategy.learning ? state.memory[direction] : 0.5;
    const error = Math.abs(expected - resource);
    next.memory[direction] = clamp(expected + strategy.learning * (resource - expected));
    next.visits[direction] += 1;
    next.direction = direction; next.reward = resource; next.lastAction = "explore";
    next.predictionError = clamp(state.predictionError * 0.89 + error * 0.11);
    next.energy = clamp(state.energy - 0.085 + resource * 0.16);
    next.stability = clamp(state.stability * 0.98 + (1 - error) * 0.02);
    next.curiosity = clamp(state.curiosity * 0.975 + error * 0.025);
    next.growth = clamp(state.growth + resource * 0.0018);
    next.discoveries += state.visits[direction] === 0 ? 1 : 0;
    return next;
  }

  function catchUp(state, now = Date.now()) {
    const elapsed = clamp(Math.floor((now - state.updatedAt) / STEP_MS), 0, MAX_CATCHUP);
    let next = state;
    for (let i = 0; i < elapsed; i++) next = step(next, { dormant: true });
    return elapsed ? { ...next, updatedAt: now } : state;
  }

  function touch(state, now = Date.now()) {
    return { ...state, updatedAt: now, contacts: state.contacts + 1, lastAction: "contact",
      stability: clamp(state.stability + 0.025), curiosity: clamp(state.curiosity + 0.04) };
  }

  function trial(seed, scenario, strategy, cycles = 120) {
    let s = create(seed, 0), reward = 0, error = 0, rest = 0, exploration = 0;
    const samples = [];
    for (let i = 0; i < clamp(count(cycles), 1, 240); i++) {
      s = step(s, { scenario, strategy });
      reward += s.reward;
      if (s.lastAction === "rest") rest++;
      else { error += s.predictionError; exploration++; }
      if (i % 4 === 0) samples.push(s.energy);
    }
    return { strategy, cycles: s.tick, reward: reward / s.tick,
      predictionError: exploration ? error / exploration : null, restFraction: rest / s.tick,
      stability: s.stability, finalEnergy: s.energy, samples, discoveries: s.discoveries };
  }

  function suite(seed, scenario, strategy, replicates = 5) {
    const trials = Array.from({length: clamp(count(replicates), 1, 12)}, (_, i) => trial(seed + ":" + i, scenario, strategy));
    const fields = ["reward", "predictionError", "restFraction", "stability", "finalEnergy", "discoveries"];
    const metrics = Object.fromEntries(fields.map(field => {
      const values = trials.map(t => t[field]).filter(Number.isFinite);
      return [field, values.length ? values.reduce((a,b)=>a+b,0) / values.length : null];
    }));
    return { strategy, replicates: trials.length, cycles: trials[0].cycles, metrics, trials };
  }

  root.AriLife = Object.freeze({ VERSION, STEP_MS, SCENARIOS, STRATEGIES, clamp, noise, seedFor, create, hydrate, step, catchUp, touch, trial, suite });
})(globalThis);

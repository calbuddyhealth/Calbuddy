# R80 validation

Base R78 a29e8b9ef3a9c9a1ad9f2d6a083188c2b206e478. R79 is the experimental protocol. Run `node scripts/ari-r79-comparison.mjs` with Node 24 in an isolated process. For baseline comparison copy only the script to the same path in the base checkout. Run `node --test tests/ari-r80.test.mjs` for the additional controls.

## What changed

* Outcome ranking deduplicates repeated reports and experiment IDs. Agreement with completed trials determines the weight of a recalled direction for that hypothesis. Unresolved contrary accounts cancel. A single unverified memory remains fallible.
* The action selector retains the best alternative and the predicted energy plus reserve difference. This diagnostic measures a modeled tradeoff. It does not execute an alternate timeline or override safety decisions.
* Per-cycle private state records resource regrowth, consumption compared with withholding the harvest, and absolute unexpected changes since the prior snapshot. Quantities use 1/63 stock units. An unexplained change invalidates calibration history. The comparison cannot identify the external actor.
* After at least four prior observations, a patch forecast blends its sensory cue with a stock-adjusted prior estimate only when discounted past error beats the cue by more than 0.002. Observations are scored before updating. Sparse or stale history, challenges and low stocks restrict reuse.

## Local comparison

24 synthetic seeds, four energy pairs per seed, 32 background steps and 32 paired preference probes per seed. The prediction test advances each version independently and measures four patches over the next 16 steps. Repeated probes within a seed are correlated. The memory fixtures deliberately supply accurate or misleading information. They do not measure real user outcomes.

| Measurement | R78 | R80 |
|---|---:|---:|
| Low / high energy forage counts out of 96 each | 96 / 69 | 96 / 67 |
| Strategy switch with frustration, removed, restored | yes/no/yes | yes/no/yes |
| Memory correct out of 72, none / accurate / misleading | 36 / 60 / 12 | 36 / 60 / 12 |
| Forecast mean absolute error, 1536 probes | 0.0472805 | 0.0427231 |
| Lower error than reset within same run, seeds | 7 | 24 |
| Matched sequence confirmed, disruptions flagged | 24 / 72 | 24 / 72 |
| Different learned choices out of 768 pairs | 83 | 92 |
| Previously abundant / opposite selections | 351 / 254 | 349 / 247 |
| Background forage actions out of 768 | 523 | 525 |
| Harvest in simulation units | 26.8400 | 26.9601 |

The disruption test uses a constructed pending trace. It tests confirmation logic, not general causal understanding. All organisms harvested resources. No model, database, or live job was used. The new state is bounded. A 32-state sample added up to 146 JSON bytes for the learning object. Matched local step timings varied (384 pairs 5.48 vs 5.89 ms, 1024 pairs 4.63 vs 4.42 ms). No new scheduled work, requests or paid dependencies. Production cost parity has not been established. The validation branch is excluded from Vercel Git deployments.

# Ari R55 — continuous skin and 1,500 slots

The shared production lease upgrades the R54 body once. The original 1,000 ceiling becomes 1,500. Smaller owner limits remain in force. No cells are spawned by migration. Later owner changes persist. Fresh local founders still default to 1,000.

Paid repairs retain priority. The controller favors first coats adjacent to existing skin over extra layers and caps material at 0.10 per cycle, down from 0.12. Thickness and integrity change the surface smoothing and color on the home and lab views. The underlying cells, muscles and orbital inspection remain available. Coverage is weighted by exposure. Largest patch counts connected coated cells. Complete closure is not guaranteed.

## Matched shared-step replays

Use node scripts/ari-skin-check.mjs FILE CYCLES ENV ARM with a private pre-upgrade R54 snapshot containing live.state. Run each arm (base, skin) from the same file. Challenges start after four cycles. Numbers below show R54 → R55. Both source ticks had 914 cells. No births, losses or disconnected bodies were recorded. The motor test requires zero work and zero additional displacement during isolation.

| Start tick | Environment | Cycles | Coverage % | Largest patch | Connected muscles | Harvest | Energy plus reserve |
|---|---|---:|---|---|---|---|---|
| 27293 | stable | 40 | 66.50 → 84.92 | 118 → 387 | 144 → 144 | .8847 → .8833 | .8576 → .8596 |
| 27293 | shift | 16 | 60.08 → 80.22 | 64 → 356 | 140 → 142 | .3362 → .3339 | .8110 → .8432 |
| 27293 | scarcity | 16 | 57.25 → 68.92 | 62 → 79 | 140 → 140 | .2134 → .2134 | .6215 → .6217 |
| 27293 | motor | 16 | 55.94 → 65.36 | 56 → 65 | 145 → 145 | .2732 → .2732 | .8536 → .8538 |
| 27393 | stable | 24 | 77.37 → 87.19 | 137 → 376 | 149 → 149 | .4214 → .4213 | .8015 → .8021 |

Stable distance fell from 2.3513 to 2.3368 and transport reach fell from .9699 to .9401 in the first replay. Shift distance rose from .9504 to .9684 and transport reach rose from .9568 to .9875. These short, deterministic trials informed tuning. They cannot predict long-term performance or bills.

## Persistence

Legacy links keep their IDs. New high endpoints occupy a disjoint range. The database still enforces 65,536 bytes per document. Above a conservative 54,000-byte estimate the server compresses the body independently in each projection. The decoder bounds expansion and rejects damaged records. Once compressed rows exist, retain the decoder on rollback. No additional model requests, scheduler invocations, database operations or plan changes are required. Larger bodies may take more compute per step. Run node --test tests/ari-skin-capacity.test.mjs for full-size fixtures.

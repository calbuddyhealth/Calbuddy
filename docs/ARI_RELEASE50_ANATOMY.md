# Release 50 · Movement-dependent muscle remodeling

**Owner preview only.** The shared organism and production policy are unchanged. Open Overview → Release 50 → Compare anatomy. Three isolated copies each receive eight steps. Continue repeats the comparison from the selected local body. Trial-specific gait scores and short-term recruitment observations reset between batches. Closing the panel, hiding the document or losing owner access discards the copies. No new paid services, automatic jobs, writes or inference. A batch uses the same total of 24 cell steps as the R49 replay. It adds local section calculations, analysis and memory. Equal device CPU time and unchanged platform invoices are unverified.

## What changes

* R49 uses ten equal sections. The spacing control uses recruited muscle coordinates for a quarter of each section's rest length while keeping total length constant. It falls back to uniform spacing if the predicted stride fails to improve or the estimated rounded motor charge increases. Subsequent decisions can still raise total simulated expenditure.
* R50 also uses repeated aligned, successful muscle recruitment. When fed and rested, a connected body may shift one opposing pair of integrated muscles by 1/64 cell unit each along the dominant horizontal axis. Both locations must increase modeled traction without losing or adding a contact, narrowing nearest clearance or increasing squared radial compression. Proposals stop during challenge, isolation, births, losses, inadequate reserves and fatigue. A six-step cooldown limits repetition.
* The coordinates are packed in the actual cell state and affect subsequent physics. Remodeling adds no forward displacement or resource credit. No separate energy price is modeled for remodeling. This is bounded plasticity, with a prescribed section count and no inherited change across generations.
* The view plots the proposed R50 copy even when it is rejected. Rings show edited IDs. The worker retains one whole copy. R50 must preserve all monitored endpoints against both controls, have a remaining positional difference and exceed both by more than 0.0002 in food progress. Spacing alone must clear the same progress threshold against R49 with no monitored loss. Otherwise R49 continues. This resolution guard is not a statistical significance test.

## Matched results

Three December exports of one organism. Numbers measure cumulative reduction in distance to the currently selected patch. The two 12-step challenges begin before step five on the December 25 export. Each row is evaluated at its stated horizon, independent of the eight-step UI checkpoints. Different positions count edited IDs differing from the spacing-only copy at the endpoint. Cost means simulated energy spent, and stock means energy plus reserve.

| Snapshot or challenge | Steps | R49 | Spacing | R50 | Pair edits | Different positions | Selected | R50 declines vs R49 |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 21 | 24 | 1.1610 | 1.1637 | 1.1636 | 2 | 3 | Spacing | None |
| 22 | 24 | 1.5576 | 1.5700 | 1.5700 | 1 | 2 | R49 | stock, energy, nutrients, cost |
| 25 | 24 | 1.4976 | 1.5569 | 1.5568 | 1 | 2 | R49 | stock, reserve, energy, nutrients, cost, waste |
| scarcity | 12 | 0.6120 | 0.6420 | 0.6421 | 1 | 2 | R49 | nutrients, cost, waste |
| shift | 12 | 0.6793 | 0.6901 | 0.6902 | 1 | 2 | Spacing | None |
| 25 extended | 40 | 2.7463 | 2.8663 | 2.8666 | 1 | 2 | R49 | stock, reserve, energy, nutrients, cost |

All six raw R50 runs improved on R49 in food progress. Gains relative to spacing alone ranged from −0.0001 to +0.0003. None qualified to retain the pair edits. A separate 24-step no-grip control had no travel and no edits. In the 40-step follow-up R49 and R50 both ended with 913 cells and 71 integrated muscles. R50 harvested 0.9219 vs 0.9119 and spent 1.7398 vs 1.7210. Final stock fell to 0.8459 from 0.8547. No claim of faster growth or long-term fitness follows from these short, overlapping replays. The snapshots were used during development.

## Reproduce

Use Node 24 with private local exports. The fixed arm disables pair edits while retaining spacing. The CLI reports raw metrics, ordered state digests, CPU timings, changed IDs and endpoint choice. The owner lab uses the same controllers. No snapshots are bundled.

```sh
node scripts/ari-anatomy-compare.mjs "$REPORT" 24 stable 49,fixed,50,slip
node scripts/ari-anatomy-compare.mjs "$REPORT" 12 scarcity
node scripts/ari-anatomy-compare.mjs "$REPORT" 12 shift
node scripts/ari-anatomy-compare.mjs "$REPORT" 40 stable
node --test tests/ari-{anatomy,crawl,lab-dashboard,advanced-locomotion,economics,efficient-motor,regulation,3d-life,adaptive-joints,developmental-memory,mechanogenesis}.test.mjs
```

68 targeted tests passed. The worker and canvas were run locally against the December 25 snapshot, including a second batch. Signed-in mobile playback remains unverified.

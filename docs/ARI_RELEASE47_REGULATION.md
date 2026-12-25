# Release 47 — regulated development in the owner lab

**Hold production at Release 40.** This research merge combines the cumulative R46 tree (c2b9b63b) with the survival branch (3f3e350f). Both descend from aa2703a4. The shared default policy stays at R40. The owner comparison clones the current snapshot, steps each arm locally and saves only comparative metrics to the existing local probe history. No new API requests, scheduled work, hosted experiment, shared-state writes or database migrations are required.

## Run locally

Use the owner lab's Compare energy and growth button for a short, 12-cycle comparison. The middle arm isolates regulation without the anatomical supports. It is an ablation and should never be used to update the shared organism. The integrated arm uses the following rules.

- Transfer up to 35% of positive net intake after all work to a reserve target of 0.20, retaining at least 0.74 immediate energy for this additional transfer. Ordinary R40 overflow storage and emergency release remain available. A transfer cannot increase combined stock.
- Require combined stock of 0.86 to try the developmental changes. Suspend during thinking, dormancy, body isolation or a challenge. Wait for the challenge to clear the ten-sample observation history. Existing active mode growth remains available.
- Allow one local bud to use surplus after the rest of the development bill, including the normal 0.005 birth charge and one material unit. Retain the normal capacity, parent search, placement and death rules. The global metabolic mode stays under its existing controller. After a funded birth wait 16–48 active cycles and require recovery of stock, reserve and muscle integration before another local attempt.
- Apply R41 intrinsic choice and anatomical proposals with R42 and R43 protected joints and corridors. R44 isofunctional remodeling and R45 exact profile trials with R46 recall occupy separate slots. A combined request for both structural gates is rejected. Each family is eligible at most once per 16 active cycles. Trial history is clone-local.
- Scale habitat pressure with both available energy and reserve. The additional locality coefficient is capped at 0.12 and reaches zero at 0.70 immediate energy or 0.10 reserve. Use the same capture model for forecasting, collection and movement evaluation. Ambient intake, regrowth, pollution penalty and gravity respond to the coefficient. Surface and renal waste feed the nearest patch. Internal immune and hepatic processing do not. Pollution decays during recovery.

## Reproduction

Use Node 24 from this branch and a separate checkout of production. Keep the private export outside the repository.

```sh
git worktree add --detach ../ari-r40 aa2703a4
node scripts/ari-release47-compare.mjs "$REPORT" ../ari-r40 48 stable
node scripts/ari-release47-compare.mjs "$REPORT" ../ari-r40 96 stable
node scripts/ari-release47-compare.mjs "$REPORT" ../ari-r40 24 scarcity
node scripts/ari-release47-compare.mjs "$REPORT" ../ari-r40 24 shift
node scripts/ari-release47-regulation.mjs "$REPORT" survival 48 stable
node --test tests/ari-{regulation,3d-life,body-perception,cell-genetics,cell-learning,cellular-scale,cognition-body-coupling,collective-intelligence,lab-dashboard,ecophysiology,adaptive-joints,developmental-corridors,developmental-memory,intrinsic-anatomy,tissue-remodeling,mechanobiological-differentiation,computational-equivalence,metabolic-regulation,habitat,advanced-locomotion,autonomous-cognition,embodied-cognition,release36-candidate,developmental-mechanics}.test.mjs
```

The comparison exits with status 2 on any monitored regression. A clean result still requires review. CPU timing depends on host load. Snapshot size is uncompressed JSON in memory, including the research records. Neither is a billing measurement. The trace covers selected trajectory metrics only. Two snapshots of the same organism are not independent replications. The 96-cycle extension includes the first 48 cycles.

## Matched observations and decision

The current targeted suite covered 133 distinct passing tests, including a simulated owner interface test that exercises the button, checks for mutation and cancels on sign-out. The broader initial run encountered missing workspace dependencies. Affected tests passed after loading the omitted source files. No private reports or raw organisms are part of this commit.

| Initial tick and window | Arm | Reserve | Combined stock | Births | Travel | Integrated muscles | Harvest | Simulated cost |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 23400, 48 stable | Both | .1196 | .8331 | 0 | 2.1498 | 71 | .8052 | 1.7361 |
| 24713, 48 stable | R40 | .1196 | .8578 | 0 | 2.3707 | 71 | 1.0377 | 1.9993 |
| 24713, 48 stable | Integrated | .1497 | .8519 | 1 | 2.4547 | 71 | 1.0312 | 1.9978 |
| 24713, 96 stable | R40 | .1196 | .8228 | 0 | 4.4059 | 70 | 1.8386 | 3.7418 |
| 24713, 96 stable | Integrated | .1497 | .8120 | 1 | 4.5885 | 71 | 1.8310 | 3.7443 |
| 24713, 24 scarcity | Both | .1196 | .7241 | 0 | .9596 | 70 | .3914 | .8329 |
| 24713, 24 shift | Both | .1196 | .9051 | 0 | 1.2272 | 72 | .4973 | .9374 |

The challenge begins after four stable steps and lasts twelve active steps. The follow-up recovery window preserved the baseline trace in both trials. The 96-cycle results replayed twice with the same selected trajectories. Mean neural reach was 12.24% for R40 and 12.39% for the candidate. Zero-reach cycles increased from five to seven. The last cycle had 13.05% versus zero reach. This is a per-cycle delivery metric. It cannot establish loss of neural tissue. Both arms had zero unmet energy demand.

At 96 cycles the clone grew by one cell but had less combined energy and lower harvest. CPU seconds across two runs were 98.83 and 79.55 for R40 versus 99.87 and 82.20 for the integrated arm. In-memory state grew from 47,161 to 49,389 bytes including research telemetry. Keep the candidate isolated. Before enabling any shared write, demonstrate sustained net intake, preserve neural reach across cycles, measure persistence size and actual compute costs, and repeat on held-out states. Earlier faster growth depleted muscle integration. Do not remove the recovery gate to increase the birth count.

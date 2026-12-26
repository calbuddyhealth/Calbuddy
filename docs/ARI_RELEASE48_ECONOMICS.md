# R48 — energy forecasts and neural protection

**Owner experiments only.** R40 (aa2703a4) stays the shared default. R47 (f997be99) remains available as a separate control. In the owner lab, Compare R48 with R40 and R47 replays three disposable copies for 12 cycles each. Both candidate columns use R40 as the reference. Results stay in the existing local comparison history. No new provider calls, scheduled tasks, database writes or state migration. A live rollout would require separate validation of storage size, cross-session learning and billing.

## Decision rules

1. Read the existing metabolic prediction, observed net margin and absolute prediction error. Forecast combined stock eight cycles ahead using 75% realized mean and 25% forecast, limiting the per-cycle trend to ±0.012. Deduct twice the last error. The recovery estimate is the ceiling of the birth and eight-cycle maintenance allowance divided by mean surplus. No positive mean gives an unknown recovery time.
2. Protect ordinary CNS, metabolism, transport, repair, cognitive decisions and emergency recovery. Skip experimental investment without measured prior neural reach, adequate motor integration, nutrient supply, low waste, low fatigue and sufficient stock. Skip a new experimental bud if the current neural plan reaches no targets. No threshold for measured neural activity is lowered. The regular simulator can still grow through its normal active mode.
3. During eligible periods re-rank the existing actions with a small bounded preference for forecast positive returns from cleaner patches. Scale additional habitat difficulty with savings and realized net return. When under stress the R47 recovery window continues to use ordinary regulation.
4. A local growth attempt must cover the existing 0.005 birth cost and leave 0.00036 for eight cycles of incremental upkeep. This is a spending guard, not an upfront debit. Actual upkeep is charged by the existing simulator. Save at most half the R47 discretionary transfer after all costs while keeping 0.75 immediate energy. R40 overflow storage and reserve release stay intact.
5. Observe one birth at a time over eight subsequent active cycles. Interrupted observations earn no credit. A drop below pre-birth muscle count or two consecutive zero-reach cycles veto positive credit. A bounded moving estimate biases future affordability and gates costly structural trials. The estimate is observational. It cannot establish that growth caused a later benefit. R44–46 retain their own structural checks.
6. Reuse the initial contact graph only if every occupied coordinate is unchanged after the mechanical solve within the same cycle. Skip expensive counterfactual development trials without favorable feedback. R48 history is bounded and exists only on the research clone.

## Local reproduction

Use Node 24 and private lab exports containing live.state. Keep exports outside the repository.

```bash
git worktree add --detach ../ari-r40 aa2703a4
git worktree add --detach ../ari-r47 f997be99
node scripts/ari-release48-compare.mjs "$REPORT" ../ari-r40 ../ari-r47 96 stable
node scripts/ari-release48-compare.mjs "$REPORT" ../ari-r40 ../ari-r47 144 stable
node scripts/ari-release48-compare.mjs "$REPORT" ../ari-r40 ../ari-r47 24 shift
node scripts/ari-release48-compare.mjs "$REPORT" ../ari-r40 ../ari-r47 24 scarcity
node --test tests/ari-{economics,regulation,3d-life,body-perception,cell-genetics,cell-learning,cellular-scale,cognition-body-coupling,collective-intelligence,lab-dashboard,ecophysiology,adaptive-joints,developmental-corridors,developmental-memory,intrinsic-anatomy,tissue-remodeling,mechanobiological-differentiation,computational-equivalence,metabolic-regulation,habitat,advanced-locomotion,autonomous-cognition,embodied-cognition,release36-candidate,developmental-mechanics,cns,bioelectric,cerebellum,connective,immune,renal-apoptosis,skin,circulation,endocrine,hepatic,receptors,rhythm,adaptive-membrane,mechanogenesis,organogenesis}.test.mjs
```

The comparator runs each checkout in a separate process, exits 2 on any tracked regression against either control and never promotes a release. CPU seconds depend on machine load. Bytes are JSON memory size including research telemetry. Neither metric measures provider billing. The first 96 cycles are part of the extended run. These are three snapshots of a single organism, not independent organisms.

## Matched experiments

A first prototype changed low-stock action preferences, reduced foraging in scarcity and slightly increased 96-cycle expenditure. The revised implementation requires an investment margin before changing preferences. The table covers the revised candidate. Each stress run starts the 12-cycle challenge after four normal steps. Travel is total habitat travel, not proof of new biomechanical propulsion.

## Outcome table

| Start tick | Conditions | Release | Births | Reserve | Combined stock | Harvest | Travel | Muscle | Mean reach | Zero reach | Simulated cost | CPU s | Bytes |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 17601 | 48 stable | 40 | 0 | 0.1196 | 0.8613 | 0.8960 | 2.3645 | 86 | 12.13% | 1 | 1.7684 | 47.80 | 46685 |
| 17601 | 48 stable | 47 | 1 | 0.1264 | 0.8718 | 0.9305 | 2.4396 | 87 | 12.23% | 1 | 1.7924 | 50.12 | 48319 |
| 17601 | 48 stable | 48 | 1 | 0.1214 | 0.8722 | 0.9309 | 2.4396 | 87 | 12.23% | 1 | 1.7924 | 45.95 | 48507 |
| 23400 | 48 stable | 40 | 0 | 0.1196 | 0.8331 | 0.8052 | 2.1498 | 71 | 12.16% | 4 | 1.7361 | 43.87 | 47180 |
| 23400 | 48 stable | 47 | 0 | 0.1196 | 0.8331 | 0.8052 | 2.1498 | 71 | 12.16% | 4 | 1.7361 | 42.25 | 47180 |
| 23400 | 48 stable | 48 | 0 | 0.1196 | 0.8331 | 0.8052 | 2.1498 | 71 | 12.16% | 4 | 1.7361 | 40.05 | 47293 |
| 24713 | 24 scarcity | 40 | 0 | 0.1196 | 0.7241 | 0.3914 | 0.9596 | 70 | 10.59% | 5 | 0.8329 | 28.77 | 47077 |
| 24713 | 24 scarcity | 47 | 0 | 0.1196 | 0.7241 | 0.3914 | 0.9596 | 70 | 10.59% | 5 | 0.8329 | 27.55 | 47077 |
| 24713 | 24 scarcity | 48 | 0 | 0.1196 | 0.7241 | 0.3914 | 0.9596 | 70 | 10.59% | 5 | 0.8329 | 32.29 | 47187 |
| 24713 | 24 shift | 40 | 0 | 0.1196 | 0.9051 | 0.4973 | 1.2272 | 72 | 12.47% | 1 | 0.9374 | 26.44 | 47178 |
| 24713 | 24 shift | 47 | 0 | 0.1196 | 0.9051 | 0.4973 | 1.2272 | 72 | 12.47% | 1 | 0.9374 | 27.09 | 47178 |
| 24713 | 24 shift | 48 | 0 | 0.1196 | 0.9051 | 0.4973 | 1.2272 | 72 | 12.47% | 1 | 0.9374 | 34.20 | 47288 |
| 24713 | 96 stable | 40 | 0 | 0.1196 | 0.8228 | 1.8386 | 4.4059 | 70 | 12.24% | 5 | 3.7418 | 76.92 | 47161 |
| 24713 | 96 stable | 47 | 1 | 0.1497 | 0.8120 | 1.8310 | 4.5885 | 71 | 12.39% | 7 | 3.7443 | 79.16 | 49389 |
| 24713 | 96 stable | 48 | 2 | 0.1294 | 0.8353 | 1.8380 | 4.5733 | 71 | 12.39% | 7 | 3.7286 | 76.93 | 48518 |
| 24713 | 144 stable | 40 | 0 | 0.1196 | 0.8480 | 3.0066 | 6.6914 | 73 | 12.35% | 6 | 5.8510 | 116.42 | 47210 |
| 24713 | 144 stable | 47 | 2 | 0.1504 | 0.8609 | 2.9973 | 6.9075 | 66 | 12.50% | 8 | 5.8279 | 116.74 | 49976 |
| 24713 | 144 stable | 48 | 3 | 0.1321 | 0.8556 | 3.0044 | 6.8779 | 68 | 12.48% | 9 | 5.8409 | 103.04 | 49075 |

At 144 cycles all three runs had zero gaps on non-rest actions. Each gap lasted a single cycle. This metric tracks whether CNS directives reached cells. A rest cycle without a directive does not establish neurological injury. Across all arms there was no unmet energy demand. The candidate completed three eight-cycle growth observations and ended with a slightly negative value estimate (-0.006).

The stable runs showed growth and higher combined stock than R40 on the oldest and newest snapshots. No additional growth was funded on the middle snapshot. Both stress scenarios matched the control traces on the tracked measures. The operational constraint remains unmet. The candidate had fewer integrated muscles at 144 cycles than R40 and less reserve and travel than R47. Merged research telemetry increased state size versus R40. CPU times varied across tests, with concurrent jobs on a shared host. Raw CPU improvements in individual runs do not establish cost parity.

## Separate motor protection trial

Use `node scripts/ari-release48-replay.mjs "$REPORT" motor 144 stable` to evaluate the optional veto. This checks the winning cell-role change against the current contact graph before it executes. It rejects changes that would disconnect an already integrated muscle and still allows injury, death, and changes in contact geometry. It does not rewire cells or fabricate motor credit.

The same optional veto is available through Protect motor connections in R48 before pressing the comparison button. The proxy for a working motor path requires supply, structural support and a connected neural or muscle route. The extra test is local to cell-role changes. It cannot prevent all subsequent losses.

| Start tick | Conditions | Births | Reserve | Combined stock | Harvest | Travel | Muscle | Mean reach | Zero reach | Simulated cost | CPU s | Bytes |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 17601 | 48 stable | 1 | 0.1214 | 0.8628 | 0.8981 | 2.3826 | 91 | 12.13% | 1 | 1.7690 | 44.31 | 48231 |
| 23400 | 48 stable | 0 | 0.1196 | 0.8325 | 0.8042 | 2.1466 | 70 | 12.16% | 4 | 1.7357 | 42.06 | 47296 |
| 24713 | 144 stable | 2 | 0.1345 | 0.8542 | 2.9946 | 6.9446 | 74 | 12.50% | 8 | 5.8322 | 121.57 | 49636 |
| 24713 | 24 scarcity | 0 | 0.1196 | 0.7241 | 0.3914 | 0.9596 | 70 | 10.59% | 5 | 0.8329 | 27.29 | 47187 |
| 24713 | 24 shift | 0 | 0.1196 | 0.9051 | 0.4973 | 1.2272 | 72 | 12.47% | 1 | 0.9374 | 30.66 | 47288 |
| 24713 | 96 stable | 1 | 0.1294 | 0.8291 | 1.8392 | 4.6162 | 73 | 12.39% | 7 | 3.7361 | 87.75 | 48420 |

The motor veto finished with 74 integrated muscles and the most travel at 144 cycles. It also required more process CPU in that run and ended one muscle below both controls on the middle snapshot. The stress runs matched the baseline trace. All eight zero-reach cycles at 144 were isolated rest actions. Keep both R48 arms in the owner lab. Before enabling shared writes, establish repeatable compute and storage parity and protect the motor paths across additional independent states.

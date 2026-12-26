# Release 48 motor efficiency experiment

Keep production on R40. This preview retains the R48 motor protection policy. It reuses motor circuitry, tissue contact checks and mechanics calculations within a step, invalidating cached geometry as poses change. It adds no external calls, persistence or scheduled work. The shared simulation code also runs outside the experiment. The owner lab motor option remains opt-in.

## Matched replay

Node 24, three December snapshots of one organism. Each row starts from the same exported state for all three arms. Challenges begin before step five. Hashing the ordered JSON states after every step gave identical digests for both motor versions in all five runs. All output fields except CPU time matched. The targeted suite passed 198 tests.

| December snapshot | Scenario | Cycles | R40 CPU s | R48 motor CPU s | Optimized CPU s | Optimized births | Integrated muscle R40 / optimized |
|---|---|---:|---:|---:|---:|---:|---:|
| 21 | stable | 48 | 53.60 | 47.38 | 40.61 | 1 | 86 / 91 |
| 22 | stable | 48 | 44.53 | 39.61 | 37.60 | 0 | 71 / 70 |
| 25 | stable | 160 | 131.56 | 118.45 | 121.33 | 2 | 73 / 74 |
| 25 | scarcity | 24 | 26.67 | 24.35 | 28.99 | 0 | 70 / 70 |
| 25 | shift | 24 | 30.13 | 32.33 | 30.11 | 0 | 72 / 72 |

Across 304 cycles per arm the CPU totals were 286.49, 262.12 and 258.64 seconds respectively. These individual process measurements include validation and hashing on a shared machine with overlapping jobs. A separate serial 16-step replay in both orders averaged 23.86, 26.42 and 16.38 seconds. Timing varies. The modest aggregate saving against R48 and slower scarcity and long runs do not establish consistent savings or predict a hosting bill.

In the long run the optimized arm retained 914 cells after two births and zero losses. Distance rose from 7.4157 to 7.6896 and reserve from 0.1196 to 0.1345 versus R40. Combined energy and reserve ended at 0.8430 versus 0.8424. Both had zero active motor gaps. Single-step resting gaps increased from eight to ten. Harvest fell from 3.2615 to 3.2469, available energy from 0.7228 to 0.7085 and serialized state grew from 47,188 to 49,624 bytes. One earlier run ended with one fewer integrated muscle than R40. These differences were present before optimization. The production regression gate remains closed. Growth in some simulations does not demonstrate sustained evolution.

## Reproduce locally

Use separate checkouts of R40 (aa2703a4e9a37de0c89cc3b138317f244293250e) and original R48 (6db81a934d5d0ae3746bcc965743d0f2dcb34644). Keep exports private. From this branch run the following with each matching report and cycle count.

```sh
node scripts/ari-efficient-compare.mjs "$REPORT" ../r40 ../r48 160 stable 1
node scripts/ari-efficient-compare.mjs "$REPORT" ../r40 ../r48 24 scarcity 1
node scripts/ari-efficient-compare.mjs "$REPORT" ../r40 ../r48 24 shift 1
node scripts/ari-efficient-compare.mjs "$REPORT" ../r40 ../r48 16 stable 2
node scripts/ari-efficient-compare.mjs "$EARLIER_REPORT" ../r40 ../r48 48 stable 1
```

The comparison runs serially. Exit 2 flags a trajectory mismatch, monitored production regression or CPU increase against either reference. The cost field measures simulated expenditure. Billing is outside this test.

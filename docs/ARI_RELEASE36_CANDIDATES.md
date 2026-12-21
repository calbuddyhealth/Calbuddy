# Release 36 — guarded adaptive development

Four development switches, automatically selected by the conservative live policy or explicitly selected in isolated matched experiments:
- `regulatoryExpression`: locally suppress selected inherited uptake/clearance pathways when their substrates are already abundant or scarce respectively. Keeps the four-bit inherited genome, all motor alleles, material accounting, and other organ mechanisms. This is reversible regulation, not de novo gene invention.
- `structuralRemodel`: a supplied, redundant, low-pressure support cell may compete for the existing single re-specialization slot in conservation mode. Protect adjacent muscle support contacts; only use an otherwise unused specialization slot, with additional redundant-support checks; retain the existing matter and energy gates. This is not a target body shape.
- `targetedNeural`: local waste vs resource signal allocation at some existing endpoints plus opportunities for supplied redundant sensory bridges in physical contact with sensory and muscle neighbors. Existing neural energy cap and bioelectric limits remain; downstream connectivity is measured rather than guaranteed.
- `needCoupling`: rank viable actions by predicted relief of the current need; update existing reliability using actual need feedback rather than a generic drive surrogate. Unchanged failures can reduce confidence without claiming causal credit. No new paid inference or external action.

## Owner-device comparisons

In the owner artificial life lab, **Compare Release 36 upgrades** runs six matched active cycles per arm from an untouched clone (Release 35 baseline, each candidate, all four, and guarded Release 36). It does not call session step, sync, paid review, or write live state. Results use the existing bounded local probe history and report export. The unrestricted combined arm is experiment-only; omitted flags select the guarded live policy, and an explicit empty flag set selects the unchanged control. The probe runs only on explicit owner interaction; there is no additional schedule, cloud model call, server write, or cell ceiling.

For an exported report, the reproducible CLI is:
`node scripts/ari-release36-probe.mjs /path/to/report.json /path/to/results.json`
and for the existing diagnostic suite:
`node scripts/ari-local-probe.mjs /path/to/report.json /path/to/results.json`.

## Initial matched evaluation

Report tick 12973, 887 cells, same start and deterministic runtime noise, 12 active cycles per arm. Aggregate results only; raw user snapshot is not included in this repository.

| Measure | Baseline | All candidates |
| --- | ---: | ---: |
| Cells / connected | 887/887 | 887/887 |
| Support | 503 | 492 |
| Sensory | 39 | 47 |
| Neural coverage | 0.1409 | 0.1747 |
| Integrated muscles | 71 | 74 |
| Mean local nutrient stock | 0.9338 | 0.9365 |
| Final energy | 0.7402 | 0.7374 |
| Skin coverage | 0.9381 | 0.9381 |
| Simulated travel over trial | 0.6416 | 0.6793 |
| Total modeled energy expenditure | 0.5749 | 0.5745 |
| Mean maximum need | 0.328545 | 0.328545 |
| Additional paid model requests | 0 | 0 |

Structural-only and neural-only arms spent 0.5790 and 0.5773 respectively, higher than baseline. The cognitive arm adjusted reliability from 50 to 48 but did not improve the selected need on this snapshot. Costs above are modeled energy, not currency. Candidate CPU wall time is order-dependent and does not prove cost parity. Existing full comparison returned 89 rows, with 74 available; the grip locomotion comparison measured 0.0689 vs 0.0586 distance at 0.0023 work in each arm. Available flags signify applicable comparisons, not general benefits.

## Guarded runtime and rollout validation

The live policy preserves all existing pathways and applies the additions only during active stable cycles with a mature, supplied body, energy at least 0.68, reserve at least 0.085, fatigue at most 0.30, local nutrients at least 0.80, waste at most 0.13, and habitat pressure at most 0.25 when habitat is enabled. Experimental structural and targeted neural changes are suppressed when integrated muscle fraction is below 0.40. Stress, challenge, isolation, dormancy, and thinking paths use the unchanged control. Need-aware metabolic selection only considers already-evaluated modes that improve predicted net energy without increasing predicted modeled cost. No new cloud calls, periodic tasks, cell ceiling, persistence schema, or per-cycle writes.

Reproduce with `node scripts/ari-release36-rollout.mjs /path/to/report.json /path/to/results.json`. Starting from the same 887-cell export, with deterministic noise and equal cycles:

| Scenario | Cycles | Control energy expenditure | Guarded expenditure | Final energy control / guarded |
| --- | ---: | ---: | ---: | ---: |
| Stable | 24 | 1.1861 | 1.1035 | 0.6977 / 0.7762 |
| Scarcity | 12 | 0.4055 | 0.4055 | 0.5670 / 0.5670 |
| Resource shift | 12 | 0.5670 | 0.5670 | 0.7488 / 0.7488 |
| Stable then scarcity | 24 | 0.9781 | 0.9512 | 0.5628 / 0.5873 |

Stable trial: all 887 cells remained connected in both arms. Neural coverage 0.0913 to 0.1511 (initial 0.1409); distance 1.1541 to 1.2032; sensory cells 39 to 43. The guarded arm retained the initial 71 integrated muscle groups, versus 73 in the control; transition ended at 69 versus 70. Skin coverage and waste differed modestly in the stable arm, and mean maximum need remained unchanged; cognitive goal reliability declined from 50 to 46 without demonstrated goal relief. This is not proof of universal performance non-regression or a claim that cognition improved. Stress-start controls and guarded runs produced identical measured biological results. No additional paid model requests in any arm.

The regression and integration suites passed 116 tests, including connected morphology, preserved shared state and owner access, adaptive clock, 3D rendering, and storage constraints. Guard thresholds are conservative engineering choices, not optimized biological constants. Model energy is not billed dollars. Compute time varied across sequential trials, and the stable raw snapshot grew by 106 bytes; actual production charges and long-term effects remain unverified. Do not infer billing parity from the modeled expenditure. Snapshot format is unchanged.

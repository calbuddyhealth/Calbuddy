# Release 36 development candidates — experimental, not activated in production

Four opt-in switches passed only to a disposable simulator step:
- `regulatoryExpression`: locally suppress selected inherited uptake/clearance pathways when their substrates are already abundant or scarce respectively. Keeps the four-bit inherited genome, all motor alleles, material accounting, and other organ mechanisms. This is reversible regulation, not de novo gene invention.
- `structuralRemodel`: a supplied, redundant, low-pressure support cell may compete for the existing single re-specialization slot in conservation mode. Protect adjacent muscle support contacts; retain the existing matter and energy gates. This is not a target body shape.
- `targetedNeural`: local waste vs resource signal allocation at some existing endpoints plus opportunities for supplied redundant sensory bridges in physical contact with sensory and muscle neighbors. Existing neural energy cap and bioelectric limits remain; downstream connectivity is measured rather than guaranteed.
- `needCoupling`: rank viable actions by predicted relief of the current need; update existing reliability using actual need feedback rather than a generic drive surrogate. Unchanged failures can reduce confidence without claiming causal credit. No new paid inference or external action.

## Owner-device comparisons

In the owner artificial life lab, **Test four candidate upgrades** runs six matched active cycles per arm from an untouched clone (baseline, each candidate, all four). It does not call session step, sync, paid review, or write live state. Results use the existing bounded local probe history and report export. Disabled by default for all live runtime calls. The probe runs only on explicit owner interaction; there is no additional schedule, cloud model call, server write, or cell ceiling.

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

Do not activate these candidates in the shared live organism until replicated trials across stable, shifted, and scarcity states demonstrate fitness improvements without energy/capability regressions, and production compute and state payload constraints are verified. No release number or snapshot version is incremented in this experimental branch.

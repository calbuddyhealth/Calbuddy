# Release 41 candidate: intrinsic motivation and adaptive anatomy

**Research only. Do not promote the combined candidate.** The canonical
`developmentPolicy` remains release 40. No activation flag is selected by
normal runtime, catch-up or shared clock. All R41 modes are explicit matched
experiments on disposable clones. The owner lab button runs six cycles per arm
on the owner's device, never syncing candidate state. A short probe is not a
promotion test.

## Mechanisms

- Resource pressure uses the existing R39 research-only near-field capture
  envelope; there is no reward for imaginary food or a new resource grant.
  Soft arms keep the original resource field and harvest formula.
- The motivation mechanism forms a bounded need/opportunity/stall signal from
  existing energy, reserve, tissue nutrients, past patch observations and
  realized progress. Existing actions compete using predicted opportunity and a
  compact four-direction value vector learned from real energy/reserve and
  homeostatic drive change. Emergency recovery, explicit cognitive goals,
  communication, receptor risk and predicted affordability retain precedence.
  This reward is correlational, not evidence of conscious desire or causality.
- Anatomy trial allows one quantized reduction of mineral stiffness in
  relatively low-loaded exposed support tissue adjacent to active muscle and
  at least three sufficiently mineralized supports; each neighboring active
  muscle must have two other supports. No role deletion or matter credit.
  Additional biases affect only undifferentiated tissue's current role
  competition and the placement of an already-budgeted birth. No forced
  growth, limbs, additional mechanical substeps, or added muscle work cap.
  A stiffness change is not a proven joint, and the model does not guarantee
  that a later cycle will retain it. No limb or joint geometry is prescribed.
- Trials suspend during scarcity, shifted environment, low stock, high
  fatigue, isolation, cognitive workload or dormancy. Counters are held in a
  transient, bounded clone-only record, not a new persistent live schema.
  No additional model/API requests, cron jobs, writes, or scheduled cycles.
  Local arithmetic and owner-device experiment runtime are not free compute;
  hosting bill parity for any future promotion is not proven.

## Matched experimental evidence

One mature 905-cell owner snapshot, eight stable 24-cycle arms and four
stress-transition 24-cycle arms; four longer 72-cycle stable arms plus two
24-cycle stress repeats. Total: 624 completed cycles across 18 arms for the
final candidate; all connected and zero new cloud requests. Same starting
state and deterministic runtime for each arm. Raw snapshot stays private.

Stable 24-cycle results:

| Arm | Energy spent | Harvest | Final energy | Distance | Changed actions | Stiffness changes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| R40 baseline | .8944 | .4644 | .7006 | 1.1949 | 0 | 0 |
| Pressure control | .8829 | .3698 | .6262 | 1.1948 | 0 | 0 |
| Pressure + motivation | .8820 | .3693 | .6267 | 1.2131 | 5 | 0 |
| Pressure + anatomy | .8829 | .3698 | .6262 | 1.1948 | 0 | 14 |
| Pressure + combined | .8820 | .3693 | .6267 | 1.2131 | 5 | 14 |
| Existing habitat + motivation | .8944 | .4644 | .7006 | 1.1949 | 0 | 0 |
| Existing habitat + anatomy | .8944 | .4644 | .7006 | 1.1949 | 0 | 18 |
| Existing habitat + combined | .8944 | .4644 | .7006 | 1.1949 | 0 | 18 |

Stable 72-cycle results:

| Arm | Cost | Harvest | Energy | Distance | Integrated muscles | Final neural coverage | Changed actions | Stiffness changes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| R40 | 2.9156 | 1.5306 | .7360 | 3.7429 | 87 | .1315 | 0 | 0 |
| Soft motivation | 2.9279 | 1.5230 | .7162 | 3.6948 | 83 | .1315 | 5 | 0 |
| Soft anatomy | 2.8878 | 1.5265 | .7597 | 3.7468 | 87 | .1315 | 0 | 53 |
| Soft combined | 2.9260 | 1.5367 | .7318 | 3.6803 | 75 | 0 | 7 | 53 |

Soft anatomy is the lead candidate, not a demonstrated improvement in joint
function. It matched the final integrated muscle count and neural coverage,
but final sensory-cell count was 44 vs 45, waste .0541 vs .0538, allocated work
.1196 vs .1195 and harvest slightly lower. Combined failed the no-regression
gate; its neural coverage was 0 at the last cycle and integrated muscle count
fell to 75. Baseline also had transient zero coverage; this does not establish
permanent loss or prove either mechanism alone caused the combined outcome.
Pressure substantially reduced resource intake and energy. No arm changed a
birth placement or stem differentiation in these mature-stock runs. Stress
experiments suspended trial activity after the challenge started; soft
combined matched 24-cycle baseline macro endpoints except mineral stiffness.
All results are model observations from one export, not independent
replication, expense measurements, or evidence of sentience.

## Reproduce

```sh
node scripts/ari-release41-intrinsic.mjs /private/path/report.json /tmp/results.json 24
node scripts/ari-release41-intrinsic.mjs /private/path/report.json /tmp/extended.json 72 baseline,softCombined
node scripts/ari-release41-intrinsic.mjs /private/path/report.json /tmp/ablations.json 72 softAnatomy,softMotivation
node --test tests/ari-intrinsic-anatomy.test.mjs
```

Next: independently replicate anatomy-only from multiple snapshots across
developmental ages; compare matched tissue-role coverage, resources, work,
connectivity, actual locomotion and cost. Rework motivation to reward net
benefit rather than directional opportunity when it competes with mature
motor or sensory function. Keep all candidates isolated until safety and
benefit are established.

## Sequential-snapshot replication

A subsequent 192-cycle experiment compared anatomy-only against baseline on
two earlier exports from the same organism (not independent subjects).
Four 48-cycle matched arms, no mutation of the exports, all connected, zero
additional cloud requests.

| Starting size | Arm | Cost | Harvest | Energy | Distance | Integrated muscles | Neural coverage | Stiffness changes | Changed bud placements |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 905 | R40 | 2.0123 | 1.0397 | .7347 | 2.4499 | 68 | .1370 | 0 | 0 |
| 905 | Soft anatomy | 2.0307 | 1.0454 | .7220 | 2.4343 | 67 | .1392 | 35 | 0 |
| 887 | R40 | 2.0220 | 1.0610 | .7330 | 2.2778 | 70 | .0992 | 0 | 0 |
| 887 | Soft anatomy | 2.0255 | 1.0590 | .7275 | 2.2622 | 69 | .0923 | 34 | 1 |

Anatomical plasticity replicated (69 local stiffness reductions total, some
may repeat on the same cell) and one resource/geometry-conditioned existing
birth chose a different placement. Neither earlier snapshot matched all
baseline expense and functional endpoints; both had slightly higher model
energy expenditure, lower displacement, and one fewer integrated muscle.
The younger snapshot ended at 888 cells versus 887 in its baseline, but
neural coverage and sensory-cell count were lower. **Do not promote
anatomy-only yet.** Local stiffening changes in the current solver are not
necessarily effective articulations: the solver uses the higher stiffness
of the two cells at a contact. A single flexible cell next to a rigid
support may therefore change muscle attachment compliance without meaningfully
softening a support-support contact. Next candidate should test
contact-specific compliance feedback with actual deformation and net resource
return, and protect existing functions before promotion.

Reproduction with another private owner report:
```sh
node scripts/ari-release41-intrinsic.mjs /private/path/earlier-report.json /tmp/replication.json 48 baseline,softAnatomy stable
```

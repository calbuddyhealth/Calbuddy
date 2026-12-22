# Release 44 — adaptive tissue remodeling (research only)

**Decision:** retain as a disposable-clone experiment, not a live policy. Builds on
R43 developmental corridors. User requirements are no increased cost and no
loss of existing capability; the results do not meet that bar across developmental
ages and longer horizons.

## Mechanism

Existing compressed support, repair and stem cells can propose a small, opposing,
quantized relocation while normal locomotion is stalled. Needs are derived from
energy, reserve, lack of progress and tissue pressure. Candidates must be near a
supplied, connected, active motor path. No cell births, cell removal, role changes,
net center translation, new or lost contacts, extra thrust, or direct motor
learning credit are allowed from this operation. Actual local membrane strain,
contact pressure and exposed functional surfaces are checked around the moved
cells. A bounded search ranks actual compression relief versus motor-adjacent
strain relief; it checks full graph equality before applying. At most one pair
moves in an eligible cycle. Critical resources, fatigue, scarcity, shifted habitat,
isolation, dormancy and thinking suspend the policy.

All deformation is charged by the ordinary mechanical ledger. Strict, fixed and
adaptive arms disallow increased raw mechanical expense. Guarded and exact
isofunctional arms allow only a small raw change (at most 0.000005), fully charged,
and compare the entire resulting cycle with a normal cycle from the same state.
Any rise in actual rounded lastCost or regression in monitored stock, harvest,
progress, cell identity, links, or functional metrics rejects the proposal and
returns the ordinary cycle unchanged except research telemetry. Isofunctional
also requires no decrease in individual protected surface and exact equality of
serialized nonmechanical biological and cognitive state, including bioelectric
metrics where present. Mechanical coordinates, deformation and movement
records may differ. No claim that one-cycle checks guarantee future capability.

Adaptive credit requires a committed trial, a subsequent same-action net
harvest-minus-cost observation, retained pairing and pressure/stock checks.
Geometry changes alone are not positive reinforcement. The canonical runtime
does not opt in. The owner lab button runs six cycles per arm in independent
local clones, without shared-state writes or additional AI calls. Clone evaluation
uses more local computation; zero additional paid model calls is not proof of
zero production CPU cost.

## Matched snapshot experiments

Private source snapshots were tick 17601 (mature), 15987 (earlier mature), and
tick 1223 (265-cell young fixture, tick 1175 historical export plus 48 ordinary
migration/development cycles). No live rewind or state publication. Each arm starts
from its corresponding exact source. Stress uses scarcity at cycle 8. The study
performed 1,292 arm cycles across the recorded trials (including independently
reused controls; excluding preliminary pilots and internal counterfactual steps).
Observer-only trajectories are exactly equal to baseline excluding diagnostic
telemetry. All final states retain connectivity; no arm added cloud/model calls.
All strict/fixed/adaptive snapshot arms made zero changes. Every accepted
guarded/iso step had zero matched charged-cost increase. The following numbers
are cumulative modeled cost and world distance, not real monetary cost or
proof of anatomical joints.

| Snapshot / cycles | Arm | Accepted pair moves | Distance | Cost | Integrated muscles | CNS coverage | Skin coverage | Pressure |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 17601 / 36 | baseline | 0 | 1.7759 | 1.3380 | 87 | .1249 | .9739 | .7697 |
| | guarded | 2 | 1.7759 | 1.3380 | 87 | .1249 | .9739 | .7697 |
| | isofunctional | 0 | 1.7759 | 1.3380 | 87 | .1249 | .9739 | .7697 |
| 15987 / 36 | baseline | 0 | 1.8872 | 1.5759 | 68 | .1370 | .9503 | .7696 |
| | guarded | 2 | 1.8872 | 1.5759 | 68 | .1370 | .9503 | .7696 |
| | isofunctional | 1 | 1.8872 | 1.5759 | 68 | .1370 | .9503 | .7696 |
| 1223 / 48 | baseline | 0 | 6.3679 | 2.4812 | 55 | .3882 | .9557 | .4393 |
| | guarded | 10 | 6.5738 | 2.4923 | 55 | .4375 | .9472 | .5030 |
| | isofunctional | 0 | 6.3679 | 2.4812 | 55 | .3882 | .9557 | .4393 |
| 1223 stress / 32 | baseline | 0 | 3.4762 | 1.5971 | 46 | .4842 | .9551 | .5014 |
| | guarded | 3 | 3.3366 | 1.5940 | 55 | .4211 | .9672 | .4411 |
| | isofunctional | 0 | 3.4762 | 1.5971 | 46 | .4842 | .9551 | .5014 |
| 1223 / 96 | baseline | 0 | 14.2608 | 5.0027 | 58 | .3576 | .9343 | .4094 |
| | guarded | 11 | 14.3664 | 5.0132 | 55 | .4123 | .9549 | .5037 |
| 17601 / 120 | baseline | 0 | 6.2230 | 4.7443 | 86 | .1315 | .9762 | .7696 |
| | guarded | 3 | 6.2229 | 4.7441 | 86 | .1315 | .9762 | .7696 |

The guarded mature 36-cycle arm relieved local pair pressure by .001020062 total,
and earlier mature by .006103892. The exact earlier mature arm had one real
retained move and .000285711 local pressure relief across 8 matched checks;
7 vetoes. Total raw direct mechanical expense increased by 0.000000035 for that
move, though the actual rounded charged ledger remained equal. Exact arms for
the other snapshots vetoed 26, 27 and 6 matched trials respectively, with no
accepted changes. Younger guarded arms show a 0.45% increase in 48-cycle modeled
cost and increased aggregate pressure plus reduced skin coverage; at 96 cycles
integrated muscles fell from 58 to 55. Stress produced less distance and reduced
CNS coverage despite lower overall cost. Thus the safeguards are not sufficient
for promotion. Mature data show actual deformation but not a useful locomotor
improvement or a formed limb/joint.

## Reproduce

Run from the repository root using a matching private export with
`live.state` (not checked into Git):

```sh
node scripts/ari-release44-remodeling.mjs INPUT.json OUTPUT.json 36 baseline,observe,strict,fixed,adaptive,guarded,isofunctional stable
node scripts/ari-release44-remodeling.mjs YOUNG.json OUTPUT.json 32 baseline,observe,guarded,isofunctional stress
node scripts/ari-release44-remodeling.mjs YOUNG.json OUTPUT.json 96 baseline,guarded stable
node scripts/ari-release44-remodeling.mjs MATURE.json OUTPUT.json 120 baseline,guarded stable
node --test tests/ari-tissue-remodeling.test.mjs
```

Regression suite: 91 passed, including six new targeted tests. No deployment,
production schema migration, background work, live mutation, or API budget
change. Further work: seek sustained same-budget relief and later motion gains
without displacement of protective tissue or loss of other functions; compare
longer matched trajectories before any production decision.

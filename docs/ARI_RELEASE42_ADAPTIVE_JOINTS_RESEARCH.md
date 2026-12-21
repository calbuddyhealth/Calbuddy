# Release 42 — contact-specific adaptive joints (research only)

**Promotion decision: hold.** R40 remains the normal development policy. R41
whole-cell anatomy remains experimental. R42 is an explicit, owner-device
clone experiment, not a live update, change to the shared state schema, or
background task. No provider/model calls are added.

## Mechanism

- Select an existing paid connective-tissue contact between mineralized support
  cells, with cartilage and ligament, redundant support, distinct reference
  struts, and integrated muscle. The local candidate must be relevant to
  current need and physiology; it is not a predesigned limb.
- Alter only that contact's mineral rigidity at bounded levels 0, 0.18, 0.35.
  Preserve the cells' stiffness, paid cartilage/ligament/tendon, passive
  resistance and existing muscle-work allocation. Strong compression is
  not softened.
- Observe actual angle change relative to adjacent references and contact
  retention. The adaptive variant stores at most 16 sparse contact records
  and evaluates next-cycle same-action realized harvest minus full simulated
  expense with stock, strain, contact and bend guards. Credit is an
  observational heuristic, not proof of individual joint causality.
- Optional paired microflex uses existing active force, checks all endpoint
  contacts, conserves pair center, and credits no additional world travel.
  Protected variants reject solver poses that separate an existing endpoint
  neighbor or cause over one lattice unit of extra compression. They may
  suppress genuine motion. No extra main solver iterations.
- Inactivity, isolation, strong fatigue, scarcity/shift, low energy/reserve,
  insufficient nutrient delivery or absent integrated muscle close the
  corresponding gates. No experimental state is hydrated into the shared
  runtime. Local probes take extra device compute.

## Matched experiments

936 evaluated arm-cycles across 25 arm-runs, not counting 48 initial pilot
cycles or the common younger-fixture warmup. All arms were fully connected at
the endpoint; all recorded zero added cloud requests. These are deterministic
simulation comparisons, not independent biological subjects or evidence of
sentience.

Three mature snapshot ticks (12973, 15987, 17601) had measurable contact-force
changes, but zero relative bending, zero body deformation and no change in
navigation distance from their corresponding baseline. At tick 17601, 36
cycles gave distance 1.7759, biological cost 1.3380, harvest 0.6771, integrated
muscle 87 and coverage 0.1249 in baseline, observation, fixed, adaptive,
paired-flex, protected, protected-adaptive and R41 anatomy arms. The adaptive
arm applied compliance 21 times with zero positive credits. The matched
24-cycle scarcity challenge gave identical baseline/observe/adaptive/flex
outcomes; intervention was suspended during the scarcity window and allowed
again after recovery.

A historical 217-cell report predates some current state fields. It was
prepared on a disposable clone using R40 defaults for absent modules,
hydrated body/communication/semiogenesis, and 48 normal warmup cycles.
This is not a faithful live rewind. At the resulting tick 1223, 265 cells
and lower packing pressure (0.383), all arms ran 48 cycles.

| Arm | Distance | Simulated cost | Harvest | Relative bends | Tracked contacts lost | Integrated muscle | CNS coverage |
|---|---:|---:|---:|---:|---:|---:|---:|
| R40 | 6.3679 | 2.4812 | 1.9368 | not instrumented | not instrumented | 55 | 0.3882 |
| Observe | 6.3679 | 2.4812 | 1.9368 | 4 | 0 | 55 | 0.3882 |
| Fixed | 6.5818 | 2.4879 | 1.9462 | 5 | 1 | 56 | 0.4309 |
| Adaptive | 6.5247 | 2.4837 | 1.9366 | 4 | 1 | 55 | 0.3980 |
| Paired flex | 6.5818 | 2.4879 | 1.9462 | 5 | 1 | 56 | 0.4309 |
| Protected | 6.5151 | 2.4844 | 1.9271 | 0 | 0 | 58 | 0.4441 |
| Protected adaptive | 6.5151 | 2.4844 | 1.9271 | 0 | 0 | 58 | 0.4441 |

Fixed compliance increased distance 3.36%, simulated expense 0.27%, and
recorded a larger total relative angle change than the observer (1.0074
versus 0.6837 rad summed across tracked cycles); it lost one tracked
contact. Guarded variants lost no tracked contact, but also had no measured
joint bending, reduced harvest, and increased simulated expense 0.13%.
A tracked contact loss means the selected contact/reference configuration
was not retained, not necessarily whole-body disconnection. Different
trajectories select different contacts. The paired-flex positive-control
fixture can generate angular changes without disconnecting neighbors, but
this does not establish that the real mature body possesses a working joint.
No adaptive runs earned positive credit.

Actual deployment cost is not measured; clone-only computation has local
runtime/memory overhead. These data cannot certify capability preservation
for a production deployment. The results suggest a geometry bottleneck:
developmental growth corridors and locally relaxed packing around redundant
support need matched testing before further compliance increases. Do not
force limbs or award travel simply for changing anatomy.

## Reproduction

Use private owner exports locally; do not include exports in the repository.
The runner reports JSON aggregate rows, and validates source immutability and
connectivity. Its modes include observation-only for genuine natural bend
controls.
```sh
node scripts/ari-release42-joints.mjs /private/report.json /tmp/latest.json 36 baseline,observe,fixed,adaptive,flex,anatomy,protected,protectedAdaptive stable
node scripts/ari-release42-joints.mjs /private/report.json /tmp/stress.json 24 baseline,observe,adaptive,flex stress
node scripts/ari-release42-prepare-early.mjs /private/older-report.json /tmp/younger.json
node scripts/ari-release42-joints.mjs /tmp/younger.json /tmp/young-results.json 48 baseline,observe,fixed,adaptive,flex,protected,protectedAdaptive stable
node --test tests/ari-adaptive-joints.test.mjs
```
The experimental lab includes a six-cycle per-arm joint probe using the
owner's current state, without writeback. Short probes are diagnostic only.

# Release 37 — embodied adaptive motor practice

The shared organism keeps the Release 36 physiology, identity, state schema, and existing directed locomotion. The live guard selects motor practice only for stable, well-supplied, mature (500+ cells) densely packed bodies with at least eight integrated muscle cells, an established local locomotor system, and negligible last deformation (at most 0.001). It also inherits the Release 36 stress, reserve, fatigue, stock, pressure, and motor-integration conditions. This is a conservative engineering threshold, not an independently validated biological optimum.

## Mechanism

Ari's previous contact solver can reject whole-body proposals when a movement would disconnect even one cell. On the original owner export, the control had no accepted contact-force feedback for 24 active cycles. The new guarded path always runs the existing mechanics first. Only when they yield no deformation and no accepted motor contact does it evaluate a local contraction from an already-computed force proposal. The local test:
- retains every initial contact and bounds relative movement to one XY lattice unit, preserving depth and limiting compression;
- uses existing activated muscle/support grip allocation and existing work cap;
- treats the sample as transient motor practice; no trial coordinates or trial translation are committed, and no trial movement is counted as travel;
- updates the existing compact grip strategy and value records only for participating cells or their immediate contacts. The reward is correlated physiological feedback, not independent causal proof. Structural differentiation does not receive additional practice reward.

The optional adaptive-shape and contact-only research arms commit the local constraint solution. Contact-only suppresses the legacy goal-axis thrust when enabled. Neither is the default: full physical propulsion remains unproven. No additional inference request, schedule, simulation cycle, database write, cell ceiling, or persistence schema is introduced. Practice uses additional bounded arithmetic over existing contacts, and therefore a monetary billing guarantee cannot be inferred from design or energy measurements.

Owner Mode maintains both the existing comparisons and a new **Compare embodied locomotion** action (six local cloned cycles per arm, no session step or sync). The optional **Show habitat movement** view displays the actual organism position; close-up remains available.

## Matched validation

Reproduce: `node scripts/ari-release37-locomotion.mjs /path/to/owner-report.json /path/to/results.json [scenario] [mode]`. Raw private exports must not be committed. The experiment used the same saved 887-cell snapshot (tick 12973) in all arms.

| Scenario | Cycles | R36 vs R37 modeled cost | R36 vs R37 travel | R36 vs R37 integrated muscle cells | Contact-feedback cycles |
| --- | ---: | --- | --- | --- | --- |
| Stable | 24 | 1.1035 / 1.1035 | 1.2032 / 1.2032 | 71 / 71 | 0 / 21 |
| Scarcity | 12 | 0.4055 / 0.4055 | 0.4961 / 0.4961 | 70 / 70 | 0 / 0 |
| Shift | 12 | 0.5670 / 0.5670 | 0.6156 / 0.6156 | 71 / 71 | 0 / 0 |
| Stable then scarcity | 24 | 0.9512 / 0.9512 | 1.1350 / 1.1350 | 69 / 69 | 0 / 12 |

All cells stayed connected. Stable arm matched measured energy (0.7762), nutrients, waste, skin, neural coverage (0.1511), average maximum need, allocated motor work, and travel. Existing lifetime local learning counter advanced from 15 to 4270 (+4255 updates), strategy-update counter from 5 to 602 (+597 updates). These are local update counts, not the number of distinct movement behaviors. Stable raw state length 45006 vs 45010 bytes. No paid model requests were made by the trials. Sequential timing varied (stable 8195 vs 6834 ms in one run); this does not establish actual production billing parity.

Rejected candidate results (stable): adaptive shape 1.1174 cost, 1.1984 distance, 69 integrated muscle cells, 888 connected cells; contact-only 1.0495 cost, 0.0958 total distance, 95 integrated muscle cells. Contact-only was actually active in 22 cycles and traveled only 0.0023 units during those cycles; the other two used the control path. This is not comparable to strong emergent locomotion and does not justify replacing the existing motor system.

Guarded practice is the only live addition. No increased movement speed or fully autonomous contact-driven travel has been demonstrated. Long-duration, multi-snapshot validation and actual billed usage remain unverified.

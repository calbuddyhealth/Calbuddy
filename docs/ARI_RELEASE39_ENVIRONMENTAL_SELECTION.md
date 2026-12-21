# Release 39: environmental selection and resource-efficient movement

Four independently testable changes, all implemented within the existing cycle:
1. **Spatial resource dependence.** Research reduces distant harvest by up to
   55% of the mature spatial-dependence factor, tapering to no change at the
   patch and for small bodies. Metabolic and action forecasts agree with actual
   capture. In the guarded policy, the stricter access curve is a selection
   criterion only; ordinary resource capture is unchanged.
2. **Terrain.** Smooth position-dependent texture and viscosity vary exposed
   contact traction and the existing reduced-order external mobility. No new
   gravity solver, rigid floor, full fluid mechanics or physics iteration.
3. **Motor selection.** Three contexts (free/rough medium and supported contact)
   retain four compact phase-response values each. Deterministic exploration
   and previous values guide the alternate external grip reaction. Per-cell
   signed force contributions use the existing mechanical contact loop, with
   equal-mobility cancellation. Prior grip, shape and motor learning remain
   separate. Transient practice earns local force feedback only.
4. **Energy efficiency.** Actual committed physical movement can earn a
   same-field marginal resource-opportunity estimate divided by paid motor
   cost. It is a prospective gain, never added to resources or actual harvest.
   Actual harvest and harvest/cost are independently measured.

Live use is guarded by R38 maturity, supplies, fatigue, environmental pressure,
connectivity and isolation gates. A replacement move must be committed, preserve
or improve near-field opportunity and goal progress, and travel no farther than
the baseline. Strong locality and reaction-only propulsion are research arms,
not enabled as the live default. No new provider calls, simulation cycles,
scheduled work, mechanical iterations, resource grants or DB writes. The
optional compact archive and bounded new arithmetic have overhead; actual cloud
billing parity is not verified.

## Matched experiments

Identical cloned source at tick 15987, 905 cells. 36 stable cycles, 12 scarcity,
12 resource shift, 24 transition and 100 extended stable cycles. R38 controls
vs R39 guarded matched the measured results below, also matching reserve, fatigue,
cell connectivity, neural coverage, nutrient stock, waste, skin, integrated
muscles and previous motor learning and strategies at every endpoint.

| Scenario | Cost R38/R39 | Harvest R38/R39 | Final energy R38/R39 | Distance R38/R39 |
|---|---:|---:|---:|---:|
| Stable | 1.5759 | .8435 | .7476 | 1.8872 |
| Scarcity | .4146 | .1458 | .5746 | .5506 |
| Shift | .5477 | .2783 | .7472 | .6780 |
| Transition | .9845 | .4517 | .5558 | 1.1244 |
| Extended | 3.9339 | 1.9824 | .7501 | 4.7811 |

Stable guarded: 24 eligible cycles, 18 actual selection-learning cycles, 6215
local force samples and zero accepted replacement moves. Extended guarded:
25 eligible of 100, 18 actual learning cycles, 6215 samples and zero accepted
moves. Existing safeguards limit the number of training opportunities.

Stable research:
- Strict proximity: harvest .6247 vs .8435, energy .7364 vs .7476; not promoted.
- R38 reaction-only: eligible displacement .0188, cost 1.4819.
- Variable terrain: .0145, cost 1.4971; did not improve propulsion.
- Contextual motor: .0193, cost 1.4835; 2.66% more eligible displacement, but
  slightly higher cost and lower final energy than reaction-only control.
- Motor plus energy-efficiency reward: .0193, cost 1.4835. Different contextual
  values, no incremental measured propulsion or harvest efficiency gain.
- Combined research: .0163, cost 1.2976, harvest .5473, energy .7292. Eighteen
  accepted physical moves and tiny positive prospective capture opportunities;
  overall reduced displacement and intake. Not promoted.
- Extended combined: .0178 eligible displacement vs .0188 reaction-only,
  harvest 1.7693 vs 1.9824; 19 accepted physical moves, 19 tiny positive
  prospective resource gains. Not promoted.

Extended controls were run with unchanged R38 policy before the precision
refinement; final guarded and combined were rerun after it. No raw owner
snapshot or private aggregate result is committed. The owner laboratory offers
a manually initiated cloned comparison; no live state is altered by it.
122 automated tests passed. This demonstrates guarded feedback and preserves
the tested endpoints; it does not establish longer-term maturation, improved
live gait, or universal capability/billing parity.

# Release 59 — Gill ventilation

Six gill anchors drive local exchange. Each active step costs 0.0001 simulated energy in total. Waste leaves the branchial cell and its most loaded direct neighbor, bounded by their available waste. Motor isolation inhibits the pump. This model does not simulate dissolved oxygen. The owner lab and export show the latest cycle.

The skin view uses a softer face and six flexible plumes. The client loops the sweep using saved amplitudes while waiting for the next shared step. Rendering alone never advances metabolism. Reduced motion suppresses looping. Existing cell and muscle views retain all coordinates.

## Matched checks

Run node scripts/ari-gill-check.mjs SNAPSHOT CHECKOUT ENV 16 ARM with the same wrapped R58 state at tick 28346 in both arms (58 and 59). Each challenge starts after four steps. No live writes. Results are simulation units.

| Condition | Distance in both | R59 gill export | End stock R58 / R59 |
| --- | ---: | ---: | ---: |
| stable | .8548 | .2271 | .8251 / .8236 |
| shift | .8176 | .1832 | .8465 / .8449 |
| scarcity | .3715 | .1457 | .5849 / .5834 |
| motor | .1496 | .0581 | .8176 / .8174 |

Motor export occurred before isolation. No losses in either arm. The small stock decrease is a tradeoff. Total gill export is not the net improvement over existing clearance. These short single-seed checks cannot establish a long-term survival advantage. Mean packed state grew by about 26–61 bytes. No extra requests, scheduled jobs or paid services.

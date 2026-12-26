# R53 • Unified cellular body trial

Open Ari Lab → Trials → R53 · Unified body. Run comparison on a mature shared snapshot. The local module worker advances two independent copies for 12 steps. Switch between surface and cell types during or after the run. Rotate either view with the same camera. Pink cells are contractile. The surface is a shaded union derived from the projected cell volumes. No autonomous animation or manually drawn anatomy is overlaid.

The initial configuration is an engineered placement of existing cells. It changes their physical neighbors and preserves identity slots, genomes, role assignments, internal stores and prior learned values. It is a comparison of starting anatomies, with no simulated construction cost, not a demonstration that Ari grew the new body organically. Old learned relationships may no longer be useful after relocation. Newly disconnected configurations are rejected on hydration. After initialization the regular mechanics solver determines positions. The trial distributes muscle along the trunk and appendages, caps directed contraction at 0.0019 work units, and excludes centroid settling from directed propulsion. The R51 muscle-driven steering model still supplies directed thrust. This is a reduced-order simulation, not full fluid dynamics.

## Local paired replays

Run node scripts/ari-cell-body-check.mjs REPORT.json 40 stable base and repeat with body as the last argument. The script accepts shift, scarcity and motor for interventions beginning after four cycles. Motor asserts zero work and translation on all twelve isolated cycles. All comparisons used the same original saved state for each pair. Stores equal energy plus reserve. Each cell count finished at 914 with zero losses and births.

| Start tick | Environment | Cycles per arm | Food progress | Harvest | End stores | Connected muscle | End fatigue |
|---|---|---:|---:|---:|---:|---:|---:|
| 26788 | Stable | 40 | 2.0014 → 2.2424 | .9420 → .9324 | .8621 → .8713 | 72 → 136 | .0456 → .0922 |
| 26788 | Scarcity | 16 | .6390 → .7371 | .2180 → .2209 | .6544 → .6495 | 69 → 135 | .0798 → .0801 |
| 26788 | Shift | 16 | .8134 → .9157 | .4253 → .4229 | .8802 → .8810 | 72 → 131 | .0813 → .1005 |
| 26788 | Motor isolation | 16 | .1887 → .2191 | .3402 → .3452 | .8972 → .9066 | 71 → 131 | .0973 → .0967 |
| 26736 | Stable holdout | 24 | 1.0430 → 1.4075 | .3886 → .3941 | .8219 → .7976 | 72 → 128 | .0024 → .0368 |

The 16-cycle motor totals include four cycles before isolation. The holdout was excluded from tuning the new anatomy. The runs overlap and are descriptive. Several contraction limits and placement variants were screened on the later snapshot. Longer runs, recovery, motor reach and prior learning need evaluation before replacement. In the stable 40-cycle replay, simulated expenditure was 1.7160 → 1.6977. Local process CPU was 42.76 → 39.52 seconds but rose on the holdout from 24.53 to 25.52 seconds. Timing includes validation and fluctuates under concurrent load. These are not hosting charges.

Keep shared Ari unchanged. The trial uses local device CPU and memory on request. No additional inference, scheduled work, database writes or server simulations.

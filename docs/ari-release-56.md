# Ari R56 — continuous surface

The homepage and owner lab draw an implicit contour around the same projected XYZ cells as the inspection view. The stored skin thickness and integrity adjust radius and color. Cells without coating still contribute their underlying volume. The smooth outline does not imply a complete biological seal. The lab's Muscles button isolates contractile cells in pink with brightness linked to activation. The existing 3D cells and habitat controls remain available.

The R55 live path supplied cell IDs without the exposure array used by the still renderer. R56 reads the packed coating directly. Position and coating blend between verified snapshots. No autonomous animation is added when updates stop. The skin simulation and persistent schema stay at 55 while the lab report identifies release 56.

## Replay

Run node scripts/ari-surface-check.mjs SNAPSHOT R55_VIEW_PATH ENV 16 for each scenario. Use a shared export containing live.state and the earlier js/ari-unified-view.js from b368d4f in a separate checkout. Both arms start from tick 28321, 914 cells. The baseline uses R55 draw with full geometry because its live path could fail. Each pair advances and renders at a matched angle before deep comparison of saved simulation state.

| Environment | Identical steps | R55 roughness | R56 roughness |
|---|---:|---:|---:|
| stable | 16/16 | 17.01 | 1.22 |
| shift | 16/16 | 16.75 | 1.22 |
| scarcity | 16/16 | 17.09 | 1.22 |
| motor | 16/16 | 16.89 | 1.22 |

Roughness measures mean absolute horizontal second differences of green intensity inside the opaque region at 420 × 260. This proxy also responds to changes in shading. Motor isolation stops travel in both arms. Tests cover the live path, intermediate poses, skin changes, reduced motion, stopping on the last frame and muscle inspection.

Local canvas timings over 34 warmed draws per size were approximately 5.9 → 3.7 ms at 360 × 240, 10.4 → 5.1 ms at 540 × 380 and 19.1 → 7.5 ms at 720 × 420. Device timings vary. There are no changes to requests, server compute, scheduled work, database storage or model calls. Reverting the UI files requires no state migration.

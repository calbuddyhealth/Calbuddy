# R57 — Axolotl body plan and 5,000-cell support

A one-time production migration retains the unified body's ID slots, coordinates, neural and tissue state. It binds 21 landmarks for the head, jaw, paired eyes, six gills, four feet and tail. The old 1,500 default becomes 5,000. Smaller ceilings and subsequent overrides persist. Protected interventions defer adoption. Additional cells still require the usual energy, matter, viable parent and contact checks. A small spatial preference favors buds near the head, gills, feet and tail.

The visible membranes, digits, reflective eyes and gill filaments follow those cells. They are surface geometry. They do not grant new sensory, respiratory or swimming capabilities. The muscle and cell views continue to show the underlying simulation.

## Matched tests

Use node scripts/ari-axolotl-check.mjs FILE CHECKOUT ENV 16 ARM on the same R56 snapshot for each checkout. ARM is 56 or 57. The baseline is a3bc938c. The starting tick was 28,339 with 914 cells. Both arms used the same seed and environment. The complete trajectories matched after excluding the new landmark IDs, release marker and growth ceiling. No births or losses occurred in these short replays.

| Condition | Distance | Harvest | Energy plus reserve | Average R56 bytes | Average R57 bytes |
|---|---:|---:|---:|---:|---:|
| stable | .8024 | .2642 | .7784 | 48259 | 24483 |
| shift | .8361 | .2823 | .8225 | 48245 | 24446 |
| scarcity | .4059 | .1817 | .5803 | 48199 | 24502 |
| motor | .1969 | .2768 | .8151 | 48148 | 24384 |

Motor isolation was applied after four steps and stopped further travel. These are simulation units. Local CPU time across four replays was about 15% lower, including validation. Hardware and load affect timing. These results cannot establish the future bill at a higher population.

## Capacity, bandwidth and recovery

Cell IDs use a disjoint link range above 1,499. Growth expands slots only when needed. Occupied cell enumeration avoids per-cell temporary arrays. The owner advance checks existence without first downloading the full state. Public requests that obtain a lease skip a redundant read. Both projections reuse the same compressed body without copying private envelope data. Scheduler, model calls and batch budgets are unchanged.

Run node --test tests/ari-axolotl.test.mjs to check link IDs, growth, protected migration, 3D placement and four full-size shared cycles. The final synthetic 5,000-cell owner snapshot measured 212,235 bytes before compression and 73,060 after compression. Larger populations can take longer and use more bandwidth. This is a capacity test, not a long-term trial at the maximum.

Apply the bounded compressed body migration before the code. Uncompressed states still have a 65,536-byte limit. The compressed envelope and decoder have separate 384 KiB bounds. To roll back appearance, disable the R57 surface while retaining the expanded decoder, link format and grid support. Lowering the growth ceiling preserves existing tissue.

# Shared Ari locomotion • Release 51

The existing server clock applies the evolved timing to Ari's current cells. No new scheduler, model calls, external storage or migrations. The controller uses the existing learned motor band. The lab research arms and their cloned states stay separate.

On trained, healthy cycles with energy above 0.60, reserve at least 0.085 and fatigue below 0.36, use motor protection and compare two stride proposals within one simulation step. Keep the evolved proposal only with better positive target progress, at least the same travel and no extra simulated motor cost. Dormancy, thinking, challenges, isolation and explicit experimental overrides retain their prior policies. Rest and spontaneous practice keep their original movement. This does not guarantee future harvest or unchanged compute time.

After a normal shared tick the owner export records sharedGait.uses (cumulative accepted proposals) and sharedGait.last. A zero count is valid. Public views exclude these fields. To back out the shared adoption, revert the adoption commit and redeploy. Keep the shared row in place.

## Matched replays

Run node scripts/ari-shared-gait-check.mjs REPORT.json 40 stable with a private pre-adoption report. For challenges use 12 steps and shift or scarcity, applied before step 5. Each row starts both arms from the same snapshot. Earlier snapshot had 912 cells, latest had 914. These overlapping runs are descriptive and do not estimate independent population effects.

| Snapshot and condition | Steps | Progress R40 → shared | Harvest R40 → shared | Integrated muscles R40 → shared | Accepted |
|---|---:|---:|---:|---:|---:|
| Latest stable | 12 | .4828 → .4974 | .1852 → .1857 | 71 → 72 | 1 |
| Latest stable | 40 | 1.6561 → 1.7363 | .7209 → .7248 | 69 → 72 | 6 |
| Earlier stable | 40 | 1.9772 → 2.0259 | .8979 → .8981 | 71 → 72 | 2 |
| Latest shift | 12 | .6101 → .6267 | .2907 → .2903 | 71 → 72 | 1 |
| Latest scarcity | 12 | .4603 → .4741 | .1390 → .1392 | 70 → 71 | 1 |

No births or losses were observed. Latest 40-step waste rose from .0665 to .0669 while simulated cost fell from 1.4749 to 1.4720. The experiment compares the combined policy, including protection. No claim of faster growth or a billing guarantee.

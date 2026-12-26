# R49 · Adaptive soft-body crawl

In the owner lab Overview, open **Release 49 · Watch Ari crawl** and select **Start crawl**. The worker runs up to 24 local steps starting with a copy of the current shared state. Stop, hide the tab or sign out to discard the run. Each run starts fresh. For an exact matched comparison use a single export with the CLI below.

## What moves

The controller groups recruited, connected muscle cells by position along the existing steering axis. Ten temporary sections contract in sequence from head to tail. Activation, motor work and local medium traction set the shortening and grip. At each of 48 intervals, translation balances the drag on all eleven nodes. The signed stroke is limited by the work budget, steered along the existing axis and passed through the habitat collision solver. The existing expenditure, resource and developmental logic receives the resulting movement. Rest does not propagate spontaneous drift in this arm.

The worker tries three contraction widths and adjusts its choices using progress per unit of motor cost and an exploration bonus. Only the trial remembers these choices. The axial view follows the steering direction and shows the same section lengths and drag used by the solver. The drawn thickness approximates conserved volume. The camera tracks travel along the path, with the head always on the right. This projection has no independent lateral bending or per-section obstacle collisions. The ten sections are prescribed. No new anatomical segments have evolved in shared state.

## Matched checks

Three December snapshots of the same organism, with challenges applied before step five. Progress sums signed reductions in distance to each currently chosen food patch. Travel measures total path length. The control uses optimized R48 with motor protection. Each pair below is control / crawl.

| Snapshot | Scenario | Steps | Travel | Progress | Harvest | Energy + reserve | Integrated muscles |
|---|---|---:|---:|---:|---:|---:|---:|
| 21 | stable | 16 | 0.8056 / 0.8365 | 0.7533 / 0.7815 | 0.3009 / 0.2991 | 0.8068 / 0.8038 | 91 / 91 |
| 22 | stable | 24 | 1.0800 / 1.5667 | 1.0798 / 1.5576 | 0.3554 / 0.3699 | 0.8055 / 0.8173 | 70 / 70 |
| 25 | stable | 24 | 1.2583 / 1.4971 | 1.2584 / 1.4976 | 0.5375 / 0.5416 | 0.8719 / 0.8778 | 72 / 71 |
| 25 | scarcity | 12 | 0.5558 / 0.6119 | 0.5557 / 0.6120 | 0.1659 / 0.1661 | 0.7179 / 0.7179 | 71 / 71 |
| 25 | shift | 12 | 0.5860 / 0.6791 | 0.5861 / 0.6793 | 0.2428 / 0.2428 | 0.9115 / 0.9110 | 71 / 71 |

The no-grip arm traveled zero in all five runs. All arms reported zero active motor coverage gaps. The final stable December 25 comparison ended at 913 cells in both moving arms. One fewer integrated muscle there and lower harvest on December 21 rule out promotion. The December 22 snapshot was held out from tuning. These short runs do not establish long-term benefit. CPU times vary, and the local worker adds device load during playback. No new scheduled operations, model calls or database writes.

## Reproduce

Keep the exported report private. Run with Node 24 from the project root, substituting each snapshot and matching step count. Each command compares motor, crawl and no-grip arms.

```sh
node scripts/ari-crawl-compare.mjs "$REPORT" 24 stable
node scripts/ari-crawl-compare.mjs "$REPORT" 12 scarcity
node scripts/ari-crawl-compare.mjs "$REPORT" 12 shift
node --test tests/ari-crawl.test.mjs
```

# Release 51 · Transfer of locomotion baselines

Owner preview only. On Overview, open **Release 51 · Compare research gaits** and choose Run comparison. Each run uses four disposable copies over six ticks, the same aggregate 24 cell steps as R50. The animation shows the candidate's axial projection. The table compares food progress, harvest, simulated expenditure, stored energy and integrated muscles. A regression against any of R49, spacing alone or R50 is flagged. The worker has no write or promotion path. There is no new billable API, storage or background job. Local computation, memory and static asset transfers remain real costs. The test does not establish an unchanged invoice.

## Research sources and compatibility

* [Riddle SNS](https://github.com/sriddle97/SNS-Controlled-Peristalsis) · MIT. Port of the three-segment forward Euler oscillator from Controller Design and 2D Simulation/SNS_Worm_Sim.m, source blob 7dc10b5f24c4723f3a0f48a5984d82b51abfd3a6. A 5,000-step offline simulation provides a sampled shortening pulse. Ari phases it through ten sections using its own motor signals. This transfers a waveform. The original robot, closed-loop sensors and physics are not running in the app.
* [EvoGym](https://github.com/EvolutionGym/evogym/blob/main/examples/world_data/speed_bot.json) · MIT example, source blob 9f7694774a245760cc5c96104ed01792f7a5d31b. Horizontal actuator fraction per occupied column adjusts contraction duration in paired sections. This is a projection of an example structure. The separate [robot and policy dataset](https://huggingface.co/datasets/EvoGym/robots-with-policies) has a noncommercial license and serialized policies for another simulator. No dataset or policy weights are bundled. See [license notices](ARI_R51_LICENSES.txt).
* [MAP-Elites](https://arxiv.org/abs/1504.04909) informed the small deterministic search. From three initial profiles and 160 mutated proposals, keep the highest total predicted displacement in each activation duty and end-section contrast bin. Eleven bins filled. Only the nine active motor samples from the first 12 December 21 steps were used for fitting. The winner used full SNS weighting, no layout adjustment and a timing multiplier of 0.9708. The raw waveform accounts for most of the gain. The reduced solver omits future metabolic responses, obstacles and decision changes. More elaborate environmental or population simulators would change the task and budget.

The pulse adapter bounds per-section peak activation by recruited drive and total shortening by the original wave. The existing work cap, collision handling, traction, habitat, energy settlement and growth policy remain in place. R51 candidates share the R50 spacing controller, with pair edits disabled to isolate timing. The limited variant mixes a quarter of the evolved waveform after positive progress at most once every four ticks, subject to the R50 energy and challenge checks. It was added after inspecting the first five runs.

## Results

792 matched simulation steps, including a no-grip check. Values below are signed progress towards the currently selected resource. Percentages compare evolved timing to the strongest of R49, spacing and R50 on each row. Scarcity and shift begin before step five on the December 25 snapshot. Extended uses the same snapshot for 40 stable steps. A dash indicates an unrun comparison.

| Snapshot | Steps | R40 | R49 | Spacing | R50 | SNS | Speed Bot | Hybrid | Evolved | Limited | Gain |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Dec 21 | 12 | 0.5807 | 0.5985 | 0.6001 | 0.6000 | 0.8098 | 0.5127 | 0.7267 | 0.8106 | 0.6141 | 35.1% |
| Dec 22 | 12 | 0.5645 | 0.8984 | 0.9063 | 0.9063 | 1.0528 | 0.7738 | 1.0267 | 1.0539 | 0.9195 | 16.3% |
| Dec 25 | 12 | 0.6019 | 0.6333 | 0.6581 | 0.6579 | 0.8859 | 0.5503 | 0.8067 | 0.8877 | 0.6761 | 34.9% |
| scarcity | 12 | 0.5557 | 0.6120 | 0.6420 | 0.6421 | 0.8428 | 0.5379 | 0.7600 | 0.8444 | 0.6489 | 31.5% |
| shift | 12 | 0.5861 | 0.6793 | 0.6901 | 0.6902 | 0.9422 | 0.5416 | 0.8385 | 0.9435 | 0.6969 | 36.7% |
| extended | 40 | 1.9772 | 2.7463 | 2.8663 | 2.8666 | — | — | — | 3.5278 | 2.9300 | 23.1% |

In the extended comparison the evolved profile harvested 0.9691 vs R50's 0.9219, spent 1.7790 vs 1.7398 and ended with 0.8542 vs 0.8459 stored. Both ended with 913 cells and 71 integrated muscles. In shift, evolved timing ended with 70 muscles to R50's 71. The no-grip 12-step replay had zero travel. All three legacy replay state digests matched prior logs in scarcity, shift and the extended scenario. The runs use three snapshots from one organism, with overlapping windows. This is insufficient evidence for production replacement, long-term evolution or superiority across arbitrary tasks. No trial was promoted.

[Per-arm results](ARI_R51_RESULTS.csv) include process CPU seconds on a shared machine with concurrent runs. The column cost is simulated expenditure. Arm names fixed by the scripts include elite for evolved timing and guarded for limited timing.

## Reproduce with Node 24

Keep source exports and extracted samples private. R40 refers to a checkout at aa2703a4e9a37de0c89cc3b138317f244293250e. Swap the export and scenario to reproduce the other rows.

```sh
TMPDIR=$(mktemp -d)
node scripts/ari-r51-seeds.mjs --check
node scripts/ari-r51-training.mjs "$DEC21" > "$TMPDIR/ari-samples.json"
node scripts/ari-r51-evolve.mjs "$TMPDIR/ari-samples.json" | diff - js/ari-elite.js
node scripts/ari-r51-match.mjs "$DEC25" 12 stable 49,spacing,50,sns,speed,hybrid,elite,guarded,slip
node scripts/ari-r51-match.mjs "$DEC25" 12 scarcity 49,spacing,50,sns,speed,hybrid,elite,guarded
node scripts/ari-r51-match.mjs "$DEC25" 12 shift 49,spacing,50,sns,speed,hybrid,elite,guarded
node scripts/ari-r51-match.mjs "$DEC25" 40 stable 49,spacing,50,elite,guarded
node scripts/ari-r51-match.mjs "$DEC25" 40 stable 40 ../r40
node --test tests/ari-{research,anatomy,crawl,lab-dashboard,advanced-locomotion,economics,efficient-motor,regulation,3d-life,adaptive-joints,developmental-memory,mechanogenesis}.test.mjs
```

75 targeted tests passed. The worker and canvas were exercised locally. Signed-in mobile rendering remains unverified.

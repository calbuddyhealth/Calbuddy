# R52 movement-dependent grazing trial

Research branch only. The default shared step remains R51. Pass profit=true only in a replay. No new services, timers or database changes.

The test arm limits harvest to fresh distance toward a patch, with a full serving at 0.025 habitat units. Access averages the actual start and end. Food settles after translation and before tissue flow. A separate moving average tracks four forage choices at two pressure levels. Returns include ambient income, full settlement costs and a fatigue penalty. Rest, emergency recovery, explicit goals and owner interventions have priority. No lethal state is added.

Run node scripts/ari-profit-check.mjs REPORT.json 80 stable on a private pre-trial export. For shift or scarcity run 16 cycles, introducing the challenge before cycle five. Run node scripts/ari-stationary-check.mjs REPORT.json for four cycles with translation clamped. The latter requires a healthy mature start.

| Replay starting at tick 26788 | R51 food | Trial food | R51 end stores | Trial end stores |
|---|---:|---:|---:|---:|
| Stable, 80 cycles | 1.6075 | 1.6222 | .7976 | .7829 |
| Shift, 16 cycles | .4253 | .4234 | .8802 | .8981 |
| Scarcity, 16 cycles | .2180 | .1727 | .6544 | .6118 |

With translation clamped, food fell from .0792 to zero. Combined stores changed by +.0038 and −.0861 respectively. The active arm makes movement consequential but loses too much during scarcity. Hold for further work. No growth-rule changes retained.

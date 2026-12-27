# R66 · Aquarium exploration

The production clock adds five normalized values to eligible digit-enabled bodies on the next ordinary update. These record lane, height, proximity to glass, heading and stroke phase. Each new step saves the previous route endpoint. The viewer samples the same seeded route at the age of the current snapshot, bounded to six minutes. Reduced motion uses the saved pose. Zooming centers the body for inspection.

The current water motor mode and positive displacement gate propulsion. Effort, energy and fatigue constrain travel. Oxygen, visual direction and energy bias targets. Swimmers turn, stroke, glide and pause. Walkers settle to the substrate and alternate diagonal steps. The bed uses projected foot anchors, an approximation rather than a contact solver. Tank coordinates are local to the existing resource map. A visible trip awards no extra food, movement or fitness. The controller uses no extra requests, writes, timers or inference services.

## Matched checks

Use a private R65 public-state export under live.state and separate R65 and R66 checkouts. Run the R66 script with each checkout, arm and environment, for example

    node scripts/ari-tank-check.mjs snapshot.json ../baseR65 stable 24 65
    node scripts/ari-tank-check.mjs snapshot.json . stable 24 66
    node --test tests/ari-tank.test.mjs

From tick 28684, all four 24-step trajectory digests were equal after omitting only the tank field. Each step checked storage round trips. Mean packed bytes by arm follow.

| Environment | R65 | R66 | Swims / walks | Final energy |
| --- | ---: | ---: | ---: | ---: |
| stable | 24116 | 24043 | 11 / 6 | 0.7164 |
| shift | 24084 | 23995 | 11 / 6 | 0.7348 |
| scarcity | 24057 | 23979 | 5 / 3 | 0.5555 |
| motor isolation | 23983 | 23892 | 5 / 3 | 0.7443 |

Local timing varied under load. A concurrent 20-step server and packing comparison averaged 1.60 CPU seconds for R65 and 1.53 for R66. Neither this nor the regression checks predict production billing. Test repeated snapshots separately from biological outcomes.

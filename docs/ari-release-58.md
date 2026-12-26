# R58 — sight and feeding

Each eye samples the four simulated food patches from a sensory cell. Direction, range and local nutrition control the signal. The eyes reduce uncertainty in food estimates and help break close choices subject to predicted return, fatigue, emergency, receptor and communication safeguards. They cannot see a camera or interpret images.

The jaw cell controls capture of 18–40% of available food depending on proximity. Actual capture is capped by the existing harvest formula. Surface absorption remains available. Rest yields no meal. Bite energy is part of the harvested total. Opening is a simulated feeding reflex, not a separate physics simulation of teeth or swallowing.

The renderer projects rays onto the skull and eyes in local coordinates. The visible iris shifts with attention. Lip shading and aperture follow the jaw. Between successive bites the renderer interpolates closure. Lab telemetry reflects the last completed cycle. No new storage tables, external calls, scheduled jobs or model invocations.

## Reproduction

Run node scripts/ari-face-check.mjs FILE CHECKOUT ENV 16 ARM for each checkout using the same public R57 snapshot in live.state at tick 28342. Use 57 for baseline 5c8deb6 and 58 for candidate. Motor isolation begins after four steps. In 16-step comparisons, normal, shift and scarcity harvest were respectively .2778, .3067 and .2059 in both arms. Shift travel was .8513 vs .8512. With muscles disabled the total harvest fell from .2925 to .2560 and energy plus reserve from .8308 to .7957. Neither arm moved during isolation. No cells were lost in any replay.

Run node scripts/ari-sight-probe.mjs FILE for a fixed-state comparison varying habitat location, time and environment. In 128 economy-mode probes the visual channel changed 128 cue vectors and one selected action. This is limited behavioral evidence and does not establish improved long-term survival.

# R81 adaptive resource forecasting

The shared organism scores two predictors per sector against the current sensory cue, using only earlier observations to make a prediction. It evaluates errors after a forage event. It blends the cue with either the last stock-adjusted observation or an exponentially smoothed average. The candidate score is the discounted reduction in absolute error compared with the cue alone. A switch requires enough evidence and a margin to reduce oscillation.

After five observations, one miss exceeding the cue error by 0.12 or two successive misses exceeding it by 0.015 reset trust and restore the cue. New evidence can requalify either predictor. Unexpected depletion, challenges and long absences invalidate prior calibration. Resting does not supply a training label. Counts are bounded local diagnostics, not lifetime totals.

Owners can inspect Adaptive forecasting in the live laboratory and learningStrategy in its report. Learning history stays out of the public projection. Older snapshots migrate during normal steps. No new crons, model requests, tables or service dependencies.

Run node --test tests/ari-r81.test.mjs and node scripts/ari-r79-comparison.mjs. Across 24 simulated seeds, R80 and R81 both beat reset forecasts on every seed. Mean absolute error moved from 0.0427231 to 0.0422367 across 1536 predictions. Low-energy foraging stayed at 96 of 96, and harvest across 768 background cycles moved from 26.9601 to 27.0215. These are short, correlated simulation probes. They measure resource learning only.

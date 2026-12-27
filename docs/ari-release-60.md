# Release 60 — Freshwater habitat

The existing neural controller supplies direction and a collision-tested speed request. In open water the integrated tail muscles bound that speed using alternating contraction, local drag, work and available oxygen. Weak strokes shorten the step. Loss of power during a swim requires settling before bottom walking. Stroke fatigue triggers landing and the existing gait supplies bottom propulsion. Clearance above the local bed is separate from the resource map's three coordinates.

The six gill strokes transfer oxygen down a concentration gradient into a finite body store. Basal and motor use draw down that store. Surface mixing replenishes the local water. Oxygen gates swimming, leaving bottom movement available for recovery. All units are normalized simulation values. The model does not solve fluid flow or model gas exchange in individual cells.

The renderer replays the latest effort over the saved cell positions between updates. Only the shared simulation can change the world position, resources or oxygen. Muscle and X-ray views keep the measured cell positions. The saved state uses the existing codec and scheduled jobs.

## Checks

Run node scripts/ari-water-check.mjs SNAPSHOT CHECKOUT ENV 24 ARM using the same wrapped Release 59 snapshot for both checkouts. Use arm 59 or 60 with stable, shift, scarcity or motor. Challenges start after four cycles. Compare distances, food, stock, cell losses, reserve and gait counts. The digest excludes only the new water field.

From tick 28349, measured distances matched in each pair. Stable 1.3285, shift 1.2477, scarcity 0.5224, motor 0.6113. Stable produced 12 swimming and 5 walking steps out of 24. Intake and ending energy matched in each pair. No cell losses. Motor isolation inhibited propulsion. A separate 12-cycle step and packing check averaged 24522 vs 24051 bytes with level 4 compression for water bodies. The checks do not predict long-term survival or billing.

# Release 62 — Digit control and clear water

Each of the 18 digits recruits a distinct nearby integrated contractile cell. The controller retains viable assignments and derives a six-bit command per digit from local activation, pressure and load. It reuses contractions already charged by the motor model. The saved word is (cell index + 1) × 64 + drive, with zero reserved for an unbound digit. Rest and isolation remove drive. Partial anatomy retains the earlier gait. During bottom walking, stance-weighted grip can shorten a requested stride but cannot increase it. Swimming still depends on tail output and oxygen.

The client animates flexion, spread, lift and the traveling body wave from these signals. Water highlights, kick droplets and touch ripples are visual effects. They neither advance the organism nor issue server requests. Individual digits are actuated appendages, without a separate skeletal solver for each joint.

## Matched checks

Run node scripts/ari-digit-check.mjs SNAPSHOT CHECKOUT ENV 24 ARM with a wrapped Release 61 snapshot and arm 61 or 62. The test records a digest of each trajectory excluding only the added digits field. Challenges begin after step 4.

From tick 28520, the paired digests matched within each scenario. For stable, shift, scarcity and motor isolation, distances were 1.2644, 1.2406, 0.5020 and 0.6112 respectively. Neither arm lost cells. All 18 muscles were recruited during each run. The matched stable runs each included 12 swimming and 5 walking cycles. Blocking individual channels and testing grip limits is covered separately in tests/ari-digits.test.mjs.

Level 5 compression retains the existing codec. In a 20-step alternating check of the new engine with and without digit control, mean packed size changed from 24121 to 23892 bytes. Fixed 24-step batch CPU times varied with load. No new service, scheduled tick, model request or database round trip. These local checks do not guarantee billing or long-run outcomes.

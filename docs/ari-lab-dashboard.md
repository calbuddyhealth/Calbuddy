# Owner laboratory dashboard and report

The existing owner-gated lab now defaults to Overview; Body, Language and Experiments are tabbed views. Advanced metrics and isolated trials are expandable. All original interventions and individual JSON exports remain available; no live physiology, learning policy, sync frequency or account access rule changed.

The **Download report** button creates a local `ari-lab-report-<UTC timestamp>.json` with schema version 1:

- `summary`: key live measurements and experiment counts for quick review.
- `live`: complete current synthetic state, decoded physiology, cell counts, observed needs, all learned signs, signal dictionary, visibility arms, recent signals/cycles, and up to 20 matched function probes recorded on this owner device.
- `isolated`: controlled experiment history (up to 40), Genesis history (up to 12) and legacy specimen state, labeled separately from the account organism.

The export neither starts a test nor requests remote compute or synchronization, and does not transmit the report. It includes synthetic runtime and experiment seeds for reproducibility, but no account ID, token or conversation history. Saved isolated results and probe history are device-local; results on other devices are not collected. Live state is the current in-memory state, and its synchronization status is labeled. Raw state and decoded summaries are captured together without writing the organism.

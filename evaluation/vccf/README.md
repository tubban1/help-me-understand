# Research adapter (development only)

VCCF is independent of this product. This adapter captures authorized synthetic experiment evidence, not scores or certification. It does not add MCP tools, change production traffic, or submit research telemetry.

Contract: VCCF `p0/evidence-contract-0.2.schema.json`, vccf.evidence/0.2; public development cases only. The baseline before adapter work is product commit b4eccc6b5756c253ccf82c622b6f8bdbe001ed0e (v0.30.7). Record the actual tested commit separately.

- `node --test test/research-adapter.test.mjs`: deterministic evidence-contract tests.
- `node evaluation/vccf/smoke.mjs /absolute/new/output-directory`: fixture-only local MCP creation + actual browser export, using built product and installed dependencies, local dev server on 127.0.0.1:4182, Chrome via CHROME_PATH. Set VISUAL_ENABLE_LOCAL_RENDER=1 and VISUAL_ENABLE_RENDER_WORK=1 before starting local server. Never use a public endpoint for the fixture runner.
- Each run captures request, RPC result, portable work, sampled PNG exports, integrity hashes, wall times, and observed errors. A frame export is not DOM geometry, actual playback or a full interaction trace; these remain null. Sampled states are recorded as requested inputs, not as verified displayed values. Model/version/tokens/cost are unknown for fixture runs. No generated user content, holdout assets or credentials are accepted by the fixture runner.
- `node evaluation/vccf/verify.mjs /absolute/run-directory`: validate bundle integrity.

For model experiments, an independent orchestrator must capture full authorized model provenance, exact prompt, provider-reported token/cost, permission manifest, retries, tool traces and budget matching. This development adapter only supplies the product boundary; it cannot observe hidden host reasoning or claim model attribution. Add independent browser state/geometry oracles, sealed item custody, anonymous review and cross-pipeline baselines before M1/M2. Do not commit raw experiment artifacts or export real user data.

## Actual browser observations

Run `node evaluation/vccf/observe.mjs /absolute/new/output-directory` against the local built service, then `node evaluation/vccf/verify-observation.mjs /absolute/output-directory`. Captures real pixels, viewport/element geometry, timeline seek/play/pause/restart, stepped story next/back and enumerated explorer inputs (41 revenue states at each viewport). The fixture runner does not test all EVA tasks or establish formal CAP scores. A sampled state or explicit slider restoration is not evidence of reset-button behavior.

Version 0.2 records explicit fixture provenance, unknown model usage and billed cost as null, and displayed-state readback for every recorded frame. Independent schema/integrity validation is owned by VCCF, not imported into this repository. Historical 0.1 evidence stays historical; no silent upgrade or compatibility conversion.

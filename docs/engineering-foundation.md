# Engineering foundation — product only
This repository owns the implementation. VCCF is an external, versioned measurement standard; no source imports, Git submodules, linked worktrees or joint release process are required. Exchange portable work, versioned evidence and independent reports only.

## Current product work
- Timeline containment is explicit: a track may declare containerId; reject a moving container or a frame outside it. No inference of art direction from arbitrary rectangles. Corrected the old overflowing fixture and kept a negative test.
- Export receipts read actual displayed values, step, time, labels and visible marks. A zero-based step selects a page of a stepped story. Reject mismatches and engine errors. This is state readback, not proof of quantitative geometry.
- narrowLayout is an authored mobile layout-only contract. Every compiled mark is positioned once; semantic content is reused; stepped story moves are re-authored. It is not an automatic reflow of arbitrary spatial compositions or continuous motion.
- directionPlan stores multiple authored concepts, selection and actual mark-bound critique targets. It is planning evidence, not a quality score.
- npm run gate runs the targeted engineering gate; npm run gate:full includes all browser scripts. Use locked dependencies and pinned Chrome. No partial gate is described as the full browser suite.

## Clean identity
Canonical product domain: help-me-understand.world2.co. Legacy Vercel project name and MCP URI still need coordinated migration. Do not cut off legacy domain or rename the authenticated deployment project before updating and independently checking OIDC, storage, published plugin metadata and live tool/resource delivery. The research repository must not be an upstream code source.

No aesthetic uplift or scientific validation is claimed by these changes.

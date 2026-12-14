<div align="center">
  <img src="public/brand/logo-512.png" width="100" alt="Help Me Understand logo"/>
  <h1>Help Me Understand</h1>
  <p><strong>Turn information into interactive visual experiences.</strong></p>
  <p>Visual briefs · Animated explanations · Interactive explorers · Mathematical and spatial diagrams</p>
  <p><a href="https://visual.world2.co/">Try the live studio</a> · <a href="#connect-your-agent">Connect your agent</a> · <a href="#real-output">See real output</a> · <a href="#example-prompts">Example prompts</a></p>
</div>

Help Me Understand (formerly World2 Visual) is a remote MCP App that lets your agent turn supplied knowledge and data into editable, explorable visual works. A single canvas combines hand-drawn geometry, charts, formulas, draggable graphs and rotatable 3D scenes. The agent supplies the semantic content; the service validates and renders it without a separate paid model.

## Interactive in 11 seconds

![Real interaction demo: change revenue, step through a story, and rotate a 3D model](docs/examples/interactive-demo.gif)

Actual interactions recorded from the live studio, with brief English captions. The preview loops automatically. [Watch the 11-second MP4 with spoken English narration](docs/examples/interactive-demo.mp4) · [Try it yourself](https://visual.world2.co/).

## Real output

These are **actual browser-rendered examples**, not AI-generated mockups. The data and relationships are illustrative; the screenshots were captured from the working release candidate. The interaction demo above was recorded from the live v0.12.1 service. Open the live studio to interact with the examples.

| Visual brief | Interactive explorer |
| --- | --- |
| ![Actual brief demo](docs/examples/brief.png) | ![Actual explorer after changing revenue](docs/examples/explorer.png) |
| Read a process through structured stages. | Move the revenue slider; profit and the chart update. |

### Animated mathematics
![Actual MathJax formula, function plot and timeline](docs/examples/math-story.png)

MathJax formulas and sampled functions can be animated on a shared timeline. For the short product walkthrough, see the interactive demo above.

### One canvas, multiple visual languages

![Actual mixed canvas showing line chart, exact marks, graph and spatial diagram](docs/examples/mixed.png)

Charts, exact marks, movable concepts and a rotatable spatial diagram coexist on the same canvas. The web demo allows exploration without installing an MCP client.

## Connect your agent

**Remote MCP endpoint:** `https://visual.world2.co/mcp` (existing installations; retained).

**Product domain:** `https://help-me-understand.world2.co/`.

The [VCCF research framework](https://vccf.world2.co/) is maintained independently in the [world2-visual repository](https://github.com/tubban1/world2-visual). Help Me Understand is its first reference implementation candidate, not a certified implementation.

1. In an MCP-compatible client, add a custom remote MCP server named **Help Me Understand**.
2. Use the HTTPS endpoint above and Streamable HTTP transport. Public tool calls do not require an API key.
3. Refresh the tool inventory, select World2 Visual and ask for a visual work using natural language.
4. In hosts supporting MCP Apps, use the rendered canvas directly. Hosts without embedded UI support can consume the structured output; use the live studio for demos.

For ChatGPT, use the custom/developer MCP connection where your account supports it. The app directory listing is **not yet published**; marketplace review is separate from the running service. Host-specific menus and capabilities vary. If an existing connection only lists three tools, refresh or reconnect it to discover `get_visual_guide`.

## Example prompts

Copy these into a connected agent. They specify data and intended visual behavior without requiring knowledge of the underlying rendering engines.

**Visual brief**
> Use World2 Visual to compare illustrative renewable shares: wind 50%, solar 30%, hydro 20%. Clearly mark the values as examples, emphasize wind, and do not infer a cause.

**Animated story**
> Use World2 Visual to explain how the integral of x² from 0 to 1 equals 1/3. Show the formula and a function curve, reveal the key elements step by step, and include captions. Label the illustration.

**Interactive explorer**
> Use World2 Visual to build an illustrative profit calculator. Initial revenue 100, costs 70, both adjustable between 0 and 200. Show profit = revenue − costs and make the chart update with the sliders.

**Mixed canvas**
> Use World2 Visual to explain a simple evidence-review workflow using an explicitly illustrative trend, exact count marks, a directed concept graph and a rotatable spatial diagram. Do not invent real measurements.

## MCP tools

| Tool | Purpose |
| --- | --- |
| `create_brief` | Read and inspect a visual explanation. |
| `create_story` | Animate a guided explanation with a shared timeline, three motion directions and captions. |
| `create_explorer` | Explore changing assumptions with bounded variables and exact calculations. |
| `get_visual_guide` | Read topic-specific grammar, validated examples and focused element schemas. |
| `render_work` (optional, disabled by default) | Development/self-hosted export: editable JSON; PNG/SVG if a local renderer is enabled. |

The public MCP inventory contains four tools by default. All creation results retain the portable `world2-work-1` contract. To enable the optional export tool on a self-hosted service set `VISUAL_ENABLE_RENDER_WORK=1`. Local development with `VISUAL_ENABLE_LOCAL_RENDER=1` enables it by default unless `VISUAL_ENABLE_RENDER_WORK` is explicitly set to a value other than `1`. An enabled export tool without a renderer supports JSON only. Example: `VISUAL_ENABLE_RENDER_WORK=1 VISUAL_ENABLE_LOCAL_RENDER=1 npm run dev`. Existing clients should refresh discovery (cache TTL 300 seconds) or reconnect after the inventory changes.

The creation tools accept exactly one of `plan` (automatic layout) or `document` (precise canvas composition). For advanced work, ask for the appropriate guide topic. The guide includes complete example arguments for all eight topics, plus individual examples for ten element types.

### Direct HTTP smoke test

For a stateless tool inventory:
```sh
curl -sS https://visual.world2.co/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

Read a minimal plan example through the actual tool:
```sh
curl -sS https://visual.world2.co/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_visual_guide","arguments":{"topic":"plan"}}}'
```

## Creative visual expression

World2 Visual is developing an open-ended creative grammar rather than a gallery of fixed templates. Ask for a visual metaphor that fits your content and taste, not just another chart. The CVA grammar supports custom repeated glyphs, grid/radial/spiral/phyllotaxis/seeded scatter/path placement, color gradients, art-directed canvas paper/ink/font/texture and exact-count explorer bindings. In addition, decorative procedural wave, contour and orbital fields can use animated phases on the Story clock, and custom vectors accept bounded linear/radial gradient paint. Discover the field and paint schemas only when needed. New expressive primitives: seeded advected particles, pressure-dependent organic brushwork, configurable cartoon figures, speech bubbles and native experimental lettering. For genuinely distinct concepts, read the creative concepts guide and independently compose variants. These compose across brief, story and explorer. Start with `get_visual_guide(topic:"creative")`; read the focused sections only as needed. See [CVA research](docs/CREATIVE-VISUAL-ATLAS.md) and [implementation charter](docs/CVA-IMPLEMENTATION.md). Advanced procedural fields, hybrid stories and independent design evaluation are not yet delivered.

## Directed stories

Ask your agent for a story with one of three motion directions. This is part of the native `create_story` work, not a separate video generation service.

| Direction | Motion grammar |
| --- | --- |
| `editorial` | Restrained rise/fade, staggered entrances and eased movement. |
| `whiteboard` | Progressive stroke drawing of eligible native paths and functions; wipe reveals for other SVG elements. |
| `cinematic` | Layered reveals and temporary spotlight on explicitly declared focus. |

For example, add `"story":{"direction":"whiteboard","voice":"silent"}` to valid `create_story` arguments. The service compiles bounded cues from the declared steps and their show order. Choose an explicit semantic timeline for custom timing, fades, wipes, stroke tracing, eased movement, spotlight and hide. Use `get_visual_guide(topic:"story")` for the compact overview and runnable example. For advanced work, request `section:"motion"` for the action index, `section:"motion:follow"` (or another action) for one exact event schema, `section:"timing"` for recording boundaries, `section:"timeline"` for keyframes, or `section:"full"` only when needed. The same clock supports seeking, replay and video export. Automatic choreography animates up to six changes per step and 40 events overall. The custom motion grammar also supports following a visible polyline, rotating and scaling geometry, morphing vectors with matched command topology, crossfading explicitly supplied formulas, native-only 2D pan/zoom and 3D orbital camera choreography. Native transforms and replacements are step-local; use subsequent step geometry/show lists to establish the next scene. Camera and orbit framing persist until changed. Embedded engine panels support fade, move and dimming, not SVG stroke tracing or wipe; Three.js additionally supports scripted orbital camera. Voice requires an explicitly local device voice; recording export remains a separate deliberate action.

## What you can do

- Select elements and inspect the underlying values, source references and details.
- Use semantic phrase cues, manual keyframes, MathJax SVG formulas, six bounded function families and interactive coefficient bindings.
- Use the measured rendering review to identify layout issues; safe repair only changes explicitly permitted geometry without modifying facts.
- Export SVG, PNG, editable JSON, captions or MP4. Mixed SVG contains raster snapshots of embedded canvases. Browser codec support varies; local recordings are optional, never uploaded and not included in saved work.
- Explicitly save encrypted works and version history; keep the recovery file private. No automatic artwork storage.

## Develop and verify

Node 22:
```sh
npm ci
npm test
npm run build
npm run dev
```

See the local studio at http://127.0.0.1:4182. Run `node test/protocol.mjs`, `node test/protocol-modern.mjs`, `node test/issue5-browser.mjs` and `node test/host-bridge-browser.mjs` for protocol and UI verification. `VISUAL_TEST_URL` selects a deployed endpoint. Use `VIS_MAX=1 VIS_MP4=1 node test/next-visual-browser.mjs` for the 180-second fixed-frame export test.

## Boundaries and project information

- Server version: **0.21.0**. The 2025-11-25 and 2026-07-28 MCP paths are tested. Actual host compatibility is separate from SDK-level testing.
- The service validates structured input and preserves supplied facts; it is not a fact-checking oracle or a guarantee of professional aesthetic quality.
- The 180-second static-heavy story export is verified; fully dynamic 3D video performance and codec/device compatibility vary.
- [Architecture and release history](docs/ARCHITECTURE-HISTORY.md) · [Acceptance register](docs/VIS-ROADMAP.md) · [Research protocol](research/lab/PROTOCOL.md)
- [Privacy](https://visual.world2.co/privacy.html) · [Terms](https://visual.world2.co/terms.html) · [Support](https://visual.world2.co/support.html) · [Issues](https://github.com/tubban1/world2-visual/issues)

The repository is public for inspection and feedback. No open-source license has been granted for the project code; third-party dependencies retain their own licenses. The package is marked private to prevent unintended npm publication. Contact the maintainer for reuse or contribution licensing questions.

### Data-driven art and creative director
Use `get_visual_guide` with topic `creative` and section `data`, `mapping`, `scene`, `lettering`, `director` or `concepts`. Shared datasets preserve supplied values, intervals, explicit links and source references. Five mappings include exact-count particles. A bounded automatic director for structured-data briefs generates eligible alternatives and ranks mapping suitability, preference and geometry (not aesthetic taste). See [the integrated 0.17–0.21 roadmap](docs/CVA-17-21.md).

### Creative quality candidate
The v0.25.0 candidate adds [Artboard and autonomous quality-loop evidence](docs/CVA-CREATIVE-QUALITY-ROUND4.md); the v0.24.0 candidate adds [independent authoring tests and actual visual feedback](docs/CVA-CREATIVE-QUALITY-ROUND3.md) and extends the [first-round creative quality assessment](docs/CVA-CREATIVE-QUALITY.md). See [second-round assessment, actual images, animation and limitations](docs/CVA-CREATIVE-QUALITY-ROUND2.md). Production remains v0.21.0; the creative quality gate has not passed.

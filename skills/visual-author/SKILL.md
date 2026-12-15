---
name: visual-author
description: Compile reliable original Help Me Understand compositions using focused schemas, exact evidence and actionable preflight corrections. Use after deciding a visual concept or when correcting creation failures.
---

# Author and validate

- Use one grammar. Prefer artboard for free composition (absolute canvas coordinates, marks, box); choose document for canonical elements or precise advanced bindings. Never mix mark syntax and element syntax.
- Ask authoring-kit for the chosen mode, grammar and up to six required operators. Use accepted INPUT schemas. Omit defaulted properties. Include required art, canvas and root fields. Read more operators individually when needed; do not load the entire grammar indiscriminately.
- Create arguments must be exactly {artboard: ROOT} or {document: ROOT}, with story/explorer as sibling fields when required. For preflight and preview, put mode beside the create fields: draft:{mode,artboard:ROOT} or draft:{mode,document:ROOT}. Remove mode and optional frame for create; Do not nest arguments.
- Text color in artboard is color, not fill. Paths use fill and stroke according to their exact schema. Use six-digit hex, contrast-safe ink and semantic palette tones (each 4.5:1 against paper); omit optional palette entries rather than use low-contrast decoration there. Leave space for stroke width and curve control points. Preserve explicit exact values and units. Never convert null to zero. Use detail for supporting explanations. Decorative fields have a conceptual purpose, not data or source references.
- Story: preserve stable object IDs, define real steps inside the artwork, consult timeline schema for actual time. Explorer: read variables, expressions and binding schemas; use an actual changing visual, verify minimum, initial and maximum. Do not invent measured motion.
- Preflight the complete create envelope (not a bare document) using creative/preflight, draft:{mode,artboard:ROOT} (or document:ROOT). Repair exact paths and invariants; do not simplify away user requirements just to pass. Stop after two targeted corrections if blocked. After valid preflight, call creative/preview if available, inspect returned pixels, and revise concrete defects before final create. If the selected plugin fails, report the failure; do not substitute an image generator or other implementation and call it Help Me Understand.
- Do not add code, URLs or unknown fields to the grammar. Do not claim rendered success until the actual work is returned.

- For straight silhouettes, use path points with closed:true; for local curves or polygons, add box:[x,y,w,h] and use numeric 0–100 coordinates, or explicitly set coordinateSpace: local-pixels for offsets in the box units. Do not multiply local pixel offsets by box size. Tiny ellipse boxes may be at least 2 units wide/high. Use gradient:{colors:[hex,hex],angle:90} for simple material shading; use full paint for precise stops. These compile to existing vectors, not subject templates.

- Material surfaces can use base color with derived highlights/shadows, explicit light, and local polygon points. SceneGroup parts support local boxes and polygons. Use real spatial arrangement, not generic decorations.

- Prefer artboard as the authoring IR: kind/id/box, including ellipse. Use frames for named nested coordinate spaces; marks remain individually addressable. Read syntax examples and check one uncertain mark through creative/check-mark, then preflight the full artwork.

For each creation mode, consult the returned `modeSyntax` fragment and exact schema. Story requires at least two artboard.steps with existing mark IDs; Explorer uses sibling explorer with declared variable/formula IDs in binding.value, never inline expressions. Brief has neither. Compact count:null is missing; count:0 is a measured zero.

- Prefer the sceneProgram returned by creative/authoring-kit: put sequence (Story) or scenario (Explorer) inside artboard. Sequence may reference frames and shift whole groups from original positions; scenario uses mark and named row IDs, not numeric row indices. Never combine compact and canonical state descriptions.

- Sequence pose sets absolute rotation and uniform scale for an individual visible native mark; use identical IDs across states. This is not a path deformation or hinge solver. Use actual rig or morph operators if the task requires those behaviors.

- An exact count mark renders the whole group of glyphs, with one mark per group, nonempty label/unit and at least 100×100 box. Bind each group to its declared input or derived value, not individual symbols. For conserved totals derive the complement with subtract.

- SceneGroup permits layered shapes with local percentage boxes, kind:path with path tuples or points/curve, gradient or paint or fill, and clipTo an earlier closed unclipped part. Use a single shared silhouette for internal curved layers and light. These are generic drawing operators; use only when the visual intent warrants them.

- For smooth custom contours in sceneGroup kind:path parts prefer curve:{points:[[x,y],...],closed:true,tension:.65}. Use ordered normalized vertices; do not repeat the first. It compiles to bounded cubic curves through those vertices. For exact Bézier paths use path tuples with C:[control1,control2,end] and Q:[control,end]; never place the endpoint first.

Use creative/content for content-led work. The content contract belongs inside the root, not beside it. Use the compact content example from creative/content: claims only id/evidence, root sources[].excerpt contains original text, sourceFacts explicitly links claim IDs to source (quote optional for entire excerpt). The compiler attaches evidence refs; no duplicate source fields or repeated claim text. Exact visible takeaway, count/data/edge claims, Story beats and Explorer cases are checked. No automatic layout is selected.

## Quick explanation
When asked to explain or visualize a preceding answer, use explain directly with relevant verbatim supplied excerpts, semantic fact IDs, explicit status and the desired mode (or auto). Do not retrieve all advanced operator schemas. Illustrations use the same sceneGroup.parts grammar: kind rect/ellipse/path/actor, box:[x,y,w,h] in 0–100, fill/gradient/paint, points/path/curve. No native vector or x/y/w/h aliases. For illustrated Story choose beats containing fact IDs rather than fabricated relation arrows. Use typed metrics, relations or scenario as appropriate; formula labels and plots share one model. Do not claim independently verified facts or human comprehension. For complex art or choreography use the advanced create tools.

For quick explanations, use illustration callouts with {part,quote,box}: part ID, short exact source phrase, explicit local label box. Draw the mechanism; do not decorate empty boxes. Review via creative/preview with draft:{mode,explain:originalArguments,frame:{step:0}} for Story, or omit frame for Brief. Inspect actual pixels, revise the same source-grounded model, and repeat if necessary. Do not claim model review merely because a frame was returned.

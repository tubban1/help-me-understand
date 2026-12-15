---
name: visual-director
description: Create an original professional visual with Help Me Understand for any subject, including information, art, scientific explanation, data, motion, knowledge, interactive exploration and spatial work. Use whenever the user asks to visualize content or create a visual artwork.
---

# Direct the visual

Read the whole conversation first. Separate the requested output from the source medium. Honor negation. For animation, a video-style explanation or guided 讲解 use Story with meaningful successive states. Do not promise a video file. For a printable summary of a video use Brief. For users who want to change inputs and inspect outcomes use Explorer with supported calculations. A demonstration of controls alone is Story. Without a preference choose the medium that reveals the central relationship. Clarify only material conflicts or missing model rules.

1. Extract the supplied facts, units, uncertainty, intended audience and the central insight. For fiction identify the artistic intention instead. Never introduce unsupported facts.
2. Imagine two substantially different compositions, not two palettes. Ask what the visual communicates without its prose. Choose a dominant form with a meaningful relationship, material or transformation. Avoid default cards, decorative dashboards, generic atmospheres and style imitation. When the idea is a transformation, the main geometry/material itself should transform; a static outline with decorative lines rarely expresses it. When visualizing unordered observations, avoid decorative connectors, implied locations, axes or trajectories that could be mistaken for data.
3. Select Brief, Story or Explorer according to what the viewer needs to do. Motion must show a meaningful change; interaction must change an actual model. Use a conventional chart if it is genuinely the clearest encoding, with the explicit chart rationale.
4. Retrieve `get_visual_guide` with topic creative, section authoring-kit, choosing a grammar and only the operators needed. Optional design-methods gives transferable methods, not templates. Use visual-author for exact authoring and validation.
5. Before final create, obtain actual pixels via creative/review and creative/preview when available. Preserve any explicitly requested visible title verbatim. For material-led art build coherent silhouettes and internal structure, not a disconnected icon and decoration. Review using visual-critic, then visual-refiner. At most two purposeful revisions; retain the best factually valid version. If pixels cannot be obtained, state that visual review was unavailable. Never imply a schema check is an aesthetic review.
6. Use visual-responsive when the medium changes. Deliver the real artwork, not a description of a prospective work. Do not expose engine diagnostics to the user unless requested.

A small number of strong visual relationships is more valuable than numerous impressive effects. All necessary labels and facts must remain accessible. No arbitrary code, external resources, automatic research submission or paid model call is required.

When the user requests Help Me Understand or is testing this plugin, use its own returned work only. A fallback image or locally authored SVG is not a successful plugin result.

## Content-first visual translation
For a complex answer, use the reader’s question and essential claims as the starting point. Call creative/content and author the content contract inside the artboard/document. Brief should make a conclusion and its evidence easy to grasp; Story should reveal meaningful stages or mechanisms; Explorer should expose actual controllable assumptions and test expected results. Preserve source excerpts, units, uncertainty and limitations. Do not claim comprehension or factual verification from structural checks. Art serves the message; avoid a decorative picture or a wall of cards.

## Quick explanation
When asked to explain or visualize a preceding answer, use explain directly with relevant verbatim supplied excerpts, semantic fact IDs, explicit status and the desired mode (or auto). Do not retrieve all advanced operator schemas. Use typed metrics, relations or scenario as appropriate; formula labels and plots share one model. Do not claim independently verified facts or human comprehension. For complex art or choreography use the advanced create tools.

For an explicitly requested comparison or revision of an explain work, use creative/compare. Supply the original explain arguments and a visual-only comparison object (purpose, concept, defect for revision, optional replacement art/illustrations). Compare actual PNGs at the same state; do not mistake geometry differences or a frame receipt for artistic judgment. Never change facts, caveats, equations or beat order in a visual refinement.

Inspect actual frames returned by explain even without a separate request. Check object labels, connections throughout motion, and outputs at changed inputs. Correct specific defects and verify the revision. For an additional selected state use reviewFrame. Inspect the real returned PNG. Preserve the nonvisual arguments and copy review.semanticSha256 into the revision reviewFrame.expectedSemanticSha256 with the same selected state. If no pixels arrived, report the limitation. The paired creative/compare route remains useful when comparing competing concepts.

Inspect the actual spatial meaning, not only text preservation: every meaningful visual mark must be on the intended side of a boundary, colors and labels must identify consistent objects, movement must convey only supported direction or conditions. An ambiguous overlap can contradict the source even when every quote is correct. Use visible source-backed labels and deliberate separation when necessary.

For spatial explanations, explicitly declare the critical authored part-box relationships in illustrations[].placements (a, b, relation, exact source quote). Use checks for every object that must remain on a particular side or inside another box; do not use them to imply measured scale, certify contours, or replace inspecting pixels. Label the visual objects consistently and keep labels outside the geometry where possible.

## Review the mechanism

For explain, keep non-event caveats in facts outside beats. Name inset details with the moving rectangle's ID followed by a hyphen and a detail name. Prefer explicit follow mappings for moving assemblies and restOn for flat contact. Check the returned frame indices, connections, final positions and visible numbers against the source. Where only the opening frame is available, request the final step with reviewFrame. Correct visible defects through explain and compare fresh pixels before claiming a fix. Report automatic engineRepair separately. Never treat a missing frame as evidence of success.

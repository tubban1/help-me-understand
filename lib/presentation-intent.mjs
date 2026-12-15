// The host reads the conversation. Never classify a topic, quotation or source
// by searching it for "video", "interactive", etc.
export const intentGuide = [
 "Read the whole request before drawing. Identify audience, central relationship, caveats and what the reader must see or do.",
 "Honor explicit output and negation. Animation, video-style presentation, narrated walkthrough or 讲解 → story (playable steps, never promise a video file).",
 "A printable summary OF a video stays brief. A video showing controls stays story. Actually changing inputs to test outcomes → explorer; require a grounded model, ask for missing rules.",
 "If unspecified choose brief for simultaneous comparison, story when order or change carries meaning, explorer for user-driven experiments. If conflicting deliverables matter, clarify the primary one.",
 "Choose one mode; no duplicate goal needed. Preserve facts across modes."
].join(" ");

const goals = {brief:"overview",story:"process",explorer:"explore"};
export function inferredGoal({mode,goal,scenario,beats}){
 if(goal!==undefined)return goal; // preserve legacy requests, including explicit mode overrides
 if(mode && mode!=="auto")return goals[mode];
 if(scenario && beats)throw Error("Choose a single deliverable: a controllable scenario or ordered story beats.");
 if(scenario)return "explore";
 if(beats)return "process";
 return "overview"; // relations alone may be a static map
}

export function explanationGuide(example){
 return [
  "FIRST CHOICE for supplied content. Read the request, not just the source topic. Animation, video-style walkthrough or guided 讲解 → story; printing a video summary → brief; changing inputs yourself → explorer.",
  "Always pass language explicitly. The user's explicit output language wins, otherwise use the language of the current conversational request, never the source language. Write titles, labels, captions, summaries, and narration in that language. Keep source excerpts and facts.quote verbatim. Use facts.display to present a faithful translation with the same quantities, units and limits. For translated Story use beats with facts.display. For complex translated relationships author a localized advanced document with original sources. Leave voice omitted for default device narration unless the user asks for silence.",
  "Send question, mode, sources, facts. Put a short exact lead fact FIRST. Omit takeaway. Never put a summary paragraph into an ID. Omit goal when choosing mode. Use source ID s for one excerpt. Use host references when provided, otherwise copy every supplied excerpt whole and verbatim when it fits, never translate it. Quote evidence verbatim, including units and caveats. Do not put calculated results into supplied metrics.",
  "BRIEF: compare or summarize in one view. Optional metrics with exact numeric quotes; null only for explicitly missing data. Partition only for a stated exhaustive non-overlapping whole. No beats or scenario.",
  "Use a solid rect for flat contact. For a moving rect, name inset details parentId-detail (automatically follow if fully contained and left behind). Explicit follow, including {}, overrides auto-binding. Attach every moving detail with follow. Use restOn for contact throughout. If checks flag a detached detail or gap, correct and re-render before answering unless deliberate. For motion, design like a technical illustrator. Draw the fixed setting behind the action, build each important object from a silhouette and meaningful details (joint, rim, seam, indicator). Use strong contrast, intentional negative space and one accent. Avoid anonymous rectangles. With one illustration use top-level restOn:{objectId:supportId} to align the object bottom to a fixed rect top across all stops (keep x within support). Use follow:{detailId:objectId} to move details with it, using their initial offsets. Only the parent gets travel. Put foreground parts last. No text parts. Inspect returned frames and submit a corrected explain if any part floats, disappears or is unrecognizable.",
  "Before drawing a mechanism choose the actual event sentences for beats. Never substitute assumptions, parameter ranges or formulas for the event. Use a distinctive silhouette, material contrast and functional details. Read checks and returned frame indices. Correct a visible defect in explain before delivery, preserving sources and working geometry. Do not report engineRepair as your own visual revision.",
  "STORY: for mechanisms use beats (ordered distinct fact IDs) and show actual changes. For continuous motion use ONE illustration for the first beat and top-level travel:{partId:[[x,y],[x,y]]} for 3 beats: absolute top-left destinations in 0–100, one per later beat. For a visible arrival count set countArrivals to the moving part ID. Counts entries at its final destination from zero. End travel at the arrival beat. Put non-event caveats in facts outside beats. Keep moving parts free of callouts, clips and static placements. Use separate illustrations only for cuts. Omit scenario, metrics, partition and relations. Keep limits in facts. Reuse stable part IDs and consistent object silhouettes. Keep contact surfaces aligned through motion. Draw recognizable silhouettes, not bare blocks. Check the start AND end frames. Changing text alone does not demonstrate motion. Playable steps, not a video download.",
  "EXPLORER: scenario only here. No beats, relations or partition. Use exact original equation names in label and source units in unit. For Z = X × Y the input labels must be X and Y, result label Z. Never use a whole equation as label. Translate only in display (label:Rate, display:速度). Omit source on inputs/formulas only for one source. Formula {id,label,op,a,b,unit}; use earlier IDs. checks:[{inputs:{inputId:number},expected:{resultId:number}}] start at initial values, then vary each input. Never invent a model.",
  "Optional direct relations instead of beats for a sourced chain: from/to exact phrases, not IDs, inside one quoted sentence. Do not assert causality from sequence.",
  "Draw original illustrations when useful. subject is an exact phrase from its fact. Parts use id, kind, box:[x,y,w,h] in 0–100, fill or gradient. "+JSON.stringify(example),
  "Use kind:path for lines with local points, fill:none, stroke hex, strokeWidth 0–6. Label objects via callouts with exact source phrases. Use placements for essential spatial relations with 1% box clearance. Keep meaning when revising.",
  "Read the experiment bounds and diagnostics. When the requested language differs, use display for localized variable names. Inspect returned pixels for errors in labels, connections, motion and values. Fix visible issues and compare again. For a selected frame use reviewFrame:{} for Brief, {step:0} for Story or {values:{ALL_INPUT_IDS:VALUES}} for Explorer. To lock nonvisual content add expectedSemanticSha256 inside reviewFrame beside values, never in values. No pixels means no visual review. Do not present a studio homepage as a work link."
 ].join(" ");
}

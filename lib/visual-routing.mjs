import {templateWarnings} from "./visual-structure.mjs";
import {chartDecisionSchema} from "./routing-schema.mjs";
import {prepare} from "./presentation.mjs";
import {applyNarrowLayout} from "./narrow-layout.mjs";
import {validateDirectionPlan} from "./creative-direction.mjs";


const conventional=d=>d.elements.filter(e=>e.kind==="chart"||e.kind==="engine"&&e.scene.type==="series").map(e=>e.id);
export function preparePublic(mode,raw){
 if(Object.hasOwn(raw,"plan"))throw Error("plan is retired. Use director for a data-led Brief; artboard/document for original compositions, Story or Explorer.");
 if(raw.director&&raw.director.type!=="concepts"&&!raw.director.preferMapping)throw Error("Automatic subject-to-template routing is retired. Author an original artboard/document, or deliberately select a supported mapping via director.preferMapping. Discover creative/authoring-kit and validate via creative/preflight.");
 const allowed=new Set(["review","document","artboard","director","chartDecision","portrait","narrowLayout","directionPlan","repair","edits",...(mode==="story"?["story"]:mode==="explorer"?["explorer"]:[])]);
 for(const k of Object.keys(raw))if(!allowed.has(k))throw Error("Unknown creation field: "+k);
 const {chartDecision,portrait,narrowLayout,directionPlan,review,...args}=raw;if(review!==undefined&&review!=="host")throw Error("Review must be host");const decision=chartDecision===undefined?undefined:chartDecisionSchema.parse(chartDecision);
 if(args.artboard?.revisions?.length&&mode!=="brief")throw Error("Decorative revisions are currently restricted to static briefs");
 const p=prepare(mode,args);
 if(portrait&&narrowLayout)throw Error("Choose one authored narrow layout");
 if(narrowLayout){if(p.portrait)throw Error("Explicit narrow layout cannot replace an existing director portrait");p.portrait=applyNarrowLayout(p.document,narrowLayout,{mode,story:p.story});}
 if(portrait){if(mode==="story"||!args.document||args.edits?.length||args.repair)throw Error("An explicit portrait requires an unedited canonical Brief or Explorer document.");
 const q=prepare(mode,{...args,document:portrait}).document;
 const facts=d=>JSON.stringify([d.title,d.summary,d.language,d.content,d.explanation,d.datasets,d.channels,d.sources,d.elements.map(e=>{const {x,y,w,h,size,align,weight,tone,...rest}=e;return rest}).sort((a,b)=>a.id.localeCompare(b.id))]);
 if(facts(p.document)!==facts(q))throw Error("Portrait must preserve every semantic element, data value and source; only layout/typography may differ.");
 p.portrait=q;}
 if(directionPlan)p.directionPlan=validateDirectionPlan(directionPlan,p.document,p.portrait);
 const docs=[p.document,...(p.portrait?[p.portrait]:[]),...(p.candidateSet??[]).flatMap(c=>[c.document,...(c.portrait?[c.portrait]:[])])],ids=[...new Set(docs.flatMap(conventional))];
 if(ids.length&&!decision)throw Error("Conventional chart requires an explicit chartDecision (user-requested, precise-axis-reading or domain-standard). For a normal visual request choose director or a subject-specific artboard. Read creative/route.");
 if(decision&&!ids.length)throw Error("chartDecision requires a conventional chart.");
 const warnings=templateWarnings(p.document);p.quality.warnings.push(...warnings);
 p.routingReport={templateBias:warnings.map(w=>w.code),route:args.director?(args.director.type==="concepts"?"concept-director":"data-director"):args.artboard?"artboard":"document",...(decision?{chartDecision:decision}:{}),conventionalElements:ids,limits:"Routing checks the submitted structure, not the original user intent or subjective beauty. Candidate ranking is not pixel review."};
 return p;
}

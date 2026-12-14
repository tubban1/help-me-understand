// A bounded, stateless comparison of actual source-grounded visual concepts.
// Author proposes geometry; engine locks meaning and returns pixels, not scores.
import {z} from "zod";
import {createHash} from "node:crypto";
import {explainWireSchema,compileExplanation,sameExplanation} from "./explain.mjs";
import {lowerExplanationArt} from "./explanation-art.mjs";
import {prepare,evaluate} from "./presentation.mjs";
import {splitDraft} from "./authoring-workflow.mjs";
import {previewPrepared} from "./review-workflow.mjs";
import {normalizeRender,portableFromPresentation} from "./delivery.mjs";
import {structureSignature} from "./visual-structure.mjs";
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const comparisonSchema=z.object({
 purpose:z.enum(["concepts","revision"]),concept:z.string().trim().min(12).max(240),
 defect:z.string().trim().min(10).max(400).optional(),
 art:explainWireSchema.shape.art,
 illustrations:explainWireSchema.shape.illustrations.optional()
}).strict();
const semantic=({art,illustrations,...rest})=>rest;
export const semanticDigest=p=>hash(semantic(p.document.explanation));
function compile(raw,mode){
 const checked=explainWireSchema.parse(raw),{mode:actual,...a}=compileExplanation(lowerExplanationArt(checked),{evaluate});
 if(actual!==mode)throw Error("Director mode does not match compiled explanation");
 return prepare(mode,a);
}
export const directorGuide={
 purpose:"Compare two genuinely authored visual structures or one targeted revision of a source-grounded explanation.",
 input:{mode:"brief",explain:"Original explain arguments",comparison:{purpose:"concepts",concept:"What different geometry communicates",illustrations:"Replacement authored scenes",art:"Optional replacement art"},frame:"Story step index or Explorer values; omit for Brief"},
 process:["Author one complete baseline from supplied evidence. Imagine a meaningfully different visual concept; do not merely recolor.","Pass the baseline and the visual-only alternative to creative/compare. Facts, data, equations, caveats, beat order and voice cannot be patched.","Inspect both PNGs, verify color/object identity, boundary crossings, containment and direction against the source, identify a specific visible defect, and choose the better explanation; for revision provide defect and a concrete change.","Use explain with the chosen full original arguments and its replacement art/illustrations. Compare additional meaningful states for dynamic works. Stop after at most two revisions."],
 limits:"Two frames per call, same selected state. No ranking by geometry counts, no claimed visual review when pixels are unavailable. Host must inspect the actual images. Geometry difference is not proof of artistic originality."
};
export async function compareExplanations(draft,renderer){
 const {mode,args,frame}=splitDraft(draft);
 if(!args.explain||!args.comparison||Object.keys(args).some(k=>!["explain","comparison"].includes(k)))throw Error("Director requires explain and comparison only");
 if(JSON.stringify(args).length>150000)throw Error("Director draft exceeds size budget");
 const patch=comparisonSchema.parse(args.comparison);
 if(patch.purpose==="revision"&&!patch.defect)throw Error("Revision requires a concrete observed defect");
 if(patch.art===undefined&&patch.illustrations===undefined)throw Error("Provide replacement art or illustrations");
 const raw=explainWireSchema.parse(args.explain);
 const alt={...raw,...(patch.art!==undefined?{art:patch.art}:{}),...(patch.illustrations!==undefined?{illustrations:patch.illustrations}:{})};
 const first=compile(raw,mode),second=compile(alt,mode);
 const basis=semantic(first.document.explanation),other=semantic(second.document.explanation);
 if(!sameExplanation(basis,other))throw Error("Director semantic model changed");
 const visible=({explanation,...d})=>d;
 if(sameExplanation(visible(first.document),visible(second.document)))throw Error("No visual change");
 const different=structureSignature(first.document)!==structureSignature(second.document);
 if(patch.purpose==="concepts"&&!different)throw Error("Concepts must differ structurally, not just palette or caption");
 // Both validated before any rendering; fixed state is explicit in dynamic comparison.
 if(mode==="story"&&(frame?.step===undefined||frame?.time!==undefined))throw Error("Choose the same Story step index, not time, for both candidates");
 if(mode==="explorer"&&!frame?.values)throw Error("Choose the same Explorer input values for both candidates");
 for(const p of [first,second])normalizeRender({format:"png",work:portableFromPresentation(p),...(frame??{})});
 const reports=[],images=[];
 for(const [id,p] of [["baseline",first],["alternative",second]]){
  const {receipt,image}=await previewPrepared(p,frame,renderer);
  reports.push({id,receipt,geometryWarnings:p.quality.warnings,art:p.visualReport?.art??null});
  if(image)images.push({id,image});
 }
 return {report:{purpose:patch.purpose,concept:patch.concept,defect:patch.defect??null,mode,semanticSha256:hash(basis),sameSemanticModel:true,structuralDifference:different,frame:frame??{},candidates:reports,status:images.length===2?"frames-rendered":"pixels-unavailable",identicalFrame:images.length===2?reports[0].receipt.sha256===reports[1].receipt.sha256:null,selection:null,limits:"Only the supplied content model is locked. Visual accuracy, comprehension and artistic quality require actual review; no winner selected."},images};
}

import {compileExplanation} from "./explain.mjs";
import {lowerExplanationArt} from "./explanation-art.mjs";
import {prepare,evaluate} from "./presentation.mjs";
// A receipt is evidence of pixel transfer, never evidence of model review.
import {createHash} from "node:crypto";
import {splitDraft} from "./authoring-workflow.mjs";
import {preparePublic} from "./visual-routing.mjs";
import {portableFromPresentation,normalizeRender,assertObservedState} from "./delivery.mjs";
export const reviewGuide=renderer=>({
 quickExplain:{first:"explain with reviewFrame:{} (Brief), {step:0} (Story), or {values:{x:2,y:3}} (Explorer, actual variable IDs).",revision:"Repeat original semantic arguments; change visual arguments only; reviewFrame:{values:{x:2,y:3},expectedSemanticSha256:HASH} (hash is a sibling of values). Use same frame, inspect both images."},
 workflow:["Identify the intended facts, meaning and audience; propose genuinely different structures.","Author a draft, use preflight and correct semantic/geometry failures.","Obtain real pixels: use creative/preview when available, or request review:'host' only for a user-authorized review on an image-capable MCP Apps host.","Inspect the actual frame and check exact facts, clarity, hierarchy, focal form, material, negative space and originality. For dynamic works inspect multiple states and test behavior.","Revise the concept or geometry for concrete defects, not just palette; obtain fresh pixels and compare. Stop after two bounded revisions or when no improvement; report incomplete review honestly."],
 comparison:{available:!!renderer,section:"compare",input:"draft:{mode:\"brief\",comparison:{before:CREATE_ARGUMENTS,after:CREATE_ARGUMENTS}}",scope:"Matched static layout revision with preserved recorded content"},
 preview:{available:!!renderer,section:"preview",input:"draft:{mode,artboard or document or explain:EXPLAIN_ARGUMENTS,frame?:{time? OR step?,values?}}",scope:"bounded-size single frame for visual review; full export remains unchanged; no behavior, aesthetic or semantic certification",storage:"none"},
 host:{request:"review:'host' on a create call, only when the user authorized visual review",scope:"current frame delivered only to a host that advertises image context",limits:"Context accepted does not mean the model saw or reviewed it. No automatic follow-up message. If unsupported, export PNG and provide it to the model."},
});
export async function previewDraft(draft,renderer){
 const {mode,args,frame}=splitDraft(draft);
 if(JSON.stringify(args).length>150000)throw Error("Draft exceeds review size budget");
 let p;
 if(args.explain){
  if(Object.keys(args).some(k=>k!=="explain"))throw Error("Preview accepts explain alone, not mixed create fields");
  const {mode:compiledMode,...model}=compileExplanation(lowerExplanationArt(args.explain),{evaluate});
  if(mode!==compiledMode)throw Error("Preview mode does not match compiled explanation");
  p=prepare(mode,model);
 }else p=preparePublic(mode,args);
 return previewPrepared(p,frame,renderer);
}
export async function previewPrepared(p,frame,renderer){
 const mode=p.mode;
 const req=normalizeRender({format:"png",work:portableFromPresentation(p),...(frame??{})});
 if(!renderer)return {receipt:{available:false,status:"unavailable",reason:"No trusted server frame renderer is configured. Use an image-capable host or PNG export.",scope:"none"},image:null};
 const r=await renderer(req,{preview:true});
 if(r?.format!=="png"||r.mimeType!=="image/png"||typeof r.data!=="string"||r.data.length>2400000)throw Error("Invalid or oversized preview response");
 const bytes=Buffer.from(r.data,"base64"),sha256=createHash("sha256").update(bytes).digest("hex");
 if(bytes.length<33||bytes.length>1800000||bytes.subarray(0,8).toString("hex")!=="89504e470d0a1a0a"||bytes.toString("ascii",12,16)!=="IHDR"||sha256!==r.sha256||r.bytes!==bytes.length)throw Error("Preview integrity check failed");
 const state=assertObservedState(req,r.observedState);
 const visible=new Set(state.visibleElementIds),elements=new Set(req.work.document.elements.map(e=>e.id));for(const id of visible)if(!elements.has(id))throw Error("Rendered element does not belong to reviewed work: "+id);
 const checks=(p.directionPlan?.checks??[]).map(c=>({question:c.question,elementIds:c.elementIds,visible:c.elementIds.filter(id=>visible.has(id)),missing:c.elementIds.filter(id=>!visible.has(id)),status:"requires-review"}));
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);if(!width||!height||width>3200||height>3200)throw Error("Preview dimensions exceed budget");
 return {receipt:{...(r.pixelAudit?{pixelAudit:r.pixelAudit}:{}),...(r.visualIssues?.length?{visualIssues:r.visualIssues}:{}),...(Number.isSafeInteger(r.arrivalReadout)?{arrivalReadout:r.arrivalReadout}:{}),available:true,status:"frame-rendered",scope:"single-frame",mode,sha256,workSha256:createHash("sha256").update(JSON.stringify(req.work)).digest("hex"),width,height,bytes:bytes.length,frame:frame??{},observedState:state,critiqueTargets:checks,warnings:p.quality.warnings,limits:"Pixels captured; not a visual review or proof of facts/behavior."},image:{type:"image",mimeType:"image/png",data:r.data}};
}

// A bounded, stateless layout refinement loop. The host authors both versions.
// Fingerprinting guards recorded content, not the truth or visual interpretation of geometry.
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const digest=v=>createHash("sha256").update(JSON.stringify(canonical(v))).digest("hex");
function layoutContent(work){
 const d=work.document;
 const {canvas,elements,...content}=d;
 if(work.mode!=="brief"||work.portrait||d.steps?.length)throw Error("Comparison currently supports one static desktop composition; no portrait or motion");
 return {...content,elements:elements.map(e=>{const {x,y,w,h,size,align,weight,...semantic}=e;return semantic}).sort((a,b)=>a.id.localeCompare(b.id))};
}
export async function compareDrafts(raw,renderer){
 if(!raw||raw.mode!=="brief"||Object.keys(raw).some(k=>!["mode","comparison"].includes(k)))throw Error("Comparison requires draft:{mode:'brief',comparison:{before,after}}");
 const c=raw.comparison;
 if(!c||typeof c!=="object"||Array.isArray(c)||Object.keys(c).sort().join(",")!=="after,before")throw Error("Comparison requires exactly before and after create arguments");
 if(JSON.stringify(c).length>280000)throw Error("Comparison exceeds draft size budget");
 const drafts=[c.before,c.after].map(args=>{
  if(!args||typeof args!=="object"||Array.isArray(args)||Object.hasOwn(args,"mode")||Object.hasOwn(args,"frame")||Object.hasOwn(args,"comparison")||Object.hasOwn(args,"arguments")||args.review||args.director||args.edits||args.repair)throw Error("Compare two complete unreviewed, explicitly authored static documents or artboards");
  const p=preparePublic("brief",args),work=portableFromPresentation(p);
  return {draft:{mode:"brief",...args},hash:digest(layoutContent(work)),workHash:digest(work)};
 });
 if(drafts[0].hash!==drafts[1].hash)throw Error("Revision changed recorded content, visual channels, marks or sources; revise only layout/typography");
 if(drafts[0].workHash===drafts[1].workHash)throw Error("Revision must change the authored work");
 if(!renderer)return {receipt:{status:"unavailable",available:false,scope:"none",reason:"No trusted frame renderer is configured"},images:[]};
 const before=await previewDraft(drafts[0].draft,renderer),after=await previewDraft(drafts[1].draft,renderer);
 if(before.receipt.status!=="frame-rendered"||after.receipt.status!=="frame-rendered")throw Error("Both frames must be rendered");
 if(JSON.stringify(before.receipt.observedState.labels)!==JSON.stringify(after.receipt.observedState.labels))throw Error("Displayed labels changed during layout refinement");
 return {receipt:{status:"frames-rendered",available:true,mode:"brief",scope:"matched static layout revision",contentSha256:drafts[0].hash,before:before.receipt,after:after.receipt,pixelsChanged:before.receipt.sha256!==after.receipt.sha256,reviewStatus:"requires-review",limits:"Both real frames captured with recorded content preserved. No aesthetic score, automatic model call, or proof of visual semantic equivalence."},images:[before.image,after.image]};
}

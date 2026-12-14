import {compileExplanation} from "./explain.mjs";
import {lowerExplanationArt} from "./explanation-art.mjs";
import {prepare,evaluate} from "./presentation.mjs";
// A receipt is evidence of pixel transfer, never evidence of model review.
import {createHash} from "node:crypto";
import {splitDraft} from "./authoring-workflow.mjs";
import {preparePublic} from "./visual-routing.mjs";
import {portableFromPresentation,normalizeRender} from "./delivery.mjs";
export const reviewGuide=renderer=>({
 quickExplain:{first:"explain with reviewFrame:{} (Brief), {step:0} (Story), or {values:{x:2,y:3}} (Explorer, actual variable IDs).",revision:"Repeat original semantic arguments; change visual arguments only; reviewFrame:{values:{x:2,y:3},expectedSemanticSha256:HASH} (hash is a sibling of values). Use same frame, inspect both images."},
 workflow:["Identify the intended facts, meaning and audience; propose genuinely different structures.","Author a draft, use preflight and correct semantic/geometry failures.","Obtain real pixels: use creative/preview when available, or request review:'host' only for a user-authorized review on an image-capable MCP Apps host.","Inspect the actual frame and check exact facts, clarity, hierarchy, focal form, material, negative space and originality. For dynamic works inspect multiple states and test behavior.","Revise the concept or geometry for concrete defects, not just palette; obtain fresh pixels and compare. Stop after two bounded revisions or when no improvement; report incomplete review honestly."],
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
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);if(!width||!height||width>3200||height>3200)throw Error("Preview dimensions exceed budget");
 return {receipt:{...(r.pixelAudit?{pixelAudit:r.pixelAudit}:{}),...(r.visualIssues?.length?{visualIssues:r.visualIssues}:{}),...(Number.isSafeInteger(r.arrivalReadout)?{arrivalReadout:r.arrivalReadout}:{}),available:true,status:"frame-rendered",scope:"single-frame",mode,sha256,workSha256:createHash("sha256").update(JSON.stringify(req.work)).digest("hex"),width,height,bytes:bytes.length,frame:frame??{},warnings:p.quality.warnings,limits:"Pixels captured; not a visual review or proof of facts/behavior."},image:{type:"image",mimeType:"image/png",data:r.data}};
}

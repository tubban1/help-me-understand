// A receipt is evidence of pixel transfer, never evidence of model review.
import {createHash} from "node:crypto";
import {splitDraft} from "./authoring-workflow.mjs";
import {preparePublic} from "./visual-routing.mjs";
import {portableFromPresentation,normalizeRender,assertObservedState} from "./delivery.mjs";
export const reviewGuide=renderer=>({
 workflow:["Identify the intended facts, meaning and audience; propose genuinely different structures.","Author a draft, use preflight and correct semantic/geometry failures.","Obtain real pixels: use creative/preview when available, or request review:'host' only for a user-authorized review on an image-capable MCP Apps host.","Inspect the actual frame and check exact facts, clarity, hierarchy, focal form, material, negative space and originality. For dynamic works inspect multiple states and test behavior.","Revise the concept or geometry for concrete defects, not just palette; obtain fresh pixels and compare matching frame requests, workSha256 and observedState. The receipt anchors critique targets but does not grade them. Stop after two bounded revisions or when no improvement; report incomplete review honestly."],
 preview:{available:!!renderer,section:"preview",input:"draft:{mode,artboard or document,frame?:{step?,time?,values?}}",scope:"single frame; no behavior, aesthetic or semantic certification",storage:"none"},
 host:{request:"review:'host' on a create call, only when the user authorized visual review",scope:"current frame delivered only to a host that advertises image context",limits:"Context accepted does not mean the model saw or reviewed it. No automatic follow-up message. If unsupported, export PNG and provide it to the model."},
});
export async function previewDraft(draft,renderer){
 const {mode,args,frame}=splitDraft(draft);
 if(JSON.stringify(args).length>150000)throw Error("Draft exceeds review size budget");
 const p=preparePublic(mode,args);
 const req=normalizeRender({format:"png",work:portableFromPresentation(p),...(frame??{})});
 if(!renderer)return {receipt:{available:false,status:"unavailable",reason:"No trusted server frame renderer is configured. Use an image-capable host or PNG export.",scope:"none"},image:null};
 const r=await renderer(req);
 if(r?.format!=="png"||r.mimeType!=="image/png"||typeof r.data!=="string"||r.data.length>2400000)throw Error("Invalid or oversized preview response");
 const bytes=Buffer.from(r.data,"base64"),sha256=createHash("sha256").update(bytes).digest("hex");
 if(bytes.length<33||bytes.length>1800000||bytes.subarray(0,8).toString("hex")!=="89504e470d0a1a0a"||bytes.toString("ascii",12,16)!=="IHDR"||sha256!==r.sha256||r.bytes!==bytes.length)throw Error("Preview integrity check failed");
 const state=assertObservedState(req,r.observedState);
 const workSha256=createHash("sha256").update(JSON.stringify(req.work)).digest("hex");
 const visible=new Set(state.visibleElementIds),elements=new Set(req.work.document.elements.map(e=>e.id));
 for(const id of visible)if(!elements.has(id))throw Error("Rendered element does not belong to reviewed work: "+id);
 const checks=(p.directionPlan?.checks??[]).map(c=>({question:c.question,elementIds:c.elementIds,visible:c.elementIds.filter(id=>visible.has(id)),missing:c.elementIds.filter(id=>!visible.has(id)),status:"requires-review"}));
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);if(!width||!height||width>3200||height>3200)throw Error("Preview dimensions exceed budget");
 return {receipt:{available:true,status:"frame-rendered",scope:"single-frame",mode,sha256,workSha256,width,height,bytes:bytes.length,frame:frame??{},observedState:state,critiqueTargets:checks,warnings:p.quality.warnings,limits:"Pixels captured; not a visual review or proof of facts/behavior."},image:{type:"image",mimeType:"image/png",data:r.data}};
}

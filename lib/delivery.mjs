import {uiText} from "./locale.mjs";
import {gzipSync} from "node:zlib";
import {z} from "zod";
import {validatePortableWork} from "./portable.mjs";
export const portableSchema=z.object({format:z.literal("world2-work-1"),mode:z.enum(["brief","story","explorer"]),document:z.record(z.string(),z.unknown()),portrait:z.record(z.string(),z.unknown()).optional(),story:z.record(z.string(),z.unknown()).optional(),explorer:z.record(z.string(),z.unknown()).optional()}).strict();
export const renderRequestSchema=z.object({work:portableSchema,format:z.enum(["png","svg","json"]),time:z.number().finite().min(0).max(180).optional(),step:z.number().int().min(0).max(7).optional(),values:z.record(z.string(),z.number().finite()).optional()}).strict();
export const observedStateSchema=z.object({step:z.number().int().nonnegative().nullable(),time:z.number().finite().nonnegative().nullable(),values:z.record(z.string(),z.number().finite()),visibleElementIds:z.array(z.string()),labels:z.record(z.string(),z.string()),narration:z.string().nullable()}).strict();
export function assertObservedState(request,raw){
 const s=observedStateSchema.parse(raw);
 if(!s.visibleElementIds.length)throw Error("No displayed elements in render state");
 if(request.step!==undefined&&s.step!==request.step)throw Error("Rendered step mismatch");
 if(request.time!==undefined&&(s.time===null||Math.abs(s.time-request.time)>.011))throw Error("Rendered time mismatch");
 for(const [id,value] of Object.entries(request.values??{}))if(!Object.hasOwn(s.values,id)||Math.abs(s.values[id]-value)>1e-7)throw Error("Rendered input mismatch: "+id);
 return s;
}
export function portableFromPresentation(p){return validatePortableWork({format:"world2-work-1",mode:p.mode,document:p.document,...(p.portrait?{portrait:p.portrait}:{}),...(p.story?{story:p.story}:{}),...(p.explorer?{explorer:p.explorer}:{})})}
export function deliveryInfo(p,renderer=false,origin="https://help-me-understand.world2.co"){
 const viewer=new URL("/",origin).href;
 const delivery={format:"world2-work-1",mode:p.mode,viewer,availableOutputs:renderer?["json","png","svg"]:["json"],interactive:uiText(p.document.language,"Export the editable work file to open it in Web Studio.","请导出可编辑作品文件，再在网页查看器打开。","Exportieren Sie die bearbeitbare Datei und öffnen Sie sie in Web Studio.","Exportez le fichier modifiable pour l’ouvrir dans Web Studio."),renderStatus:renderer?"on-request":"portable-only"};
 try{
  const encoded=gzipSync(JSON.stringify(portableFromPresentation(p))).toString("base64url");
  // Keep the response and pasted URLs manageable. Large works retain file export.
  if(encoded.length<=24000){
   const language=p.document.language;
   const url=new URL(viewer);
   url.searchParams.set("lang",language);
   url.hash="work="+encoded;
   delivery.shareLink=url.href;
   const label=uiText(language,"Open work in browser","在浏览器打开作品","Werk im Browser öffnen","Ouvrir dans le navigateur");
   delivery.interactive="["+label+"]("+delivery.shareLink+")";
  }
 }catch{
  // A portable export limitation must not block the embedded presentation.
 }
 return delivery;
}
export function normalizeRender(raw){const r=renderRequestSchema.parse(raw),work=validatePortableWork(r.work);
 if((r.time!==undefined||r.step!==undefined)&&work.mode!=="story")throw Error("time/step apply only to story");
 if(r.time!==undefined&&r.step!==undefined)throw Error("Choose time or step, not both");
 if(r.step!==undefined&&r.step>=work.document.steps.length)throw Error("Step outside story");
 if(r.time!==undefined&&!work.story?.timeline&&!work.story?.semantic)throw Error("Step-only story: select step instead of time");
 if(r.values&&work.mode!=="explorer")throw Error("values apply only to explorer");
 if(r.values){for(const [id,n] of Object.entries(r.values)){const v=work.explorer.variables.find(v=>v.id===id);if(!v||n<v.min||n>v.max||Math.abs((n-v.min)/v.step-Math.round((n-v.min)/v.step))>1e-7)throw Error("Invalid scenario value: "+id)}}
 if(r.format==="json"&&(r.time!==undefined||r.step!==undefined||r.values))throw Error("JSON exports the original work; use PNG/SVG for a selected state");
 return {...r,work}
}

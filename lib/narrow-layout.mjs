import {z} from "zod";
import {validateComposition} from "./composition.mjs";
const id=z.string().regex(/^[A-Za-z0-9_-]{1,48}$/);
const coord=z.number().finite().min(0).max(1600);
const move=z.object({id,x:coord,y:coord}).strict();
const box=z.object({id,x:coord,y:coord,w:z.number().finite().min(8).max(1600),h:z.number().finite().min(8).max(1600),size:z.number().min(12).max(120).optional(),align:z.enum(["left","center","right"]).optional(),weight:z.enum(["regular","medium","bold"]).optional()}).strict();
// The author arranges the SAME semantic marks into a narrow composition.
// No generated facts, copied text or automatic relationship changes.
export const narrowLayoutSchema=z.object({canvas:z.object({width:z.literal(600),height:z.number().int().min(360).max(1600)}).strict(),boxes:z.array(box).min(2).max(64),stepMoves:z.array(z.array(move).max(24)).max(8).optional()}).strict();
const ids=a=>a.map(x=>x.id).sort().join("|");
export function applyNarrowLayout(doc,raw,{mode,story}={}){
 const n=narrowLayoutSchema.parse(raw);
 if(story?.timeline||story?.semantic||doc.steps.some(s=>s.poses?.length))throw Error("Narrow layout currently supports static/Explorer and stepped Story; continuous motion needs separately authored tracks");
 if(n.boxes.length!==doc.elements.length||ids(n.boxes)!==ids(doc.elements))throw Error("Narrow layout must place every existing element exactly once");
 const byId=new Map(n.boxes.map(e=>[e.id,e]));
 const elements=doc.elements.map(e=>{const {id,...b}=byId.get(e.id);if(e.kind!=="text"&&["size","align","weight"].some(k=>Object.hasOwn(b,k)))throw Error("Narrow typography is only for text elements: "+id);return {...e,...b};});
 const steps=doc.steps.map((s,i)=>{const moves=n.stepMoves?.[i]??[];if(ids(moves)!==ids(s.moves??[]))throw Error("Narrow layout must re-author each moved element in step "+i);return {...s,moves};});
 if(n.stepMoves&&n.stepMoves.length!==doc.steps.length)throw Error("Narrow stepMoves must match original step count");
 return validateComposition({...doc,canvas:n.canvas,elements,steps});
}

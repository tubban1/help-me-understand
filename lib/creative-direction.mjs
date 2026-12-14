import {z} from "zod";
const text=z.string().trim().min(3).max(300),id=z.string().regex(/^[A-Za-z0-9_-]{1,48}$/);
const concept=z.object({id,idea:text,encoding:text,composition:text,typography:text,material:text,risk:text}).strict();
export const directionPlanSchema=z.object({question:text,alternatives:z.array(concept).min(2).max(4),selected:id,rationale:text,viewport:z.enum(["authored-narrow","native","reading-fallback"]),checks:z.array(z.object({question:text,elementIds:z.array(id).min(1).max(12)}).strict()).min(1).max(8)}).strict();
export function validateDirectionPlan(raw,document,portrait){
 const p=directionPlanSchema.parse(raw),ids=p.alternatives.map(x=>x.id);
 if(new Set(ids).size!==ids.length||!ids.includes(p.selected))throw Error("Direction plan requires unique alternatives and a valid selection");
 const ideas=p.alternatives.map(x=>x.idea.toLowerCase().replace(/\s+/g," ").trim());
 if(new Set(ideas).size!==ideas.length)throw Error("Direction alternatives must describe distinct ideas");
 const marks=new Set(document.elements.map(e=>e.id));for(const c of p.checks)for(const id of c.elementIds)if(!marks.has(id))throw Error("Direction critique references absent element: "+id);
 if(p.viewport==="authored-narrow"&&!portrait)throw Error("Direction plan claims a narrow layout but none was provided");
 return p; // Authored rationale/critique targets, never evidence of professional quality.
}

// Explicit authoring-level state program. Lower only to existing typed primitives.
// No inferred actions, no arbitrary expressions, no topic-specific layouts.
import {z} from "zod";
const id=z.string().regex(/^[A-Za-z0-9_-]{1,48}$/),num=z.number().finite().min(-1e12).max(1e12),label=z.string().min(1).max(80);
const ref=z.union([id,num]);
export const sequenceSchema=z.array(z.object({title:z.string().min(1).max(100),show:z.array(id).min(1).max(64),note:z.string().max(500).optional(),focus:z.array(id).max(8).optional(),shift:z.array(z.object({target:id,by:z.tuple([z.number().finite().min(-1600).max(1600),z.number().finite().min(-1600).max(1600)])}).strict()).max(24).optional(),pose:z.array(z.object({mark:id,rotation:z.number().finite().min(-180).max(180).default(0),scale:z.number().finite().min(.25).max(2).default(1)}).strict()).max(24).optional()}).strict()).min(2).max(8);
export const scenarioSchema=z.object({
 inputs:z.array(z.object({id,label,range:z.tuple([num,num,num,num]),unit:z.string().max(24).optional()}).strict()).min(1).max(8),
 derive:z.array(z.object({id,label,op:z.enum(["add","subtract","multiply","divide","percent","min","max"]),operands:z.tuple([ref,ref]),unit:z.string().max(24).optional(),decimals:z.number().int().min(0).max(6).optional()}).strict()).max(16).default([]),
 bind:z.array(z.object({mark:id,value:id,row:id.optional(),prefix:z.string().max(70).optional(),suffix:z.string().max(30).optional()}).strict()).min(1).max(40),
 assumptions:z.array(z.string().min(1).max(240)).max(8).default([])
}).strict();
export function expandSequence(board,elements){
 if(!board.sequence)return board.steps;
 if(board.steps.length)throw Error("Choose sequence OR steps, not both");
 const groups=new Map(),marks=new Set(board.marks.map(m=>m.kind==="native"?m.element.id:m.id));
 for(const f of board.frames??[]){
  if(groups.has(f.id)||marks.has(f.id))throw Error("Duplicate scene group: "+f.id);
  if(f.parent&&!groups.has(f.parent))throw Error("Unknown parent frame: "+f.parent);
  groups.set(f.id,[...f.members]);
  if(f.parent)groups.get(f.parent).push(f.id);
 }
 const expand=(ids)=>[...new Set(ids.flatMap(function visit(key){if(marks.has(key))return [key];if(!groups.has(key))throw Error("Unknown sequence reference: "+key);return groups.get(key).flatMap(visit);}))];
 const byId=new Map(elements.map(e=>[e.id,e]));
 return board.sequence.map(s=>{
  const show=expand(s.show),moves=[],seen=new Set();
  for(const {target,by:[dx,dy]} of s.shift??[]){
   for(const id of expand([target])){
    if(seen.has(id))throw Error("Overlapping sequence shift: "+id);
    if(!show.includes(id))throw Error("Sequence shift requires visible mark: "+id);
    seen.add(id);const e=byId.get(id);moves.push({id,x:e.x+dx,y:e.y+dy});
   }
  }
  const poses=(s.pose??[]).map(({mark,rotation,scale})=>{if(!marks.has(mark)||!show.includes(mark))throw Error("Pose requires a visible individual mark: "+mark);return {id:mark,rotation,scale};});
  return {title:s.title,note:s.note,show,focus:expand(s.focus??[]),moves,...(poses.length?{poses}:{})};
 });
}
export function lowerScenario(raw,doc){
 const s=scenarioSchema.parse(raw),elements=new Map(doc.elements.map(e=>[e.id,e]));
 const operand=v=>typeof v==="number"?{kind:"value",value:v}:{kind:"variable",id:v};
 return {
 variables:s.inputs.map(({range:[min,max,step,initial],...v})=>({...v,min,max,step,initial})),
 formulas:s.derive.map(({operands:[a,b],...f})=>({...f,a:operand(a),b:operand(b)})),
 assumptions:s.assumptions,
 bindings:s.bind.map(({mark,value,row,prefix,suffix})=>{
  const e=elements.get(mark);if(!e)throw Error("Unknown scenario mark: "+mark);
  if(row!==undefined){
   if(e.kind!=="dataArt")throw Error("Named row binding requires a dataArt mark: "+mark);
   if(prefix!==undefined||suffix!==undefined)throw Error("Row bindings do not accept text affixes: "+mark);
   const d=doc.datasets.find(d=>d.id===e.dataset),index=d?.type==="series"?d.rows.findIndex(r=>r.id===row):-1;
   if(index<0)throw Error("Unknown series row: "+row+" on "+mark);
   if(d.status!=="scenario")throw Error("Named row binding requires an explicitly scenario dataset: "+d.id);
   return {element:mark,field:"datasetValue",index,value};
  }
  if(e.kind==="text")return {element:mark,field:"text",value,prefix,suffix};
  if(prefix!==undefined||suffix!==undefined)throw Error("Only text bindings accept affixes: "+mark);
  if(e.kind==="repeat"&&e.role==="count")return {element:mark,field:"repeatCount",value};
  if(e.kind==="units")return {element:mark,field:"count",value};
  throw Error("Scenario bind requires text, exact count or dataArt with named row: "+mark+". For variable token counts author ONE kind:count mark per group (count is total glyphs, not one mark per glyph); bind that mark to the declared variable or formula ID.");
 })
 };
}

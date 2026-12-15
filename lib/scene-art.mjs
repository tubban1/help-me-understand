import {physicsSchema} from "./advanced-art.mjs";
import {z} from "zod";
import {seedRandom,mixColor} from "./creative.mjs";
import {paintSchema,validatePaint} from "./art-fields.mjs";
import {figureFields} from "./expressive.mjs";
const n=(a,b)=>z.number().finite().min(a).max(b),hex=z.string().regex(/^#[0-9a-fA-F]{6}$/),point=z.tuple([n(0,100),n(0,100)]);
const cmd=z.discriminatedUnion("op",[z.object({op:z.literal("M"),to:point}).strict(),z.object({op:z.literal("L"),to:point}).strict(),z.object({op:z.literal("Q"),control:point,to:point}).strict(),z.object({op:z.literal("C"),control:point,control2:point,to:point}).strict(),z.object({op:z.literal("Z")}).strict()]);
const base={id:z.string().regex(/^[A-Za-z0-9_-]{1,48}$/),role:z.enum(["actor","object","environment"]),x:n(0,100),y:n(0,100),w:n(1,100),h:n(1,100),opacity:n(.1,1).default(1)};
const paint={color:z.union([hex,z.literal("none")]).optional(),paint:paintSchema.optional(),clipTo:base.id.optional(),stroke:hex.optional(),strokeWidth:n(0,6).default(.6)};
export const scenePartSchema=z.discriminatedUnion("kind",[
 z.object({...base,...paint,kind:z.literal("ellipse")}).strict(),
 z.object({...base,...paint,kind:z.literal("rect"),radius:n(0,25).default(0)}).strict(),
 z.object({...base,...paint,kind:z.literal("vector"),commands:z.array(cmd).min(2).max(40)}).strict(),
 z.object({...base,...figureFields,kind:z.literal("actor"),role:z.literal("actor")}).strict()
]);
export const sceneArtFields={label:z.string().trim().min(1).max(100),parts:z.array(scenePartSchema).min(1).max(32)};
export const materialFields={label:z.string().trim().min(1).max(100),material:z.enum(["ink","silk","metal","paper","ceramic"]),physics:physicsSchema.optional(),color:hex,highlight:hex,shadow:hex,shape:z.enum(["rect","ellipse","vector"]).default("rect"),commands:z.array(cmd).min(2).max(40).optional(),grain:n(0,1).default(.5),gloss:n(0,1).default(.5),angle:n(-180,180).default(0),seed:z.number().int().min(0).max(2147483647).default(1)};
function checkCommands(commands){if(!commands||commands[0].op!=="M"||!commands.some(q=>["L","Q","C"].includes(q.op)))throw Error("Path must start with M and draw");let open=false;for(const c of commands){if(c.op==="M")open=true;else if(!open)throw Error("Vector requires open subpath");else if(c.op==="Z")open=false}}
function closedContour(commands){let open=false,edges=0;for(const c of commands){if(c.op==="M"){if(open)return false;open=true;edges=0;}else if(c.op==="Z"){if(!open||edges<2)return false;open=false;}else if(!open)return false;else edges++;}return !open;}
export function validateSceneArt(e){if(e.kind==="sceneGroup"){if(e.w<180||e.h<140||new Set(e.parts.map(p=>p.id)).size!==e.parts.length)throw Error("Invalid group dimensions or IDs");const prior=new Map();for(const p of e.parts){if(p.x+p.w>100||p.y+p.h>100)throw Error("Group part outside local scene");if(p.kind==="vector")checkCommands(p.commands);
 if(p.kind!=="actor"){
  if(p.color!==undefined&&p.paint)throw Error("Scene part requires either color or paint: "+p.id);
  if(!p.paint&&(!p.color||p.color==="none")&&(!p.stroke||p.strokeWidth===0))throw Error("Scene part requires visible paint or stroke: "+p.id);
  validatePaint(p.paint);
  if(p.clipTo){const target=prior.get(p.clipTo);if(!target||target.kind==="actor"||target.clipTo||target.kind==="vector"&&!closedContour(target.commands))throw Error("Clip target must be an earlier unclipped closed geometric part: "+p.id);}
 }prior.set(p.id,p);}}if(e.kind==="material_surface"){if(e.w<80||e.h<80)throw Error("Material surface too small");if(e.shape==="vector")checkCommands(e.commands);else if(e.commands)throw Error("Commands require vector surface");}}
export function materialSpec(e){const r=seedRandom(e.seed),stops=e.material==="metal"?[[0,e.shadow],[.18,e.color],[.34,e.highlight],[.38,e.shadow],[.65,e.color],[.83,e.highlight],[1,e.shadow]]:e.material==="silk"?[[0,e.shadow],[.19,e.color],[.39,e.highlight],[.58,e.shadow],[.76,e.highlight],[1,e.color]]:e.material==="ink"?[[0,e.shadow],[.24,e.color],[.65,e.color],[1,e.highlight]]:[[0,e.highlight],[.5,e.color],[1,e.shadow]];const marks=[];for(let i=0;i<Math.round(65*e.grain);i++){const y=r()*e.h,x=r()*e.w,opacity=(.025+r()*.09)*e.grain;if(e.material==="metal")marks.push({d:"M0 "+y+" H"+e.w,opacity,width:.35+r()*.65,color:i%2?e.highlight:e.shadow});else if(e.material==="silk")marks.push({d:"M0 "+y+" Q"+e.w*.5+" "+(y+Math.sin(i)*e.h*.15)+" "+e.w+" "+y,opacity,width:.6+r(),color:e.highlight});else marks.push({d:"M"+x+" "+y+" l"+(r()-.5)*12+" "+(r()-.5)*9,opacity,width:.4+r()*1.5,color:e.shadow});}return {stops:stops.map(([at,color])=>({at,color:mixColor(e.color,color,e.material==="paper"?.25:.55+.45*e.gloss)})),marks}}

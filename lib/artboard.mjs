// Compact, typed drawing grammar: canvas-space geometry, explicit anchors, no SVG/HTML/code.
// Compile into the one canonical composition, preserving IDs, source refs and exact counts.
import {z} from "zod";
import {artSchema,mixColor} from "./creative.mjs";
import {sequenceSchema,scenarioSchema,expandSequence} from "./scene-program.mjs";
import {paintSchema} from "./art-fields.mjs";
import {sceneAuthorPartSchema,lowerSceneParts,gradientPaint} from "./scene-authoring.mjs";
export {smoothContour} from "./scene-authoring.mjs";
import {compositionSchema,elementSchema,validateComposition} from "./composition.mjs";
const n=(a,b)=>z.number().finite().min(a).max(b),id=z.string().regex(/^[A-Za-z0-9_-]{1,48}$/),hex=z.string().regex(/^#[0-9a-fA-F]{6}$/),xy=z.tuple([n(0,1200),n(0,1600)]),box=z.tuple([n(0,1200),n(0,1600),n(8,1200),n(8,1600)]),point=z.union([xy,id]);
const common={id,refs:z.array(id).max(8).default([]),detail:z.string().max(700).optional()};
const gradient=z.object({colors:z.array(hex).min(2).max(8),angle:n(-360,360).default(90)}).strict();
const appearance={gradient:gradient.optional(),fill:z.union([hex,z.literal("none")]).optional(),paint:paintSchema.optional(),stroke:hex.optional(),strokeWidth:n(.5,96).default(1),opacity:n(.05,1).default(1),dash:z.array(n(1,80)).min(2).max(6).optional(),bleed:z.boolean().default(false)};
const cmd=z.union([z.tuple([z.literal("M"),point]),z.tuple([z.literal("L"),point]),z.tuple([z.literal("Q"),point,point]),z.tuple([z.literal("C"),point,point,point]),z.tuple([z.literal("Z")])]);
// Canonical operators share one box syntax in artboard; derive schemas rather than duplicating fields.
const compactKinds=["repeat","field","dataArt","engine","math","function","sceneGroup","material_surface","particles","brush","rig","glyphMorph","figure","bubble","symbol","units","chart"];
const compactSchemas=elementSchema.options.filter(v=>compactKinds.includes(v.shape.kind.value)).map(v=>v.omit({x:true,y:true,w:true,h:true}).extend({box}).strict());
// Authoring sugar only: lower a custom surface into existing physical renderer.
const materialBase=compactSchemas.find(v=>v.shape.kind.value==="material_surface");
const surface=materialBase.omit({highlight:true,shadow:true,commands:true}).extend({
 highlight:hex.optional(),shadow:hex.optional(),
 commands:materialBase.shape.commands,
 points:z.array(z.tuple([n(0,100),n(0,100)])).min(3).max(38).optional(),
 light:z.object({angle:n(-180,180).default(-45),elevation:n(15,80).default(50),roughness:n(.12,1).default(.45),metalness:n(0,1).default(.2),relief:n(0,.8).default(.3)}).strict().optional()
}).strict();
const groupBase=compactSchemas.find(v=>v.shape.kind.value==="sceneGroup");
const group=groupBase.extend({parts:z.array(sceneAuthorPartSchema).min(1).max(32)}).strict();
const compactByKind=new Map(compactSchemas.map(v=>[v.shape.kind.value,v]));
export const artboardMarkKinds=["path","ellipse","rect","text","count",...compactKinds,"native"];
export function artboardMarkSchema(kind){return drawing.options.find(v=>v.shape.kind.value===kind)}
const drawing=z.discriminatedUnion("kind",[
 z.object({...common,kind:z.literal("path"),commands:z.array(cmd).min(2).max(80).optional(),points:z.array(point).min(2).max(64).optional(),closed:z.boolean().optional(),box:box.optional(),coordinateSpace:z.literal("local-pixels").optional(),...appearance}).strict(),
 z.object({...common,kind:z.literal("ellipse"),box:z.tuple([n(0,1200),n(0,1600),n(2,1200),n(2,1600)]).optional(),center:point.optional(),radii:z.tuple([n(1,600),n(1,800)]).optional(),...appearance}).strict(),
 z.object({...common,kind:z.literal("rect"),box,...appearance}).strict(),
 z.object({...common,kind:z.literal("text"),box,text:z.string().trim().min(1).max(600),size:n(12,120).default(30),color:hex.optional(),background:hex.optional(),font:z.enum(["system","serif","mono","condensed","rounded"]).optional(),weight:z.enum(["regular","medium","bold"]).default("medium"),italic:z.boolean().default(false),align:z.enum(["left","center","right"]).default("left"),tracking:n(-.04,.24).default(0),leading:n(1.02,1.65).default(1.18)}).strict(),
 z.object({...common,kind:z.literal("count"),box,label:z.string().min(1).max(80),unit:z.string().min(1).max(28),count:z.number().int().min(0).max(240).nullable(),color:hex,arrangement:z.enum(["grid","radial","phyllotaxis"]).default("phyllotaxis"),size:n(2,80).default(18),aspect:n(.15,1).default(.6)}).strict(),
 ...compactSchemas.filter(v=>!["material_surface","sceneGroup"].includes(v.shape.kind.value)),surface,group,
 z.object({kind:z.literal("native"),element:elementSchema}).strict()
]);
// A bounded visual-only patch. Keep semantic labels, IDs, evidence, data and
// untouched marks immutable; no generic JSON-path or arbitrary code.
const revisionSchema=z.object({id,scope:z.literal("decorative"),purpose:z.string().trim().min(3).max(200),set:z.record(z.string(),z.unknown())}).strict();
const revisionKeys={
 path:["box","coordinateSpace","points","commands","closed","fill","gradient","paint","stroke","strokeWidth","opacity","dash"],
 rect:["box","fill","gradient","paint","stroke","strokeWidth","opacity","dash"],
 ellipse:["box","center","radii","fill","gradient","paint","stroke","strokeWidth","opacity","dash"],
 material_surface:["box","color","highlight","shadow","light","physics","grain","gloss","angle","seed"],
 sceneGroup:["box"]
};
// Named, ordered coordinate frames compose independent marks into a scene.
// No subject inference, layout presets, automatic relocation, or duplication.
const frameBox=z.tuple([n(0,100),n(0,100),n(.01,100),n(.01,100)]);
const frameSchema=z.object({id,box:frameBox,parent:id.optional(),members:z.array(id).min(1).max(64)}).strict();
export const artboardSchema=compositionSchema.omit({elements:true,art:true,style:true}).extend({art:artSchema,anchors:z.record(id,xy).default({}),marks:z.array(drawing).min(2).max(64),frames:z.array(frameSchema).max(16).optional(),sequence:sequenceSchema.optional(),scenario:scenarioSchema.optional(),revisions:z.array(revisionSchema).max(8).optional()}).strict();
const bounds=(p,W,H,pad=0,allowBleed=false)=>{let lo=[Math.min(...p.map(q=>q[0]))-pad,Math.min(...p.map(q=>q[1]))-pad],hi=[Math.max(...p.map(q=>q[0]))+pad,Math.max(...p.map(q=>q[1]))+pad];for(let k=0;k<2;k++){const max=k?H:W;if(allowBleed){lo[k]=Math.max(0,lo[k]);hi[k]=Math.min(max,hi[k]);}if(lo[k]<-1e-8||hi[k]>max+1e-8)throw Error("Drawing extent outside canvas");if(hi[k]-lo[k]<8){lo[k]=Math.max(0,Math.min(lo[k]-(8-(hi[k]-lo[k]))/2,max-8));hi[k]=lo[k]+8}}return{x:lo[0],y:lo[1],w:hi[0]-lo[0],h:hi[1]-lo[1]}};
export function resolveFrames(a){
 const frames=new Map(),used=new Set(),marks=new Map(a.marks.map(m=>[m.kind==="native"?m.element.id:m.id,m]));
 const root=[0,0,a.canvas.width,a.canvas.height];
 const inside=([x,y,w,h])=>x+w<=100+1e-9&&y+h<=100+1e-9;
 const place=([x,y,w,h],[u,v,s,t])=>[x+w*u/100,y+h*v/100,w*s/100,h*t/100];
 for(const f of a.frames??[]){
  if(frames.has(f.id)||marks.has(f.id)||!inside(f.box))throw Error("Invalid or duplicate frame: "+f.id);
  const parent=f.parent?frames.get(f.parent):root;
  if(!parent)throw Error("Frame parent must precede child: "+f.id);
  const absolute=place(parent,f.box);frames.set(f.id,absolute);
  for(const key of f.members){
   const m=marks.get(key);
   if(!m||used.has(key)||!m.box||!inside(m.box)||m.kind==="native")throw Error("Frame member must be a unique box-based mark within 0–100: "+key);
   if(m.kind==="ellipse"&&(m.center||m.radii))throw Error("Framed ellipse requires box only: "+key);
   if(m.kind==="path"&&m.coordinateSpace)throw Error("Framed path uses normalized percentages: "+key);
   if(m.kind==="path"&&(m.points??m.commands?.flatMap(c=>c.slice(1))??[]).some(p=>typeof p==="string"))throw Error("Framed path requires local numeric points: "+key);
   used.add(key);m.box=place(absolute,m.box);
   if(m.box[2]<8||m.box[3]<8)throw Error("Frame member becomes smaller than 8 canvas units: "+key);
  }
 }
 return a;
}
export function compileArtboard(raw){
 const a=artboardSchema.parse(raw);
 if(JSON.stringify(a).length>50000)throw Error("Artboard budget exceeded");
 if(a.revisions?.length){
  if(a.datasets.length||a.channels.length||a.sources.length||a.steps.length||a.sequence||a.scenario)throw Error("Decorative revision requires an evidence-free static artboard");
  const ids=new Set();
  for(const r of a.revisions){
   if(ids.has(r.id))throw Error("Duplicate revision target: "+r.id);ids.add(r.id);
   const i=a.marks.findIndex(m=>m.id===r.id),m=a.marks[i],keys=m&&revisionKeys[m.kind];
   if(!keys||m.refs.length||m.detail||!Object.keys(r.set).length)throw Error("Revision target must be an unreferenced decorative geometry: "+r.id);
   if(Object.keys(r.set).some(k=>!keys.includes(k)))throw Error("Revision may only change visual properties: "+r.id);
   const patch=structuredClone(r.set),next={...m,...patch};
   // Explicit alternative representations replace one another, not merge.
   if(m.kind==="ellipse"&&"box" in patch){delete next.center;delete next.radii;}
   if(m.kind==="ellipse"&&("center" in patch||"radii" in patch))delete next.box;
   if(m.kind==="ellipse"&&"box" in patch&&("center" in patch||"radii" in patch))throw Error("Ambiguous ellipse revision: "+r.id);
   if("points" in patch)delete next.commands;
   if("commands" in patch){delete next.points;delete next.closed;}
   if("gradient" in patch){delete next.fill;delete next.paint;}
   if("fill" in patch){delete next.gradient;delete next.paint;}
   if("paint" in patch){delete next.gradient;delete next.fill;}
   if("light" in patch)delete next.physics;
   if("physics" in patch)delete next.light;
   if(["fill","gradient","paint"].filter(k=>k in patch).length>1||"points" in patch&&"commands" in patch||"light" in patch&&"physics" in patch)throw Error("Ambiguous revision alternatives: "+r.id);
   a.marks[i]=drawing.parse(next);
  }
 }
 resolveFrames(a);
 const W=a.canvas.width,H=a.canvas.height;if(Object.keys(a.anchors).length>64||JSON.stringify(a).length>50000)throw Error("Artboard budget exceeded");
 for(const [id,p] of Object.entries(a.anchors))if(p[0]>W||p[1]>H)throw Error("Anchor outside canvas: "+id);
 const resolve=p=>{if(typeof p==="string"){if(!Object.hasOwn(a.anchors,p))throw Error("Unknown anchor: "+p);return a.anchors[p]}return p};
 const elements=a.marks.map(m=>{if(m.kind==="native")return m.element;
 if(compactByKind.has(m.kind)){const {box:[x,y,w,h],...mark}=m;
  if(m.kind==="sceneGroup")return {...mark,x,y,w,h,parts:lowerSceneParts(mark.parts)};
  if(m.kind!=="material_surface")return {...mark,x,y,w,h};
  const {points,light,highlight,shadow,...rest}=mark;
  if(points&&(mark.commands||mark.shape!=="vector"))throw Error("Material points require vector shape and no commands: "+m.id);
  if(light&&(mark.physics||mark.material==="ink"))throw Error("Material light requires non-ink and no explicit physics: "+m.id);
  return {...rest,x,y,w,h,highlight:highlight??mixColor(mark.color,"#FFFFFF",.65),shadow:shadow??mixColor(mark.color,"#000000",.65),
   ...(points?{commands:[...points.map((to,i)=>({op:i?"L":"M",to})),{op:"Z"}]}:{}),
   ...(light?{physics:{type:"lighting",lightAngle:light.angle,elevation:light.elevation,roughness:light.roughness,metalness:light.metalness,relief:light.relief}}:{})};
 }
 const common={id:m.id,refs:m.refs,...(m.detail?{detail:m.detail}:{})};
 if(m.kind==="text"||m.kind==="count"){const [x,y,w,h]=m.box,base={...common,x,y,w,h};if(m.kind==="count"&&(w<100||h<100))throw Error("Count area requires at least 100 x 100: "+m.id);return m.kind==="text"?{...base,kind:"text",text:m.text,size:m.size,weight:m.weight,align:m.align,lettering:{...(m.color?{fill:m.color}:{}),...(m.background?{background:m.background}:{}),...(m.font?{family:m.font}:{}),italic:m.italic,tracking:m.tracking,leading:m.leading}}:{...base,kind:"repeat",role:"count",count:m.count,label:m.label,unit:m.unit,glyph:{shape:"ellipse",aspect:m.aspect},arrangement:{type:m.arrangement},appearance:{colors:[m.color],size:Math.min(.65,m.size/Math.min(w,h-46))}};}
 const fill=m.fill==="none"?undefined:m.fill;
 let paint=m.paint;if(m.gradient){
  if(paint||fill)throw Error("Choose exactly one of fill, paint or gradient: "+m.id);
  paint=gradientPaint(m.gradient);
 }
 if(fill&&paint)throw Error("Choose either fill or paint: "+m.id);if(!fill&&!paint&&!m.stroke)throw Error("Path needs fill, paint or stroke: "+m.id);if(m.dash&&!m.stroke)throw Error("Dash requires stroke: "+m.id);
 let cs;if(m.kind==="path"){
  if(!!m.commands===!!m.points)throw Error("Path requires exactly one of commands or points: "+m.id);
  if(m.commands&&m.closed!==undefined)throw Error("closed is only for points; use Z in commands: "+m.id);
  if(m.points&&m.closed&&m.points.length<3)throw Error("Closed polygon requires at least three points: "+m.id);
  const source=m.commands??[...m.points.map((p,i)=>[i?"L":"M",p]),...(m.closed?[["Z"]]:[])];
  if(m.coordinateSpace&&!m.box)throw Error("coordinateSpace requires a box: "+m.id);
  if(m.box){
   const [x,y,w,h]=m.box;if(x+w>W||y+h>H)throw Error("Local path box outside canvas: "+m.id);
   const local=p=>{const pixels=m.coordinateSpace==="local-pixels";if(typeof p==="string"||p.some((v,i)=>v>(pixels?[w,h][i]:100)))throw Error("Local path points must fit declared coordinate space (0–100 or explicit local pixel offsets, not anchors): "+m.id);return pixels?[x+p[0],y+p[1]]:[x+w*p[0]/100,y+h*p[1]/100]};
   cs=source.map(([op,...pts])=>[op,...pts.map(local)]);
  }else cs=source.map(([op,...pts])=>[op,...pts.map(resolve)]);
 }else if(m.kind==="rect"){const [x,y,w,h]=m.box;cs=[["M",[x,y]],["L",[x+w,y]],["L",[x+w,y+h]],["L",[x,y+h]],["Z"]]}else{if(m.box&&(m.center||m.radii)||!m.box&&(!m.center||!m.radii))throw Error("Ellipse requires box OR center and radii: "+m.id);
 const [x,y,rx,ry]=m.box?[m.box[0]+m.box[2]/2,m.box[1]+m.box[3]/2,m.box[2]/2,m.box[3]/2]:[...resolve(m.center),...m.radii],k=.5522847498307936;cs=[["M",[x+rx,y]],["C",[x+rx,y+k*ry],[x+k*rx,y+ry],[x,y+ry]],["C",[x-k*rx,y+ry],[x-rx,y+k*ry],[x-rx,y]],["C",[x-rx,y-k*ry],[x-k*rx,y-ry],[x,y-ry]],["C",[x+k*rx,y-ry],[x+rx,y-k*ry],[x+rx,y]],["Z"]]}
 const points=cs.flatMap(c=>c.slice(1));if(!points.length)throw Error("Missing path points: "+m.id);if(points.some(p=>p[0]<0||p[1]<0||p[0]>W||p[1]>H))throw Error("Path control point outside canvas: "+m.id);if(m.bleed&&(m.refs.length||m.detail))throw Error("Only decorative marks may bleed: "+m.id);let b;try{b=bounds(points,W,H,m.stroke?m.strokeWidth/2:0,m.bleed)}catch(e){throw Error(e.message+": "+m.id)}const norm=p=>[(p[0]-b.x)*100/b.w,(p[1]-b.y)*100/b.h].map(v=>Math.max(0,Math.min(100,v)));
 const commands=cs.map(([op,...p])=>op==="Z"?{op}:op==="C"?{op,control:norm(p[0]),control2:norm(p[1]),to:norm(p[2])}:op==="Q"?{op,control:norm(p[0]),to:norm(p[1])}:{op,to:norm(p[0])});
 return {...common,...b,kind:"vector",commands,fill:fill||paint?"solid":"none",...(fill?{fillColor:fill}:{}),...(paint?{paint}:{}),stroke:m.stroke?m.strokeWidth:0,...(m.stroke?{strokeColor:m.stroke}:{}),...(m.dash?{strokeDash:m.dash}:{}),opacity:m.opacity};
 });
 a.steps=expandSequence(a,elements);
 const {marks,anchors,frames,revisions,sequence,scenario,...doc}=a;return validateComposition({...doc,style:"clean",elements});
}
export const artboardExample={title:"An illustrative shared destination",summary:"Two fictional paths meet at one destination; no weights.",canvas:{width:800,height:500},art:{paper:"#152936",ink:"#F4E6C8",font:"serif"},sources:[{id:"given",label:"Supplied relationship",excerpt:"Two fictional paths meet at one destination."}],anchors:{left:[80,170],right:[80,330],meeting:[590,250]},marks:[{id:"a",kind:"path",commands:[["M","left"],["C",[270,100],[390,250],"meeting"]],stroke:"#E8B06C",strokeWidth:4,refs:["given"]},{id:"b",kind:"path",commands:[["M","right"],["C",[270,400],[390,250],"meeting"]],stroke:"#8AD4CA",strokeWidth:4,refs:["given"]},{id:"node",kind:"ellipse",center:"meeting",radii:[32,32],fill:"#F4E6C8"},{id:"title",kind:"text",box:[40,25,720,70],text:"Two ways to arrive",size:46,font:"serif",weight:"bold"},{id:"label",kind:"text",box:[520,310,240,48],text:"Shared destination",size:25,align:"center"}]};

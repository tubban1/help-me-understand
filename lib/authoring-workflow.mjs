import {contrast} from "./creative.mjs";
// The caller supplies the creative concept. This layer describes capabilities
// and diagnoses drafts; it never classifies a subject into a fixed picture.
import {z} from "zod";
import {artboardSchema,artboardMarkSchema,artboardMarkKinds} from "./artboard.mjs";
import {compositionSchema,elementSchema} from "./composition.mjs";
import {storySchema,explorerSchema} from "./presentation.mjs";
import {narrowLayoutSchema} from "./narrow-layout.mjs";
import {directionPlanSchema} from "./creative-direction.mjs";
import {preparePublic} from "./visual-routing.mjs";
import {structureSignature} from "./visual-structure.mjs";
const mode=z.enum(["brief","story","explorer"]);
// Small mode fragments are executable syntax examples, not composition templates.
const compactModeSyntax={
 brief:{note:"Use only artboard marks."},
 story:{sequence:[{title:"First",show:["r"]},{title:"Next",show:["r","t"]}],note:"Place sequence INSIDE artboard, show existing mark or frame IDs. No steps alongside sequence. Optional shift:[{target:frameOrMarkId,by:[dx,dy]}] gives absolute displacement from authored position in canvas units, not cumulative. Story settings can be omitted."},
 explorer:{scenario:{inputs:[{id:"v",label:"Input",range:[0,10,1,3]}],derive:[{id:"twice",label:"Twice input",op:"multiply",operands:["v",2],decimals:0}],bind:[{mark:"n",value:"v"},{mark:"t",value:"twice",prefix:"Value: "}]},note:"Place scenario INSIDE artboard; no outer explorer. Range is [min,max,step,initial]; value is a declared ID. For a dataArt mark use row:datasetRowId in a dataset explicitly labeled status:scenario. Compiler selects the binding field from the explicitly targeted mark."}
};
const modeSyntax={
 brief:{createFields:["artboard"],note:"No story, explorer, variables or bindings at the outer level."},
 story:{createFields:["artboard","story"],artboardFields:{steps:[{title:"Initial state",show:["r"]},{title:"Next state",show:["r","t"]}]},story:{direction:"cinematic",voice:"silent"},note:"Steps belong inside artboard (or document), not story. Use existing IDs; at least two steps, all marks shown."},
 explorer:{createFields:["artboard","explorer"],explorer:{variables:[{id:"v",label:"Example input",min:0,max:10,step:1,initial:3}],formulas:[{id:"twice",label:"Example derived value",op:"multiply",a:{kind:"variable",id:"v"},b:{kind:"value",value:2},decimals:0}],bindings:[{element:"n",field:"repeatCount",value:"v"},{element:"t",field:"text",value:"twice",prefix:"Value: "}]},note:"Use the variable/formula ID alone in binding.value, never an expression or interpolation. Formulas must precede references; repeatCount targets compact count marks."}
};

// Small executable operator examples are syntax, not finished visual templates.
const syntax={
 rect:{id:"r",kind:"rect",box:[40,80,180,100],fill:"#386C77"},
 ellipse:{id:"e",kind:"ellipse",box:[40,80,180,100],fill:"#386C77"},
 path:{id:"p",kind:"path",box:[40,80,180,100],commands:[["M",[0,40]],["C",[20,0],[80,100],[100,60]]],stroke:"#386C77",strokeWidth:3},
 text:{id:"t",kind:"text",box:[40,80,180,60],text:"Label",size:24},
 count:{id:"n",kind:"count",box:[40,80,240,180],label:"Example",unit:"items",count:3,color:"#386C77"},
 material_surface:{id:"m",kind:"material_surface",box:[40,80,180,160],label:"Decorative surface",material:"metal",color:"#A76B4C",shape:"vector",points:[[0,20],[80,0],[100,60],[0,100]],light:{angle:-35}},
 sceneGroup:{id:"g",kind:"sceneGroup",box:[40,80,240,180],label:"Layered geometry",parts:[{id:"part",kind:"rect",role:"object",box:[10,10,70,70],color:"#386C77"}]}
};
export const fragmentSchema=z.object({grammar:z.enum(["artboard","document"]).default("artboard"),mark:z.record(z.string(),z.unknown())}).strict();
export function checkFragment(raw){
 const {grammar,mark}=fragmentSchema.parse(raw);
 const schema=grammar==="artboard"?artboardMarkSchema(mark.kind):elementSchema.options.find(s=>s.shape.kind.value===mark.kind);
 if(!schema)return {ok:false,issues:[{path:"kind",code:"operator",message:"Unknown operator: "+String(mark.kind)}],scope:"operator syntax only"};
 const r=schema.safeParse(mark);
 if(r.success&&grammar==="artboard"){
  const m=r.data,fail=(path,message)=>({ok:false,scope:"operator syntax only",issues:[{path,code:"semantic_validation",message}]});
  if(m.kind==="ellipse"&&(m.box&&(m.center||m.radii)||!m.box&&(!m.center||!m.radii)))return fail("box","Ellipse requires box OR center and radii.");
  if(m.kind==="path"&&(!!m.points===!!m.commands||m.commands&&m.closed!==undefined))return fail("points","Path needs points OR commands; closed is only for points.");
  if(m.kind==="path"&&m.points&&m.closed&&m.points.length<3)return fail("points","Closed polygon needs at least 3 points.");
  if(m.kind==="path"){
   if(m.coordinateSpace&&!m.box)return fail("coordinateSpace","coordinateSpace requires a box.");
   const pts=m.points??m.commands?.flatMap(c=>c.slice(1))??[];
   if(m.box&&pts.some(p=>typeof p==="string"||p.some((v,i)=>v>(m.coordinateSpace==="local-pixels"?m.box[i+2]:100))))return fail("box",m.coordinateSpace==="local-pixels"?"Local pixel points must fit the box width and height.":"Box path points default to 0–100. If intended as local pixel offsets, explicitly set coordinateSpace:local-pixels; do not rescale twice.");
  }
  if(["path","rect","ellipse"].includes(m.kind)&&[m.fill&&m.fill!=="none",m.gradient,m.paint].filter(Boolean).length>1)return fail("fill","Choose one fill, gradient or paint.");
 }
 return r.success?{ok:true,scope:"operator syntax only; whole-scene geometry, semantic and pixel checks still required"}:{ok:false,scope:"operator syntax only",issues:r.error.issues.slice(0,20).map(i=>({path:i.path.join("."),code:i.code,message:i.message}))};
}
export const kitRequestSchema=z.object({mode:mode.default("brief"),grammar:z.enum(["artboard","document"]).default("artboard"),operators:z.array(z.string().min(1).max(40)).max(6).default([])}).strict();
// Flat draft: copy the create arguments unchanged, adding only mode and optional frame.
const draftRecord=z.record(z.string(),z.unknown());
export const draftSchema=z.looseObject({mode,comparison:z.object({before:draftRecord,after:draftRecord}).strict().optional(),arguments:draftRecord.optional(),artboard:draftRecord.optional(),document:draftRecord.optional(),director:draftRecord.optional(),portrait:draftRecord.optional(),narrowLayout:draftRecord.optional(),directionPlan:draftRecord.optional(),story:draftRecord.optional(),explorer:draftRecord.optional(),chartDecision:draftRecord.optional(),repair:z.literal("safe").optional(),review:z.literal("host").optional(),edits:z.array(draftRecord).max(32).optional(),frame:z.object({step:z.number().int().min(0).max(7).optional(),time:z.number().finite().min(0).max(180).optional(),values:z.record(z.string(),z.number().finite()).optional()}).strict().optional()});
export function splitDraft(raw){const {mode,frame,arguments:wrapped,...args}=draftSchema.parse(raw);if(wrapped!==undefined){if(Object.keys(args).length||Object.hasOwn(wrapped,"arguments")||Object.hasOwn(wrapped,"draft")||Object.hasOwn(wrapped,"mode")||Object.hasOwn(wrapped,"frame"))throw Error("Ambiguous draft envelope: use exactly one create envelope, not another draft");return {mode,frame,args:wrapped};}return {mode,frame,args};}
export const guidance=[
 "Prefer artboard as the authoring IR. The root has title, summary, canvas, art, marks (never kind/id/box). Individual marks use kind, id, box:[x,y,w,h] for rect, ellipse, text, count, material and other box operators. Never use type, fontSize, or separate x/y/w/h in artboard. Use document only for canonical advanced editing.",
 "For phone layouts author narrowLayout:{canvas:{width:600,height},boxes:[{id,x,y,w,h,size?}]} for every compiled element. Use readable text sizes and re-author stepMoves for stepped Story. No content duplication. Continuous timeline needs separate tracks; do not claim responsive motion by scaling. Render at 320/768/1440.",
 "Provide directionPlan before authoring: compare distinct ideas, encoding, composition, typography and material, choose deliberately, then anchor concrete critique questions to actual mark IDs. A plan alone is not a quality pass.",
 "Invent a visual proposition from the actual subject. Consider at least two distinct forms internally; choose for insight, readability, originality and the user's taste, not the available example's shape.",
 "Select any combination of typed operators. Custom vector geometry, procedural materials, spatial scenes, typography, exact data geometry, and motion may coexist. None is selected automatically by topic, metric or threshold.",
 "Author the actual visual identity in art: choose paper, ink, palette, font, stroke, roughness, bowing, wash and texture independently. There is no viewer theme picker and no automatic style selection. A palette alone is not a composition.",
 "Use one focal visual idea. On-canvas explanatory prose: aim for 40 Chinese characters or 25 English words; keep exact labels and move explanations to detail/steps. Label each decorative field/shader with its conceptual purpose, not data. No atmospheric centerpiece. Keep labels clear of nodes and paths. Never fabricate facts.",
 "The create call takes {artboard: ROOT} or {document: ROOT}, plus story/explorer settings if needed. For guide preflight/preview use draft:{mode,artboard:ROOT} (or document:ROOT); copy create fields directly beside mode. Remove mode and optional frame to create. If the host tool schema requires draft.arguments (published connector cached contract), put the SAME create fields inside draft:{mode,arguments:{artboard:ROOT}}. Never mix wrappers or submit the bare ROOT.",
 "For artboard use marks and box:[x,y,w,h]. Path: omit box to use absolute canvas coordinates; with box, control and endpoint coordinates default to percentages 0–100. Set coordinateSpace:local-pixels explicitly to use offsets in the box’s own width/height units. Never guess or double-scale coordinates. A path can use points plus closed:true or separate commands for curves. for document use elements, separate x,y,w,h, canonical vector commands and declared local/percent coordinates. Never mix their syntax. Choose one root.",
 "Use frames:[{id,box:[x,y,w,h],members:[mark IDs],parent?:earlier frame ID}] for composition. Frame boxes and member boxes are 0–100 relative to their parent; ordinary unframed boxes are canvas units. Frame members must be unique; sizes and strokes still validated. No inferred data or duplicated objects.",
 "For material_surface: supply color, material and box; highlight/shadow default from color, optional light defines physical shading, vector points are local 0–100. For sceneGroup, parts can use local box and vector points, with explicit role and paint order. For artboard paths/ellipses/rects fill is #RRGGBB or none; alternatively gradient:{colors:[hex,hex],angle:90} gives equally spaced color stops (0=right, 90=down); use full paint for precise stops. text uses color (not fill) and can omit it to inherit contrast-safe canvas ink. For canonical vectors fill is an enum, fillColor is a hex color. Canonical shape/path fields differ; consult exact schema.",
 "Use six-digit hex colors only. Keep all geometry inside the canvas; exact-count artboard boxes must be at least 100×100; count:null is missing, count:0 is observed zero. Decorative fields/particles cannot carry facts or source references. Text fill needs 4.5:1 against declared paper or its explicit background. Art palette tones are semantic/text colors and also need 4.5:1. Omit the palette unless needed; decorative fill colors belong to individual marks. In artboard leave a margin for stroke width and geometry control points.",
 "Prefer artboard.sequence for Story: named frame or mark IDs expand to exact visible sets. Prefer artboard.scenario for Explorer: named inputs, ordered arithmetic, bindings by mark ID and optional data row ID. No outer explorer when using scenario; no steps with sequence. See sceneProgram examples. These compile into the same existing renderers.",
 "Story: steps live inside artboard or document, show existing element IDs; every mark must appear in at least one step. story:{direction:\"cinematic\",voice:\"silent\"} is sufficient. Explorer: variables and bindings live in explorer; repeatCount targets repeat/count glyphs, count targets units. For measured rectangle/square/track/reservoir geometry use dataArt mapping:model_geometry with explicit dataset rows and datasetValue bindings, not a static rectangle with changing text. For a square use model:{type:\"square\",side:rowId,maxSide:maximum}; bind its single dataset row. Read actual mode schemas.",
 "For an evidence-free static Brief, use artboard.revisions:[{id,scope:\"decorative\",purpose,set:{...visual properties}}] to revise selected geometry or material while preserving other marks and text. No factual or dynamic edits are inferred. Preflight before creation, repair precisely, then render. Structural checks cannot establish aesthetics or factual truth. Review actual images and motion/interaction when available; revise rather than merely changing colors."
];
export function authoringKit(raw={}){
 const q=kitRequestSchema.parse(raw),isBoard=q.grammar==="artboard",kinds=isBoard?artboardMarkKinds:elementSchema.options.map(s=>s.shape.kind.value);
 const operators={};for(const k of [...new Set(q.operators)]){if(!kinds.includes(k))throw Error("Unknown "+q.grammar+" operator: "+k);const s=isBoard?artboardMarkSchema(k):elementSchema.options.find(s=>s.shape.kind.value===k);operators[k]=z.toJSONSchema(s,{io:"input"})}
 const root=z.toJSONSchema(isBoard?artboardSchema.omit({marks:true}):compositionSchema.omit({elements:true,style:true}),{io:"input"});
 const examples=isBoard?Object.fromEntries(Object.entries(syntax).filter(([k])=>q.operators.length===0||q.operators.includes(k)).map(([k,v])=>[k,artboardMarkSchema(k).parse(v)&&v])):{};
 return {mode:q.mode,grammar:q.grammar,guidance,narrowLayout:z.toJSONSchema(narrowLayoutSchema,{io:"input"}),directionPlan:z.toJSONSchema(directionPlanSchema,{io:"input"}),syntax:examples,modeSyntax:structuredClone(modeSyntax[q.mode]),...(isBoard?{sceneProgram:structuredClone(compactModeSyntax[q.mode])}:{}),availableOperators:kinds,root,requiredArray:isBoard?"marks":"elements",operators,...(q.mode==="story"?{story:z.toJSONSchema(storySchema,{io:"input"})}:q.mode==="explorer"?{explorer:z.toJSONSchema(explorerSchema,{io:"input"})}:{}),limits:"Choose operators yourself. Schemas describe accepted INPUT; defaulted properties are optional. For design moves use creative/design-methods. For actual frame feedback use creative/review. Preflight is validation, not a rendered critique."};
}
// Find the nearest tested step towards the contrast-safe black or white endpoint.
export function accessibleTone(paper,tone){
 const rgb=tone.slice(1).match(/../g).map(v=>parseInt(v,16)),end=contrast(paper,"#FFFFFF")>=contrast(paper,"#000000")?255:0;
 for(let i=0;i<=100;i++){const c="#"+rgb.map(v=>Math.round(v+(end-v)*i/100).toString(16).padStart(2,"0")).join("").toUpperCase();if(contrast(paper,c)>=4.5)return c;}return end?"#FFFFFF":"#000000";
}
export function preflight(raw){
 let mode,args;try{({mode,args}=splitDraft(raw));}catch(e){return {ok:false,mode:raw?.mode,issues:[{path:"draft",code:"envelope",message:String(e.message)}],next:"Use exactly one create envelope."};}
 const failure=(path,message)=>({ok:false,mode,issues:[{path,code:"envelope",message}],next:"Correct the wrapper only; do not change the artwork."});
 if(Object.hasOwn(args,"arguments")||Object.hasOwn(args,"draft"))return failure("draft","Place the create fields directly beside mode, not another draft or arguments wrapper. Example: draft:{mode,artboard:ROOT}.");
 if(Object.hasOwn(args,"marks")||Object.hasOwn(args,"elements"))return failure("draft","Wrap the artwork root in artboard or document. The create envelope is {artboard:ROOT} or {document:ROOT}, not ROOT itself. Include story/explorer settings alongside it only for their matching mode.");

 if(JSON.stringify(args).length>180000)throw Error("Draft exceeds validation budget");
 // Report independent mark errors together even if a root field is invalid.
 // Never repair, remove or reinterpret submitted data.
 if(args.artboard&&Array.isArray(args.artboard.marks)){
  const issues=[],root=args.artboard;
  for(const k of ["kind","id","box"])if(Object.hasOwn(root,k))issues.push({path:"artboard."+k,code:"root_field",message:k+" belongs to individual marks, not the artboard root."});
  for(const [i,m] of root.marks.entries()){
   if(!m||typeof m!=="object"||Array.isArray(m))continue;
   const r=checkFragment({mark:m});if(!r.ok)for(const issue of r.issues)issues.push({...issue,path:"marks."+i+(issue.path?"."+issue.path:""),markId:typeof m.id==="string"?m.id:undefined});
  }
  if(issues.length)return {ok:false,mode,issues:issues.slice(0,40),next:"Repair ALL listed root/mark fields in the same draft. For absolute path coordinates omit box; for local pixel offsets keep box and explicitly set coordinateSpace:local-pixels; for percentage coordinates keep box and use 0–100. Keep exact facts and intended geometry."};
 }
 try{
  const p=preparePublic(mode,args);
  return {ok:true,mode,route:p.routingReport.route,elementCount:p.document.elements.length,operators:[...new Set(p.document.elements.map(e=>e.kind))],warnings:p.quality.warnings,structure:structureSignature(p.document).slice(0,600),next:"Render and inspect the real work. No aesthetic or fact verification is implied."};
 }catch(e){
  const root=args.artboard??args.document,art=root?.art,rootKey=args.artboard?"artboard":"document";
 if(String(e.message)==="Creative canvas ink must have at least 4.5:1 contrast with paper"&&art?.ink&&art?.paper)return {ok:false,mode,issues:[{path:rootKey+".art.ink",code:"contrast",message:"Contrast "+contrast(art.paper,art.ink).toFixed(2)+":1 against paper; need 4.5:1. Suggested accessible ink: "+accessibleTone(art.paper,art.ink)}],next:"Change only the specified ink or intentionally change the canvas paper."};
 const badTone=String(e.message).match(/^Authored tone (\w+) must have at least 4.5:1 contrast with paper$/);
 if(badTone&&art?.palette?.[badTone[1]]){const k=badTone[1],ratio=contrast(art.paper,art.palette[k]);return {ok:false,mode,issues:[{path:rootKey+".art.palette."+k,code:"contrast",message:"Contrast "+ratio.toFixed(2)+":1 against paper; need 4.5:1. Suggested accessible tone: "+accessibleTone(art.paper,art.palette[k])+". Or omit this optional palette key. Decorative mark fills do not belong in the semantic palette."}],next:"Preserve the artwork concept and facts; repair the named palette key."};}
 const textError=String(e.message).match(/^Text (.+) requires at least 4.5:1 contrast/);
 if(textError&&args.artboard){const i=args.artboard.marks.findIndex(m=>m.id===textError[1]&&m.kind==="text");if(i>=0){const m=args.artboard.marks[i],paper=m.background??art?.paper,ink=m.color??art?.ink;if(paper&&ink)return {ok:false,mode,issues:[{path:"marks."+i+".color",markId:m.id,code:"contrast",message:"Contrast "+contrast(paper,ink).toFixed(2)+":1; use "+accessibleTone(paper,ink)+" or omit color to inherit accessible ink."}],next:"Repair the specified text color, not its meaning."};}}
 const issues=Array.isArray(e.issues)?e.issues.slice(0,20).map(i=>({path:i.path.join("."),code:i.code,message:i.message})): [{path:"",code:"semantic_validation",message:String(e.message).slice(0,3000)}];
  return {ok:false,mode,issues,next:"Correct the reported field or semantic invariant. Retrieve authoring-kit with the exact operator if needed. Resubmit the full draft; do not replace facts to make validation pass."};
 }
}

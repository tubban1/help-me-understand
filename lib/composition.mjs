import {explainSchema} from "./explain.mjs";
import {contentSchema} from "./content-contract.mjs";
import {isShaderField,validateShaderFields} from "./shader-field.mjs";
import {rigFields,glyphMorphFields,validateAdvanced} from "./advanced-art.mjs";
import {channelSchema,validateChannels} from "./visual-channels.mjs";
import {datasetSchema,dataArtFields,validateDatasets} from "./data-art.mjs";
import {sceneArtFields,materialFields,validateSceneArt} from "./scene-art.mjs";
import {particleFields,brushFields,figureFields,bubbleFields,typeArtSchema,validateExpressive} from "./expressive.mjs";
import {paintSchema,validatePaint,fieldFields,validateField} from "./art-fields.mjs";
import {isGenerativeField,generativeCost} from "./generative-forms.mjs";
import {repeatFields,artSchema,validateRepeat,validateArt,contrast} from "./creative.mjs";
import {validateTex,plotSpec,validatePlot} from "./math-visual.mjs";
import {z} from "zod";
import {scenes,validateScene} from "./scenes.mjs";
const txt=n=>z.string().trim().min(1).max(n);
const id=txt(48).regex(/^[A-Za-z0-9_-]+$/);
const refs=z.array(id).max(8).default([]);
const coord=z.number().finite().min(0).max(1600);
const tone=z.enum(["ink","muted","green","amber","red","blue","violet"]).default("ink");
const box={id,x:coord,y:coord,w:z.number().min(8).max(1600),h:z.number().min(8).max(1600),tone,refs,repairable:z.boolean().optional(),detail:z.string().max(700).optional()};
const data=z.object({label:txt(90),value:z.number().finite().nullable(),xValue:z.number().finite().optional(),direction:z.enum(["add","subtract","total"]).optional(),tone:z.enum(["ink","muted","green","amber","red","blue","violet"]).optional()}).strict();
const pct=z.number().finite().min(0).max(100),pt=z.array(pct).length(2);
const command=z.discriminatedUnion("op",[z.object({op:z.literal("M"),to:pt}).strict(),z.object({op:z.literal("L"),to:pt}).strict(),z.object({op:z.literal("Q"),control:pt,to:pt}).strict(),z.object({op:z.literal("C"),control:pt,control2:pt,to:pt}).strict(),z.object({op:z.literal("Z")}).strict()]);
const localPt=z.tuple([coord,coord]);const vectorCommand=z.discriminatedUnion("op",[z.object({op:z.literal("M"),to:localPt}).strict(),z.object({op:z.literal("L"),to:localPt}).strict(),z.object({op:z.literal("Q"),control:localPt,to:localPt}).strict(),z.object({op:z.literal("C"),control:localPt,control2:localPt,to:localPt}).strict(),z.object({op:z.literal("Z")}).strict()]);

export const elementSchema=z.discriminatedUnion("kind",[
z.object({...box,kind:z.literal("text"),lettering:typeArtSchema.optional(),text:txt(600),size:z.number().min(12).max(120).default(24),role:z.enum(["caption","body","subtitle","heading","display"]).optional(),weight:z.enum(["regular","medium","bold"]).default("medium"),align:z.enum(["left","center","right"]).default("left"),accent:z.enum(["none","underline"]).default("none")}).strict(),
z.object({...box,kind:z.literal("math"),tex:txt(1200),label:txt(180),size:z.number().min(12).max(100).default(34)}).strict(),
z.object({...box,kind:z.literal("function"),plot:plotSpec}).strict(),
z.object({...box,kind:z.literal("shape"),shape:z.enum(["rect","ellipse","diamond","trapezoid","cloud"]),fill:z.enum(["none","solid","hachure","wash"]).default("wash"),label:z.string().max(150).optional(),stroke:z.number().min(1).max(8).default(2)}).strict(),
z.object({...box,kind:z.literal("path"),points:z.array(z.array(z.number().min(0).max(100)).length(2)).min(2).max(40),arrow:z.boolean().default(false),closed:z.boolean().default(false),dashed:z.boolean().default(false),fill:z.enum(["none","wash","hachure"]).default("none")}).strict(),
z.object({...box,kind:z.literal("vector"),coordinates:z.enum(["percent","local"]).default("percent"),fillColor:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),paint:paintSchema.optional(),commands:z.array(vectorCommand).min(2).max(80),fill:z.enum(["none","solid","wash","dots","stripes"]).default("none"),stroke:z.number().min(0).max(96).default(2),strokeColor:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),strokeOpacity:z.number().min(0).max(1).default(1),strokeDash:z.array(z.number().min(1).max(80)).min(2).max(6).optional(),opacity:z.number().min(0).max(1).default(1),clip:z.enum(["none","rect","ellipse"]).default("none")}).strict(),
z.object({...box,kind:z.literal("symbol"),symbol:z.enum(["person","people","document","database","server","target","check","clock","warning","lightbulb","globe","folder","spark","magnifier"]),label:z.string().max(100).optional()}).strict(),
z.object({...box,kind:z.literal("chart"),chart:z.enum(["bar","line","horizontal","donut","partition","bridge","response"]),response:z.object({input:id,result:id,inputLabel:txt(90),resultLabel:txt(100),inputUnit:z.string().max(32),selected:z.number().finite()}).strict().optional(),unit:z.string().max(32).optional(),data:z.array(data).min(2).max(12)}).strict(),
z.object({...box,kind:z.literal("units"),count:z.number().int().min(0).max(200).nullable(),unit:txt(32),label:txt(100)}).strict(),
z.object({...box,kind:z.literal("repeat"),...repeatFields}).strict(),
z.object({...box,kind:z.literal("field"),...fieldFields}).strict(),
z.object({...box,kind:z.literal("particles"),...particleFields}).strict(),
z.object({...box,kind:z.literal("brush"),...brushFields}).strict(),
z.object({...box,kind:z.literal("figure"),...figureFields}).strict(),
z.object({...box,kind:z.literal("bubble"),...bubbleFields}).strict(),
z.object({...box,kind:z.literal("dataArt"),...dataArtFields}).strict(),
z.object({...box,kind:z.literal("sceneGroup"),...sceneArtFields}).strict(),
z.object({...box,kind:z.literal("material_surface"),...materialFields}).strict(),
z.object({...box,kind:z.literal("rig"),...rigFields}).strict(),
z.object({...box,kind:z.literal("glyphMorph"),...glyphMorphFields}).strict(),
z.object({...box,kind:z.literal("engine"),scene:z.discriminatedUnion("type",scenes.slice(1))}).strict()
]);
const move=z.object({id,x:coord,y:coord}).strict();
const pose=z.object({id,rotation:z.number().finite().min(-180).max(180).default(0),scale:z.number().finite().min(.25).max(2).default(1)}).strict();
const step=z.object({title:txt(100),note:z.string().max(500).optional(),show:z.array(id).min(1).max(64),focus:z.array(id).max(8).default([]),moves:z.array(move).max(24).default([]),poses:z.array(pose).max(24).optional()}).strict();
const source=z.object({id,label:txt(240),excerpt:z.string().max(1200).optional()}).strict();
export const compositionSchema=z.object({title:txt(140),summary:txt(650),content:contentSchema.optional(),explanation:explainSchema.optional(),language:z.enum(["en","zh","de","fr"]).default("en"),style:z.enum(["auto","sketch","clean","technical","illustrative"]).default("auto"),art:artSchema.optional(),datasets:z.array(datasetSchema).max(8).default([]),channels:z.array(channelSchema).max(32).default([]),canvas:z.object({width:z.number().int().min(600).max(1200),height:z.number().int().min(360).max(1600)}).strict(),elements:z.array(elementSchema).min(2).max(64),steps:z.array(step).max(8).default([]),sources:z.array(source).max(30).default([])}).strict();
export const editSchema=z.discriminatedUnion("op",[z.object({op:z.literal("move"),id,x:coord,y:coord}).strict(),z.object({op:z.literal("text"),id,text:txt(600)}).strict(),z.object({op:z.literal("tone"),id,tone}).strict()]);
export function validateComposition(input){
 const d=compositionSchema.parse(input);if(JSON.stringify(d).length>50000)throw Error("Composition exceeds 50,000 characters");
 for(const e of d.elements)if(e.kind==="vector"){const local=e.coordinates==="local",W=local?e.w:100,H=local?e.h:100;for(const c of e.commands)for(const k of ["to","control","control2"])if(c[k]){const [x,y]=c[k];if(x>W+1e-9||y>H+1e-9)throw Error("Vector coordinate outside declared "+e.coordinates+" box: "+e.id);if(local)c[k]=[x*100/W,y*100/H];}e.coordinates="percent";if(e.fillColor){if(e.paint||!["solid","wash"].includes(e.fill))throw Error("fillColor requires solid/wash and no simultaneous paint: "+e.id);const c=e.fillColor;e.paint={type:"linear",from:[0,0],to:[100,0],stops:[{at:0,color:c,opacity:1},{at:1,color:c,opacity:1}]};delete e.fillColor;}}
 validateArt(d.art);validateDatasets(d);validateChannels(d);validateShaderFields(d);if(d.elements.filter(e=>e.kind==="rig").length>4||d.elements.filter(e=>e.kind==="material_surface"&&e.physics).length>4||d.elements.filter(e=>e.kind==="glyphMorph").length>4)throw Error("Advanced art budget exceeded");if(d.elements.filter(e=>e.kind==="dataArt").length>4||d.elements.filter(e=>e.kind==="material_surface").length>8||d.elements.filter(e=>e.kind==="sceneGroup").reduce((n,e)=>n+e.parts.length,0)>96)throw Error("Creative scene budget exceeded");if(d.elements.filter(e=>e.kind==="repeat").reduce((n,e)=>n+(e.count??0),0)>1200)throw Error("Creative repeat budget exceeds 1200 marks");
 if(d.elements.filter(e=>e.kind==="engine"&&e.scene.type==="space"&&e.scene.sculpture).length>1)throw Error("One GPU particle sculpture per document");
 const procedural=d.elements.filter(e=>e.kind==="field"&&isGenerativeField(e.field));if(procedural.some(e=>e.motion&&["growth","wash"].includes(e.field.type)))throw Error("Growth and wash currently support static artwork only");if(procedural.length>6||procedural.reduce((n,e)=>n+generativeCost(e.field),0)>520000)throw Error("Generative artwork geometry budget exceeded");if(procedural.filter(e=>e.motion).reduce((n,e)=>n+generativeCost(e.field),0)>18000)throw Error("Animated generative geometry budget exceeded; lower density or use static art");
 if(d.elements.filter(e=>e.kind==="field"&&!isShaderField(e.field)&&!isGenerativeField(e.field)).reduce((n,e)=>n+e.lines*(e.samples+1),0)>24000)throw Error("Creative field budget exceeds 24000 samples");if(d.elements.filter(e=>e.kind==="field"&&e.motion&&!isGenerativeField(e.field)).reduce((n,e)=>n+e.lines*(e.samples+1),0)>8000)throw Error("Animated field budget exceeds 8000 samples per frame");
 if(d.elements.filter(e=>e.kind==="particles").reduce((n,e)=>n+e.count,0)>440||d.elements.filter(e=>e.kind==="brush").length>12)throw Error("Expressive art budget exceeded");
 const ids=new Map(d.elements.map(e=>[e.id,e])),sources=new Set(d.sources.map(s=>s.id));
 if(ids.size!==d.elements.length||sources.size!==d.sources.length)throw Error("Duplicate identifiers");
 const inside=(e,x=e.x,y=e.y)=>x+e.w<=d.canvas.width+.001&&y+e.h<=d.canvas.height+.001;
 for(const e of d.elements){
 if(!inside(e))throw Error("Element outside canvas: "+e.id);
 for(const r of e.refs)if(!sources.has(r))throw Error("Unknown source: "+r);
 if(e.kind==="engine"){
 if(e.w<280||e.h<220)throw Error("Engine area too small: "+e.id);
 validateScene(e.scene);
 for(const item of [e.scene,...(e.scene.nodes??[]),...(e.scene.edges??[]),...(e.scene.items??[]),...(e.scene.series??[])])for(const r of item.refs)if(!sources.has(r))throw Error("Unknown source: "+r);
 }
 validateExpressive(e);validateSceneArt(e);validateAdvanced(e);
 if(e.kind==="text"&&e.lettering?.background&&!e.lettering.fill)throw Error("Text background requires explicit lettering fill: "+e.id);
 if(e.kind==="text"&&e.lettering?.fill&&(e.lettering.background||d.art)&&contrast(e.lettering.fill,e.lettering.background??d.art.paper)<4.5)throw Error("Text "+e.id+" requires at least 4.5:1 contrast against its declared paper or explicit background. Use the canvas ink, or set both lettering.fill and lettering.background.");
 if(e.kind==="repeat")validateRepeat(e);
 if(e.kind==="field")validateField(e);
 if(e.kind==="vector"&&e.paint){validatePaint(e.paint);if(!["solid","wash"].includes(e.fill))throw Error("Gradient paint requires solid or wash vector fill");}
 if(e.kind==="math")validateTex(e.tex);
 if(e.kind==="function"){validatePlot(e.plot);if(e.w<200||e.h<140)throw Error("Function plot too small: "+e.id);}
 if(e.kind==="vector"){if(e.fill==="none"&&(e.stroke===0||e.strokeOpacity===0))throw Error("Unfilled vector must have a visible stroke");if(e.commands[0].op!=="M"||!e.commands.some(c=>["L","Q","C"].includes(c.op)))throw Error("Vector requires a move and a drawing command");let open=false;for(const c of e.commands){if(c.op==="M")open=true;else if(!open)throw Error("Vector subpath requires move");else if(c.op==="Z")open=false;}}
 if(e.kind==="units"&&(e.w<100||e.h<80))throw Error("Units too small: "+e.id);
 if(e.kind==="chart"){
 if(e.w<200||e.h<140)throw Error("Chart too small: "+e.id);
 if(new Set(e.data.map(a=>a.label)).size!==e.data.length)throw Error("Duplicate chart labels");
 if(e.chart==="response"){
  if(!e.response||e.data.some(a=>a.xValue===undefined)||e.data.some((a,i)=>i&&a.xValue<=e.data[i-1].xValue)||!e.data.some(a=>a.xValue===e.response.selected))throw Error("Response chart requires strictly ordered numeric grid samples and an exact current state");
 }else if(e.response||e.data.some(a=>a.xValue!==undefined))throw Error("Numeric response metadata belongs only to a response chart");
 if(e.chart==="bridge"){
  if(e.data.length<3||e.data.at(-1).direction!=="total"||e.data.slice(0,-1).some(a=>!["add","subtract"].includes(a.direction)))throw Error("Balance bridge requires contributions and one final total");
  if(e.data.every(a=>a.value!==null)){const sum=e.data.slice(0,-1).reduce((n,a)=>n+(a.direction==="subtract"?-a.value:a.value),0);if(Math.abs(sum-e.data.at(-1).value)>1e-8*Math.max(1,Math.abs(sum)))throw Error("Balance bridge total disagrees with signed contributions");}
 }else if(e.data.some(a=>a.direction!==undefined))throw Error("Contribution direction is only valid for balance bridge");
 if(["donut","partition"].includes(e.chart)&&(e.data.some(a=>a.value===null||a.value<0)||!e.data.some(a=>a.value>0)))throw Error("Donut requires nonnegative values and a positive total");
 }
 }
 if(d.elements.filter(e=>e.kind==="engine").length>4)throw Error("At most four engine panels per composition");
 for(const s of d.steps){
 const shown=new Set(s.show);if(shown.size!==s.show.length||s.show.some(i=>!ids.has(i))||s.focus.some(i=>!shown.has(i)))throw Error("Invalid step references");
 if(new Set(s.moves.map(m=>m.id)).size!==s.moves.length)throw Error("Duplicate step move");
 if(new Set((s.poses??[]).map(p=>p.id)).size!==(s.poses??[]).length)throw Error("Duplicate step pose");
 for(const p of s.poses??[]){const e=ids.get(p.id);if(!shown.has(p.id)||!e||!["shape","path","vector","symbol","sceneGroup","figure","rig","glyphMorph"].includes(e.kind))throw Error("Pose requires a visible native object: "+p.id);
  const pos=s.moves.find(m=>m.id===p.id)??e,r=Math.hypot(e.w,e.h)*Math.max(1,p.scale)/2;
  if(pos.x+e.w/2-r<0||pos.y+e.h/2-r<0||pos.x+e.w/2+r>d.canvas.width||pos.y+e.h/2+r>d.canvas.height)throw Error("Pose swept bounds exceed canvas: "+p.id);
 }
 for(const m of s.moves)if(!shown.has(m.id)||!inside(ids.get(m.id),m.x,m.y))throw Error("Invalid step position");
 }
 for(let i=1;i<d.steps.length;i++){const a=d.steps[i-1],b=d.steps[i];for(const e of d.elements){if(!a.show.includes(e.id)||!b.show.includes(e.id))continue;const pa=a.poses?.find(p=>p.id===e.id),pb=b.poses?.find(p=>p.id===e.id);if(!pa&&!pb)continue;const radius=Math.hypot(e.w,e.h)*Math.max(1,pa?.scale??1,pb?.scale??1)/2;
 for(const q of [a.moves.find(p=>p.id===e.id)??e,b.moves.find(p=>p.id===e.id)??e])if(q.x+e.w/2-radius<0||q.y+e.h/2-radius<0||q.x+e.w/2+radius>d.canvas.width||q.y+e.h/2+radius>d.canvas.height)throw Error("Pose transition swept bounds exceed canvas: "+e.id);
 }}
 if(d.steps.length){const shown=new Set(d.steps.flatMap(s=>s.show));if(d.elements.some(e=>!shown.has(e.id)))throw Error("Every element must appear in a story step");}
 return d;
}
export function applyEdits(input,edits=[]){
 let d=validateComposition(input);
 if(d.explanation&&edits.length)throw Error("Edit the shared explanation model and regenerate; direct mark edits would break the fact binding");
 for(const raw of edits){const e=editSchema.parse(raw),n=d.elements.find(a=>a.id===e.id);if(!n)throw Error("Unknown element: "+e.id);
 if(e.op==="move"){let dx=e.x-n.x,dy=e.y-n.y;n.x=e.x;n.y=e.y;for(const s of d.steps)for(const m of s.moves)if(m.id===n.id){m.x+=dx;m.y+=dy}}
 if(e.op==="tone")n.tone=e.tone;
 if(e.op==="text"){if(n.kind==="text")n.text=e.text;else if(n.kind==="shape"||n.kind==="symbol"||n.kind==="units")n.label=e.text;else throw Error("Element has no editable label");}
 }
 return validateComposition(d);
}
const common={tone:"ink",refs:[]};
const t=(id,x,y,w,h,text,size=24,tone="ink",weight="medium",align="left",refs=[])=>({...common,id,kind:"text",x,y,w,h,text,size,tone,weight,align,refs});
const s=(id,x,y,w,h,shape,tone,fill="wash",label)=>({...common,id,kind:"shape",x,y,w,h,shape,tone,fill,label});
const p=(id,x,y,w,h,points,tone="muted",arrow=true)=>({...common,id,kind:"path",x,y,w,h,points,tone,arrow});
const icon=(id,x,y,w,h,symbol,tone="ink",label)=>({...common,id,kind:"symbol",x,y,w,h,symbol,tone,label});
export const compositionDemo=validateComposition({
title:"From information overload to one clear decision",summary:"An illustrated example of visual reasoning. Example numbers are synthetic; click a visual element for its explanation and evidence, or play the story.",canvas:{width:900,height:620},style:"sketch",sources:[{id:"example",label:"Illustrative example, not measured performance",excerpt:"Example: a 12-item report is organized into 3 questions, leading to one review decision. No real usage or outcome is claimed."}],elements:[
t("kicker",36,19,828,34,"THE READING PROBLEM",19,"muted","bold"),t("headline",36,62,828,60,"See the signal. Keep the evidence.",40,"ink","bold"),
s("paper1",48,173,125,118,"rect","blue","wash"),s("paper2",69,151,125,118,"rect","blue","wash"),icon("report",93,168,76,78,"document","blue"),t("twelve",49,297,171,54,"12 findings",31,"blue","bold","center",["example"]),
p("into",215,218,104,38,[[0,50],[100,50]]),s("lens",326,149,245,160,"trapezoid","green","hachure"),icon("filter",401,169,90,74,"magnifier","green"),t("questions",339,251,218,52,"3 questions",30,"green","bold","center",["example"]),
p("out",577,218,102,38,[[0,50],[100,50]]),s("decision",686,163,164,138,"ellipse","amber","wash"),icon("target",735,174,66,63,"target","amber"),t("one",687,242,162,54,"1 decision",27,"amber","bold","center",["example"]),
p("down",435,316,20,65,[[50,0],[50,100]],"green"),
t("note",54,389,790,38,"Behind the picture: three questions that retain context",23,"muted","bold"),
s("q1",43,444,254,96,"rect","green","wash","What happened?"),s("q2",323,444,254,96,"rect","blue","wash","What is verified?"),s("q3",603,444,254,96,"rect","amber","wash","What remains uncertain?"),
t("end",45,564,810,40,"Fewer words ≠ fewer facts. Follow the evidence when it matters.",21,"ink","medium","center")
],steps:[
{title:"The information pile",note:"A report can contain a dozen findings without giving the reader a clear decision.",show:["kicker","headline","paper1","paper2","report","twelve"],focus:["twelve"]},
{title:"Organize meaning",note:"Group the findings into questions that preserve evidence and uncertainty.",show:["kicker","headline","paper1","paper2","report","twelve","into","lens","filter","questions","down","note","q1","q2","q3"],focus:["lens","questions"],moves:[{id:"paper1",x:38,y:183},{id:"paper2",x:59,y:161},{id:"report",x:83,y:178}]},
{title:"Make a decision",note:"Return a clear conclusion while keeping the supporting information accessible.",show:["kicker","headline","paper1","paper2","report","twelve","into","lens","filter","questions","out","decision","target","one","down","note","q1","q2","q3","end"],focus:["decision","one"]}
]});

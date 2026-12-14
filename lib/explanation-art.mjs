import {resolveSceneLinks} from "./scene-links.mjs";
import {lowerTravel} from "./beat-travel.mjs";
// Author-created vector illustrations are explanatory sketches, not measurements.
// Semantic text and quantitative marks remain independently compiled.
import {inferredGoal} from "./presentation-intent.mjs";
import {z} from "zod";
import {artSchema,validateArt,contrast,mixColor} from "./creative.mjs";
import {scenePartSchema,validateSceneArt} from "./scene-art.mjs";
import {sceneAuthorWirePart,lowerSceneParts} from "./scene-authoring.mjs";
const calloutSchema=z.object({part:z.string().regex(/^[A-Za-z0-9_-]{1,48}$/),quote:z.string().trim().min(1).max(48),box:z.array(z.number().finite().min(0).max(100)).length(4).describe("Local [x,y,w,h] percentages; leave room.")}).strict();
const callouts=z.array(calloutSchema).max(3).default([]).describe("Short verbatim source labels; no invented values.");
// Author-supplied geometric assertions, not inferred source meaning.
const placement=z.object({a:z.string().max(48),b:z.string().max(48),relation:z.enum(["left","right","above","below","inside","separate"]),quote:z.string().trim().min(1).max(120)}).strict();
const placements=z.array(placement).max(12).default([]);
export function validatePlacements(a,src){
 const byId=new Map(a.parts.map(p=>[p.id,p]));
 for(const c of a.placements){
  const A=byId.get(c.a),B=byId.get(c.b);
  if(!A||!B||A===B||!src.excerpt.includes(c.quote))throw Error("Explain: placement requires distinct existing parts and an exact source quote");
  // Conservative authored bounding boxes; no claim about arbitrary path interiors.
  const left=A.x+A.w+1<=B.x,right=B.x+B.w+1<=A.x,above=A.y+A.h+1<=B.y,below=B.y+B.h+1<=A.y;
  const inside=A.x>=B.x+1&&A.y>=B.y+1&&A.x+A.w<=B.x+B.w-1&&A.y+A.h<=B.y+B.h-1;
  if(!({left,right,above,below,inside,separate:left||right||above||below})[c.relation])throw Error("Explain: placement "+c.a+" "+c.relation+" "+c.b+" failed; leave at least 1% scene clearance");
 }
}
export const illustrationSchema=z.object({
 source:z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,39}$/),
 subject:z.string().trim().min(1).max(80),
 parts:z.array(scenePartSchema).min(1).max(32),callouts,placements
}).strict();
export const compactIllustrationSchema=z.object({
 source:illustrationSchema.shape.source.describe("Existing source ID, e.g. s1."),
 subject:illustrationSchema.shape.subject.describe("Exact phrase from the corresponding fact."),
 parts:z.array(sceneAuthorWirePart).min(1).max(32),callouts,placements
}).strict();
// Convert only the public authoring payload. Stored explanation models are
// canonical and recompile directly through the existing domain validator.
export function lowerExplanationArt(input){
 const raw=resolveSceneLinks(input);
 if(raw.illustrations?.reduce((n,a)=>n+a.parts.length,0)>96)throw Error("Explain: total illustration budget is 96 scene parts");
 const bind=v=>{
  if(v.source!==undefined)return v;
  if(raw.sources?.length!==1)throw Error("Explain: scenario source is required with multiple sources");
  return {...v,source:raw.sources[0].id};
 };
 // An entire equation as a label silently prevents source matching.
 if(raw.scenario?.formulas.some(f=>/[=＝]/u.test(f.label))){
  throw Error("Explain: formula label must be only the original result name before =. Use exact source variable names for input labels, preserve original units, and put translations in display. Example: for Z = X × Y use labels X, Y and Z.");
 }
 const scenario=raw.scenario?{...raw.scenario,inputs:raw.scenario.inputs.map(bind),formulas:raw.scenario.formulas.map(bind)}:undefined;
 return {...raw,...(raw.travel?{travel:lowerTravel(raw)}:{}),layoutRevision:2,takeaway:raw.takeaway===undefined?raw.facts?.[0]?.id:raw.takeaway,goal:inferredGoal(raw),...(scenario?{scenario}:{}),...(raw.illustrations?{illustrations:raw.illustrations.map(a=>({...a,parts:lowerSceneParts(a.parts)}))}:{})};
}
// Only semantic palette tones may be adjusted for readable contrast.
// The artist's actual geometry colors, paper, ink, facts and composition are
// unchanged. Every adjustment is returned in a deterministic receipt.
export function prepareExplanationArt(raw,mode){
 const art=structuredClone(raw??defaultArt(mode)),adjustments=[];
 if(contrast(art.paper,art.ink)<4.5)throw Error("Canvas paper "+art.paper+" / ink "+art.ink+" contrast "+contrast(art.paper,art.ink).toFixed(2)+":1; choose ink with at least 4.5:1 contrast. Keep the authored scene colors.");
 for(const [key,color] of Object.entries(art.palette??{})){
  if(contrast(art.paper,color)>=4.5)continue;
  let best=null;
  for(const target of ["#000000","#FFFFFF"]){
   if(contrast(art.paper,target)<4.5)continue;
   let lo=0,hi=1;
   for(let i=0;i<20;i++){const mid=(lo+hi)/2;if(contrast(art.paper,mixColor(color,target,mid))>=4.5)hi=mid;else lo=mid;}
   const value=mixColor(color,target,hi);
   if(contrast(art.paper,value)>=4.5&&(!best||hi<best.t))best={value,t:hi};
  }
  if(!best)throw Error("Cannot find readable tone "+key);
  art.palette[key]=best.value;
  adjustments.push({tone:key,requested:color,rendered:best.value,before:contrast(art.paper,color),after:contrast(art.paper,best.value)});
 }
 validateArt(art);return {art,adjustments};
}
export const explanationArtSchema=artSchema;
export function illustrationMap(m){
 const out=new Map(),key=s=>s.normalize("NFC").toLowerCase().trim();
 if(m.illustrations.reduce((n,a)=>n+a.parts.length,0)>96)throw Error("Explain: total illustration budget is 96 scene parts");
 for(const a of m.illustrations){
  const src=m.sources.find(s=>s.id===a.source);
  if(!src||!key(src.excerpt).includes(key(a.subject)))throw Error("Explain: illustration subject must be an exact phrase in its supplied source");
  if(out.has(key(a.subject)))throw Error("Explain: duplicate illustration subject");
  validateSceneArt({kind:"sceneGroup",w:180,h:140,parts:a.parts});
  validatePlacements(a,src);
  for(const [i,c] of a.callouts.entries()){
   if(!a.parts.some(p=>p.id===c.part))throw Error("Explain: callout must name an existing part: "+c.part);
   if(!src.excerpt.includes(c.quote))throw Error("Explain: callout must be a verbatim source phrase: "+c.quote);
   const [x,y,w,h]=c.box;if(w<=0||h<=0||x+w>100||y+h>100)throw Error("Explain: callout box outside illustration");
   for(const d of a.callouts.slice(0,i)){const [X,Y,W,H]=d.box;if(Math.min(x+w,X+W)>Math.max(x,X)&&Math.min(y+h,Y+H)>Math.max(y,Y))throw Error("Explain: callout boxes overlap");}
  }
  out.set(key(a.subject),a);
 }
 return out;
}
export const artKey=s=>s.normalize("NFC").toLowerCase().trim();
export const defaultArt=mode=>({
 paper:mode==="brief"?"#FAF6ED":mode==="story"?"#F3F5F0":"#F3F7FA",
 ink:mode==="brief"?"#202A30":mode==="story"?"#19372D":"#173247",
 font:"system",texture:"none",
 palette:mode==="brief"?{green:"#17634D",blue:"#315C84",amber:"#87501E",muted:"#59616A",violet:"#6A438D",red:"#A13642"}:mode==="story"?{green:"#17634D",blue:"#345D80",amber:"#87501E",muted:"#4D6259"}:{green:"#14634F",blue:"#285E9D",amber:"#80501D",muted:"#4E6471"}
});
export const artSourceDetail={en:"Schematic interpretation of the cited subject; the source does not establish depicted geometry, scale or exact appearance.",zh:"对引用主题的示意表达；来源并不证实插图中的几何形状、比例或真实外观。",de:"Schematische Darstellung des zitierten Themas; die Quelle belegt weder Geometrie noch Massstab oder genaues Aussehen.",fr:"Interprétation schématique du sujet cité ; la source ne vérifie ni la géométrie, ni l’échelle, ni l’apparence exacte."};
export const artNotice={
 en:"Illustrations are schematic, not measured depictions.",
 zh:"插图为示意表达，并非实测图像。",
 de:"Schematische Illustrationen, keine Messdarstellungen.",
 fr:"Illustrations schématiques, non mesurées."
};

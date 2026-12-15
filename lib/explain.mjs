import {compactIllustrationSchema,illustrationSchema,explanationArtSchema,illustrationMap,artKey,prepareExplanationArt,artNotice,artSourceDetail} from "./explanation-art.mjs";
import {travelSchema,travelWireSchema,travelScene} from "./beat-travel.mjs";
import {responseSamples} from "./response-curve.mjs";
import {qualifiedSentence,relationContext,preserveSourceLimits,explicitPartitionBasis,explicitMissing} from "./source-context.mjs";
import {reviewSourceEquations} from "./source-equations.mjs";
// Content-first fast path. Host supplies authorized excerpts and an explicit
// semantic model; the compiler never calls an LLM, fetches sources or infers facts.
import {z} from "zod";
const id=z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,39}$/),str=n=>z.string().trim().min(1).max(n),num=z.number().finite().min(-1e12).max(1e12);
const source=z.object({id,label:str(100),excerpt:str(1200)}).strict();
const fact=z.object({id,source:id,quote:str(240).optional(),display:str(240).optional().describe("Translated quote.")}).strict();
const metric=z.object({id,label:str(45),value:num.nullable(),unit:str(24),source:id,quote:str(240).optional()}).strict();
const partition=z.object({total:num.positive(),unit:str(24),source:id,quote:str(240),parts:z.array(id).min(2).max(8)}).strict();
const relation=z.object({from:str(42).describe("Exact phrase"),to:str(42).describe("Exact phrase"),source:id,quote:str(240).describe("Exact sentence containing both phrases in order.")}).strict();
const input=z.object({id,label:str(45),display:str(45).optional(),min:num,max:num,step:z.number().positive().finite(),initial:num,unit:str(24),source:id}).strict();
const formula=z.object({id,label:str(45),display:str(45).optional(),op:z.enum(["add","subtract","multiply","divide","percent","min","max"]),a:z.union([id,num]).describe("Earlier ID or additive constant"),b:z.union([id,num]).describe("Earlier ID or additive constant"),unit:str(24),source:id}).strict();
const scenario=z.object({inputs:z.array(input).min(1).max(4),formulas:z.array(formula).min(1).max(8),results:z.array(id).min(1).max(3),checks:z.array(z.object({inputs:z.record(id,num),expected:z.record(id,num.nullable())}).strict()).min(2).max(12).describe("Initial + change per input. All results.")}).strict();
import {figureFirst} from "./figure-first.mjs";
export const explainSchema=z.object({
 question:str(140),goal:z.enum(["overview","process","explore"]),status:z.enum(["supplied","illustrative","scenario"]).default("supplied"),language:z.enum(["en","zh","de","fr"]).default("en"),mode:z.enum(["auto","brief","story","explorer"]).default("auto"),
 sources:z.array(source).min(1).max(16),facts:z.array(fact).min(1).max(10).describe("Verbatim essentials and limits."),takeaway:id.describe("Fact ID."),
 partition:partition.optional().describe("Exclusive, exhaustive metric IDs."),metrics:z.array(metric).max(8).default([]),relations:z.array(relation).max(6).default([]),scenario:scenario.optional(),
 art:explanationArtSchema.optional(),
 illustrations:z.array(illustrationSchema).max(6).default([]).describe("Schematic vector scenes for source subjects."),
 beats:z.array(id).min(2).max(6).optional().describe("Ordered fact IDs. No relations."),
 travel:travelSchema,countArrivals:z.string().min(1).max(48).optional(),layoutRevision:z.literal(2).optional(),
 voice:z.enum(["device","silent"]).default("device")
}).strict();
// The full explainSchema remains authoritative; only the public wire envelope
// substitutes compact scene descriptions for nested geometry schemas.
export const explainWireSchema=explainSchema.omit({layoutRevision:true}).extend({
 restOn:z.record(z.string(),z.string()).optional(),follow:z.record(z.string(),z.string()).optional(),
 travel:travelWireSchema,goal:explainSchema.shape.goal.optional(),
 takeaway:explainSchema.shape.takeaway.optional().describe("First fact by default."),
 illustrations:z.array(compactIllustrationSchema).max(6).default([]),
 scenario:scenario.extend({inputs:z.array(input.extend({source:id.optional()})).min(1).max(4),formulas:z.array(formula.extend({source:id.optional()})).min(1).max(8)}).optional()
});
const fail=m=>{throw Error("Explain: "+m)};
const uniq=(xs,what)=>{if(new Set(xs).size!==xs.length)fail("duplicate "+what)};
const labels={
 en:{given:"Supplied evidence",assumptions:"Assumptions / limits",result:"Result",inputs:"Inputs",calculation:"Calculation",noVoice:"Captions available",supplied:"Supplied information · not independently verified",illustrative:"Illustrative example",scenario:"Scenario · assumptions, not observed results"},
 zh:{given:"原文依据",assumptions:"假设与限制",result:"结果",inputs:"当前输入",calculation:"计算关系",noVoice:"提供字幕",supplied:"依据所提供的内容 · 未独立核实",illustrative:"示例数据",scenario:"假设情景 · 非观测结果"},
 de:{given:"Gegebene Belege",assumptions:"Annahmen / Grenzen",result:"Ergebnis",inputs:"Eingaben",calculation:"Berechnung",noVoice:"Untertitel verfügbar",supplied:"Bereitgestellte Angaben · nicht unabhängig geprüft",illustrative:"Illustratives Beispiel",scenario:"Szenario · keine Beobachtung"},
 fr:{given:"Éléments fournis",assumptions:"Hypothèses / limites",result:"Résultat",inputs:"Entrées",calculation:"Calcul",noVoice:"Sous-titres disponibles",supplied:"Informations fournies · non vérifiées",illustrative:"Exemple illustratif",scenario:"Scénario · non observé"}
};
const ops={add:"+",subtract:"−",multiply:"×",divide:"÷",percent:"%",min:"min",max:"max"};
const fmt=(n,lang)=>n===null?"—":Number(n.toFixed(4)).toLocaleString(lang,{maximumFractionDigits:6});
const numericTokens=s=>Array.from(s.matchAll(/[+−-]?(?:\d{1,3}(?:[ ,’']\d{3})+|\d+)(?:\.\d+)?/g),m=>Number(m[0].replace(/[ ,’']/g,"").replace("−","-")));
const hasNumber=(s,n)=>numericTokens(s).some(v=>v===n);
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const sameExplanation=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function compileExplanation(raw,{evaluate}){
 const m=explainSchema.parse(raw),L=labels[m.language],illustrations=illustrationMap(m),src=new Map(m.sources.map(s=>[s.id,s]));
 const mode=m.mode==="auto"?({overview:"brief",process:"story",explore:"explorer"})[m.goal]:m.mode;
 const renderedArt=prepareExplanationArt(m.art,mode);
 if(mode==="explorer"&&!m.scenario||mode!=="explorer"&&m.scenario)fail("scenario is required only for Explorer");
 if(m.beats&&(mode!=="story"||m.relations.length||m.beats.some(k=>!m.facts.some(x=>x.id===k))||new Set(m.beats).size!==m.beats.length))fail("Story beats require distinct existing fact IDs and cannot be combined with relations");
 if(mode==="story"&&m.relations.length<1&&!m.beats)fail("Story requires sourced relations or ordered fact IDs in beats");
 if(mode==="explorer"&&m.relations.length)fail("Quick Explorer cannot also include relation views; use an advanced composition");
 if(mode==="story"&&m.metrics.length)fail("Story quick path currently supports sourced relations, not quantitative time series; use advanced Story for that");
 uniq(m.sources.map(s=>s.id),"source");uniq(m.facts.map(x=>x.id),"fact ID");uniq([...m.metrics,...(m.scenario?.inputs??[]),...(m.scenario?.formulas??[])].map(x=>x.id),"numeric semantic ID");
 const excerpt=(s,q)=>{const a=src.get(s);if(!a)fail("unknown source "+s);if(q!==undefined&&!a.excerpt.includes(q))fail("quote not present in "+s);return q??a.excerpt};
 const f=new Map(m.facts.map(x=>{
  const original=excerpt(x.source,x.quote);
  return [x.id,{...x,original,text:x.display??original}];
 }));
 if([...f.values()].some(x=>x.original.length>240))fail("fact quote must be <=240 characters; select a verbatim excerpt");
 if(!f.has(m.takeaway))fail("takeaway must reference a fact");
 const metrics=new Map(m.metrics.map(x=>{
  const q=excerpt(x.source,x.quote);
  if(x.value===null){if(!explicitMissing(q))fail("missing metric "+x.id+" requires explicit missing-data wording in the supplied quote");return [x.id,x];}
  if(!hasNumber(q,x.value))fail("metric "+x.id+" value absent from source excerpt");
  if(numericTokens(q)[0]!==x.value){
   const pattern=String(x.value).replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),label=x.label.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
   const adjacent=new RegExp("(?:^|[^\\d.])"+pattern+"\\s+"+label+"(?=$|[^\\p{L}\\p{N}])","iu");
   if(!adjacent.test(q)||numericTokens(q).filter(n=>n===x.value).length!==1)fail("metric "+x.id+" must use an exact excerpt whose first number is its value, or whose value directly precedes its exact label; narrow the quote to avoid ambiguous extraction");
  }return [x.id,x]
 }));
 const fold=t=>t.replace(/[A-Z]/g,c=>c.toLowerCase()),nodesByPhrase=new Map(),nodesById=new Map();
 const node=(phrase,source)=>{const key=fold(phrase);if(!nodesByPhrase.has(key)){const n={id:"node_"+nodesByPhrase.size,text:phrase,source};nodesByPhrase.set(key,n);nodesById.set(n.id,n);}return nodesByPhrase.get(key).id;};
 const links=m.relations.map(r=>{const q=relationContext(excerpt(r.source),excerpt(r.source,r.quote)),from=r.from,to=r.to,start=fold(q).indexOf(fold(from)),end=fold(q).indexOf(fold(to),start+from.length);
  if(fold(from)===fold(to)||start<0||end<0)fail("relation source must contain different from/to phrases in order");
  const between=q.slice(start+from.length,end).trim();if(!between)fail("relation requires an explicit predicate between its endpoint phrases");
  const label=between.replace(/\s+(?:the|a|an)$/i,"").trim();
  if(!label||label.length>70)fail("choose short endpoint phrases with a concise source predicate");
  const qualified=qualifiedSentence(q);
  return {...r,quote:q,from:node(from,r.source),to:node(to,r.source),label,qualified};
 });
 uniq(links.map(r=>r.from+"|"+r.to+"|"+r.label),"relation");
 let partitionBasis=null;
 if(m.partition){
  const p=m.partition,q=excerpt(p.source,p.quote);
  if(mode!=="brief"||m.relations.length)fail("partition applies only to a quantitative Brief");
  uniq(p.parts,"partition part");
  if(numericTokens(q)[0]!==p.total||p.parts.some(k=>!metrics.has(k)||metrics.get(k).value===null||metrics.get(k).value<0||metrics.get(k).unit!==p.unit)||Math.abs(p.parts.reduce((sum,k)=>sum+metrics.get(k).value,0)-p.total)>1e-8*Math.max(1,p.total))fail("partition requires an explicit sourced total and nonnegative same-unit parts that sum exactly to it");
  partitionBasis=explicitPartitionBasis(excerpt(p.source));
 }
 const moving=travelScene(m,mode);
 if(m.countArrivals&&!Object.hasOwn(m.travel??{},m.countArrivals))fail("countArrivals requires a moving travel part ID");
 const equationReport=reviewSourceEquations(m);
 const W=720, elements=[],steps=[],refs=(...ids)=>[...new Set(ids)],idOf=x=>"f_"+x;
 const put=(e)=>{elements.push(e);return e.id};
 const text=(id,x,y,w,h,t,size=26,sourceIds=[],tone="ink",weight="medium",align="left")=>put({id,kind:"text",x,y,w,h,text:t,size,refs:sourceIds,tone,weight,align});
 const factText=(a,id,x,y,w,h,size=25,tone="ink",weight="medium")=>text(id,x,y,w,h,a.text,size,[a.source],tone,weight);
 // Canvas layout is content-structure driven, never topic-specific. The headline
 // is the same sourced fact used everywhere, not an independently authored title.
 const chars=t=>Array.from(t).reduce((n,c)=>n+(/[\u2e80-\uffff]/u.test(c)?2:1),0),height=(t,w,size)=>Math.max(size*1.4,Math.ceil(chars(t)/Math.max(1,Math.floor(w/(size*.58))))*size*1.32+10);
 const usedArt=new Set(),findArt=(phrase,source)=>{const a=illustrations.get(artKey(phrase));return a&&a.source===source?a:null;};
 const calloutIds=new Map();
 const scene=(a,id,x,y,w,h)=>{
  usedArt.add(artKey(a.subject));put({id,kind:"sceneGroup",label:a.subject,x,y,w,h,parts:a.parts,refs:[a.source],detail:artSourceDetail[m.language]});
  const ids=[];a.callouts.forEach((c,i)=>{
   const [u,v,s,t]=c.box,bw=w*s/100,bh=h*t/100,fs=Math.min(18,Math.floor((bw-8)/(chars(c.quote)*.61)),Math.floor(bh/1.3));
   if(bw<48||fs<14)fail("callout needs more room: "+c.quote+"; use a shorter exact phrase or a larger label box");
   const p=a.parts.find(p=>p.id===c.part),cx=x+w*(u+s/2)/100,cy=y+h*(v+t/2)/100,mx=x+w*(p.x+p.w/2)/100,my=y+h*(p.y+p.h/2)/100;
   const rx=w*p.w/200,ry=h*p.h/200,dx=cx-mx,dy=cy-my;
   // Stop at the visible outer boundary of a simple shape, not its centre.
   // Paths/actors do not necessarily occupy their boxes; their centre remains
   // an approximate authored anchor, never a certified visible pixel.
   const d=p.kind==="rect"?Math.max(Math.abs(dx)/rx,Math.abs(dy)/ry):p.kind==="ellipse"?Math.hypot(dx/rx,dy/ry):0;
   const k=d>1?1/d:0,px=mx+dx*k,py=my+dy*k;
   // A leader is an association, not a causal arrow. Suppress it when the
   // label overlaps the part; otherwise connect the declared part anchor.
   if(!(u<p.x+p.w&&u+s>p.x&&v<p.y+p.h&&v+t>p.y)){
    const lx=Math.min(cx,px),ly=Math.min(cy,py),lw=Math.max(8,Math.abs(cx-px)),lh=Math.max(8,Math.abs(cy-py));
    ids.push(put({id:id+"_leader_"+i,kind:"path",x:lx,y:ly,w:lw,h:lh,points:[[(px-lx)/lw*100,(py-ly)/lh*100],[(cx-lx)/lw*100,(cy-ly)/lh*100]],arrow:false,tone:"muted",refs:[a.source]}));
   }
   ids.push(put({id:id+"_label_"+i,kind:"text",x:x+w*u/100,y:y+h*v/100,w:bw,h:bh,text:c.quote,size:fs,align:"center",weight:"medium",refs:[a.source],lettering:{fill:renderedArt.art.ink,background:renderedArt.art.paper},detail:artSourceDetail[m.language]+" · "+p.id}));
  });calloutIds.set(id,ids);return id;
 };
 const headline=f.get(m.takeaway),headH=Math.ceil(Math.max(height(headline.text,656,37),...(mode==="story"?[...links.map(r=>height(r.quote,656,37)),...(m.beats??[]).map(k=>height(f.get(k).text,656,37))]:[])));
 const questionH=Math.ceil(height(m.question,656,24));text("question",32,18,656,questionH,m.question,24,[],"muted");
 text("status",32,24+questionH,656,36,L[mode==="explorer"?"scenario":m.status],22,[],"muted");
 const headlineY=70+questionH;factText(headline,"takeaway",32,headlineY,656,headH,37,"ink","bold");
 let y=headlineY+headH+18,explorer,story;
 // Explicitly distinguish original conceptual art from empirical evidence.
 if(illustrations.size){const h=Math.ceil(height(artNotice[m.language],656,20));text("art_notice",32,y,656,h,artNotice[m.language],20,[],"muted");y+=h+8;}
 const notice=illustrations.size?["art_notice"]:[];
 if(mode!=="story"&&illustrations.size){
  const a=[...illustrations.values()];
  // At most two contrasting grounded subjects in a quick still. No size-based data claim.
  if(a.length>2)fail("Quick Brief/Explorer accepts at most two conceptual illustrations; use advanced composition for larger artwork");
  const w=a.length===1?656:306,x=32,h=a.length===1?250:190;
  const visibleCaption=v=>!(v.source===headline.source&&v.subject.trim().replace(/[.。;；]$/u,"")===headline.text.trim().replace(/[.。;；]$/u,""));
  a.forEach((v,i)=>{scene(v,"illustration_"+i,x+i*350,y,w,h);if(visibleCaption(v)){const th=Math.ceil(height(v.subject,w,24));text("illustration_label_"+i,x+i*350,y+h+4,w,th,v.subject,24,[v.source],"ink","medium","center");}});
  y+=h+Math.max(0,...a.filter(visibleCaption).map(v=>Math.ceil(height(v.subject,w,24))))+20;
 }
 const other=[...f.values()].filter(x=>x.id!==m.takeaway);
 // Restore explicitly supplied limitations that the author did not select.
 // Retain actual full sentences, not inferred paraphrases. Long works should
 // use the advanced tool rather than hiding limits to fit a quick canvas.
 const covered=[...f.values()].map(v=>v.original).concat(links.map(r=>r.quote));
 const restored=preserveSourceLimits(m.sources,covered);
 for(const [i,limit] of restored.entries())other.push({id:"source_limit_"+i,...limit});
 const visualReport={art:{authoredPalette:!!m.art,subjects:[...illustrations.values()].map(a=>a.subject),scope:"Source references anchor illustration subjects, not depicted geometry or measured values",callouts:[...illustrations.values()].reduce((n,a)=>n+a.callouts.length,0),placementChecks:[...illustrations.values()].reduce((n,a)=>n+a.placements.length,0),placementScope:"Author-declared box clearance only; not visual truth.",paletteAdjustments:renderedArt.adjustments},restoredSourceLimits:restored,partition:m.partition?(partitionBasis?{status:"explicit-basis",quote:partitionBasis}:{status:"comparison-only",reason:"No explicit non-overlap declaration in supplied total source"}):null};
 // A visibly printed, verbatim illustration caption already delivers that
 // exact fact. Do not repeat it as a paragraph. Source/claim model is untouched.
 const captionKey=(source,text)=>JSON.stringify([source,text.trim().replace(/[.。;；]$/u,"")]);
 const captioned=new Set(mode==="story"?[]:[...illustrations.values()].map(a=>captionKey(a.source,a.subject)));
 const appendFacts=(items)=>{const printed=[];for(const a of items){if(captioned.has(captionKey(a.source,a.text)))continue;
  // Only suppress a strict substring when the full same-source clause is
  // independently visible in this still. Keep the complete qualification.
  if(mode!=="story"&&[headline,...items].some(b=>b.source===a.source&&b.text.length>a.text.length&&b.text.includes(a.text)))continue;const h=Math.ceil(height(a.text,656,28));factText(a,idOf(a.id),32,y,656,h,28);printed.push(idOf(a.id));y+=h+12;}return printed;};
 if(mode==="explorer"){
  const verificationLabels={en:["Equation matches submitted text · source not verified","Equation transcription not verified"],zh:["公式与提交文本一致 · 未核实原文","公式转录尚未独立核对"],de:["Gleichung abgeglichen · Quelle nicht geprüft","Gleichungsübertragung nicht geprüft"],fr:["Équation concordante · source non vérifiée","Transcription non vérifiée"]};
  const verification=verificationLabels[m.language][equationReport.status==="matched"?0:1];
  const verificationH=Math.ceil(height(verification,656,24));text("equation_verification",32,y,656,verificationH,verification,24,[],equationReport.status==="matched"?"green":"amber","medium");y+=verificationH+10;
  // Only project display text after the source expression has been verified.
  const localize=v=>v.display?{...v,label:v.display}:v;
  const s={...m.scenario,inputs:m.scenario.inputs.map(localize),formulas:m.scenario.formulas.map(localize)},known=new Set(),vars=[],formulas=[],valuesById=new Map(metrics);
  if([...metrics.values()].some(v=>v.value===null))fail("missing metrics are not numeric constants; use a Brief to show missing observations");
  for(const v of s.inputs){const q=excerpt(v.source);if(![v.min,v.max,v.initial].every(n=>hasNumber(q,n)))fail("input "+v.id+" range/initial must be present in supplied excerpt");if(v.min>=v.max||v.initial<v.min||v.initial>v.max||v.step>v.max-v.min||[v.initial,v.max].some(n=>Math.abs((n-v.min)/v.step-Math.round((n-v.min)/v.step))>1e-7))fail("invalid input range/grid "+v.id);vars.push({id:v.id,label:v.label,min:v.min,max:v.max,step:v.step,initial:v.initial,unit:v.unit});known.add(v.id);valuesById.set(v.id,v)}
  const operand=(k,a)=>{if(typeof k==="number"){if(!["add","subtract","min","max"].includes(a.op))fail("numeric literals require add/subtract/min/max; use a typed metric for other operations");if(!hasNumber(excerpt(a.source),k))fail("literal "+k+" absent from formula source");return {kind:"value",value:k};}return metrics.has(k)?{kind:"value",value:metrics.get(k).value}:known.has(k)?{kind:"variable",id:k}:fail("formula references unknown or later value "+k+"; define fixed quantities in metrics, or use a source-backed numeric literal for additive formulas");};
  for(const a of s.formulas){excerpt(a.source);const x=operand(a.a,a),b=operand(a.b,a),ua=typeof a.a==="number"?a.unit:valuesById.get(a.a).unit,ub=typeof a.b==="number"?a.unit:valuesById.get(a.b).unit;
   if(["add","subtract","min","max"].includes(a.op)&&(ua!==ub||a.unit!==ua))fail("incompatible units in "+a.id);
   if(a.op==="percent"&&(ua!==ub||a.unit!=="%"))fail("percent requires like units and % output");
   formulas.push({id:a.id,label:a.label,op:a.op,a:x,b,unit:a.unit,decimals:4});known.add(a.id);valuesById.set(a.id,a)}
  uniq(s.results,"result");if(s.results.some(k=>!formulas.some(f=>f.id===k)))fail("results must be derived formula IDs");
  const bindings=[],model={variables:vars,formulas,bindings,assumptions:other.map(x=>x.text)};
  const initial=evaluate(model),first=s.checks[0],seen=new Set();
  if(vars.some(v=>first.inputs[v.id]!==v.initial))fail("first check must match initial inputs");
  for(const c of s.checks){if(Object.keys(c.inputs).length!==vars.length||vars.some(v=>!Object.hasOwn(c.inputs,v.id)||Math.abs((c.inputs[v.id]-v.min)/v.step-Math.round((c.inputs[v.id]-v.min)/v.step))>1e-7))fail("check must specify every on-grid input");const key=JSON.stringify(vars.map(v=>c.inputs[v.id]));if(seen.has(key))fail("duplicate check inputs");seen.add(key);
   const a=evaluate(model,c.inputs);if(Object.keys(c.expected).length!==s.results.length||s.results.some(k=>!Object.hasOwn(c.expected,k)||c.expected[k]!==a[k]&&!(typeof c.expected[k]==="number"&&typeof a[k]==="number"&&Math.abs(c.expected[k]-a[k])<1e-8)))fail("expected result disagrees with formula");}
  if(vars.some(v=>!s.checks.some(c=>c.inputs[v.id]!==v.initial)))fail("each input requires an alternative check");
  const allIds=[...vars.map(v=>v.id),...s.results];uniq([...valuesById.values()].map(v=>v.label),"value label");
  // Units and labels are authored once. The compiler creates every binding,
  // not a second model maintained by the Agent.
  const compactPair=m.layoutRevision===2&&vars.length===2&&vars.every(v=>chars(v.label+v.unit)<=13&&Math.max(String(v.min).length,String(v.max).length)<=7);
  const addLabel=(k,i,result)=>{const v=valuesById.get(k),name="v_"+k,prefix=v.label+": ",suffix=" "+v.unit,size=result?37:28;
   const h=Math.max(result?60:44,Math.ceil(height(prefix+"−9,999,999.9999"+suffix,656,size)));
   const paired=compactPair&&!result;
   text(name,paired?32+i*336:32,y,paired?320:656,paired?88:h,prefix+fmt(initial[k],m.language)+suffix,size,[v.source],result?"green":"ink",result?"bold":"medium");
   bindings.push({element:name,field:"text",value:k,prefix,suffix});if(!paired||i===1)y+=paired?98:h+10;};
  s.results.forEach((k,i)=>addLabel(k,i,true));vars.forEach((v,i)=>addLabel(v.id,i,false));
  // A generated expression has no independently authored plus/minus sign.
  const operandText=(k,a)=>typeof k==="number"?fmt(k,m.language)+" "+a.unit:valuesById.get(k).label;
  const formulaText=a=>a.label+" = "+(a.op==="min"||a.op==="max"?ops[a.op]+"("+operandText(a.a,a)+", "+operandText(a.b,a)+")":a.op==="percent"?operandText(a.a,a)+" ÷ "+operandText(a.b,a)+" × 100":operandText(a.a,a)+" "+ops[a.op]+" "+operandText(a.b,a));
  for(const a of s.formulas){const t=formulaText(a);
   if(m.layoutRevision===2&&headline.source===a.source&&headline.text.trim().replace(/[.。]$/u,"")===t)continue;
   const h=Math.max(40,Math.ceil(t.length/48)*30+8);text("formula_"+a.id,32,y,656,h,t,23,[a.source],"muted");y+=h+8;}
  // A chart is useful only when comparing the same unit. Its categories and
  // values come from the same IDs as the text, for every interactive state.
  const chartIds=[...metrics.keys(),...allIds],groups=new Map();
  const byFormula=new Map(s.formulas.map(f=>[f.id,f])),terms=[];
  const collect=(k,sign,unit)=>{if(terms.length>6)return false;const f=byFormula.get(k);
   if(f){return f.unit===unit&&["add","subtract"].includes(f.op)&&collect(f.a,sign,unit)&&collect(f.b,f.op==="subtract"?-sign:sign,unit);}
   const v=typeof k==="number"?{label:fmt(k,m.language)+" "+unit,unit,value:k}:valuesById.get(k);
   if(!v||v.unit!==unit)return false;
   terms.push({key:k,label:v.label,value:typeof k==="number"?k:metrics.has(k)?metrics.get(k).value:initial[k],sign});return true;
  };
  const root=s.results.length===1?byFormula.get(s.results[0]):null;
  const bridge=equationReport.status==="matched"&&root&&collect(root.id,1,root.unit)&&terms.length>=2&&terms.length<=6&&new Set(terms.map(t=>t.label)).size===terms.length&&!terms.some(t=>t.label===root.label);
  if(bridge){
   const heading={en:"Arithmetic contributions",zh:"公式中的增减项",de:"Rechenbeiträge",fr:"Contributions au calcul"}[m.language];text("bridge_heading",32,y,656,36,heading,24,[],"muted");y+=42;
   const h=90+(terms.length+1)*65;
   put({id:"comparison",kind:"chart",chart:"bridge",x:32,y,w:656,h,unit:root.unit,data:[...terms.map(t=>({label:t.label,value:t.value,direction:t.sign>0?"add":"subtract",tone:t.sign>0?"blue":"amber"})),{label:root.label,value:initial[root.id],direction:"total",tone:"green"}]});
   terms.forEach((t,index)=>{if(typeof t.key==="string"&&!metrics.has(t.key))bindings.push({element:"comparison",field:"chartValue",index,value:t.key})});
   bindings.push({element:"comparison",field:"chartValue",index:terms.length,value:root.id});
   y+=h+18;
  }
  for(const k of chartIds){const v=valuesById.get(k);if(!groups.has(v.unit))groups.set(v.unit,[]);groups.get(v.unit).push(k);}
  const group=[...groups.values()].sort((a,b)=>b.length-a.length)[0]??[];
  for(const v of metrics.values())if(bridge?!terms.some(t=>t.key===v.id):equationReport.status==="matched"&&s.results.length===1||group.length<2||!group.slice(0,8).includes(v.id)){text("constant_"+v.id,32,y,656,46,v.label+": "+fmt(v.value,m.language)+" "+v.unit,27,[v.source]);y+=52;}
  const depends=(id,target)=>id===target||!!(byFormula.has(id)&&[byFormula.get(id).a,byFormula.get(id).b].some(k=>typeof k==="string"&&depends(k,target)));
  const focus=root&&vars.find(v=>depends(root.id,v.id));
  const primary=focus&&equationReport.status==="matched"?{input:focus.id,result:root.id}:null;
  if(!bridge&&primary){
   const curve=responseSamples(model,primary,{},evaluate),f=valuesById.get(primary.result);
   put({id:"response",kind:"chart",chart:"response",x:32,y,w:656,h:320,unit:f.unit,...curve,refs:refs(f.source,valuesById.get(primary.input).source)});
   y+=340;
  }
  if(!bridge&&!primary&&group.length>=2){const cats=group.slice(0,8);put({id:"comparison",kind:"chart",chart:"horizontal",x:32,y,w:656,h:Math.max(180,cats.length*78),unit:valuesById.get(cats[0]).unit,data:cats.map(k=>({label:valuesById.get(k).label,value:metrics.has(k)?metrics.get(k).value:initial[k],tone:s.results.includes(k)?"green":"blue"}))});cats.forEach((k,index)=>{if(!metrics.has(k))bindings.push({element:"comparison",field:"chartValue",index,value:k})});y+=Math.max(180,cats.length*78)+22;}
  appendFacts(other);explorer=model;
 }else if(mode==="story"&&m.beats){
  const rows=m.beats.map(k=>f.get(k)),extras=other.filter(a=>!m.beats.includes(a.id)),startY=y;
  const separateTakeaway=!m.beats.includes(m.takeaway);
  const shared=moving?scene(moving,"beat_art_0",32,startY,656,320):null;
  const byBeat=rows.map((a,i)=>{const candidate=[...illustrations.values()].find(v=>v.source===a.source&&artKey(a.original).includes(artKey(v.subject)));
   const mark=shared?shared:candidate?scene(candidate,"beat_art_"+i,m.layoutRevision===2?32:82,startY,m.layoutRevision===2?656:556,m.layoutRevision===2?320:270):null;
   const note=a.id===m.takeaway?"takeaway":text("beat_note_"+i,32,headlineY,656,headH,a.text,37,[a.source],"ink","bold");
   return {a,mark,note};});
  // A numbered visual sequence is an explanation order, not a causal assertion.
  const tally=m.countArrivals?text("arrival_count",32,startY+328,656,54,
   {zh:"示意终点到达次数",en:"Illustrated arrivals",fr:"Arrivées illustrées",de:"Gezeigte Ankünfte"}[m.language]+"   ·   0",30,[],"green","bold","center"):null;
  const panelOffset=(m.layoutRevision===2?312:262)+(tally?66:0);
  const progressY=startY+(illustrations.size?panelOffset+24:24),cols=rows.length<=3?rows.length:2,slot=656/cols;
  const captionH=rows.map(a=>Math.ceil(height(a.text,slot-16,23)));
  const rowOffsets=[];let progressEnd=progressY;
  for(let i=0;i<rows.length;i+=cols){rowOffsets.push(progressEnd);progressEnd+=72+Math.max(...captionH.slice(i,i+cols))+14;}
  const markBox=i=>({x:32+(i%cols)*slot+slot/2-30,y:rowOffsets[Math.floor(i/cols)],w:60,h:60});
  const markers=rows.map((a,i)=>put({id:"beat_marker_"+i,kind:"shape",shape:"ellipse",fill:"none",...markBox(i),label:String(i+1),tone:"muted",refs:[]}));
  const active=rows.map((a,i)=>put({id:"beat_active_"+i,kind:"shape",shape:"ellipse",fill:"wash",...markBox(i),label:String(i+1),tone:"green",refs:[]}));
  const captions=rows.map((a,i)=>text("beat_caption_"+i,40+(i%cols)*slot,rowOffsets[Math.floor(i/cols)]+66,slot-16,captionH[i],a.text,23,[a.source],"ink","medium","center"));
  y=progressEnd+10;const extraIds=appendFacts(extras);
  if(separateTakeaway){const e=elements.find(e=>e.id==="takeaway");e.y=y;e.h=Math.ceil(height(headline.text,656,37));y+=e.h+12;extraIds.push("takeaway");}
  const base=["question","status",...notice,...(tally?[tally]:[])],events=[];
  const current={en:"Current step",zh:"当前步骤",de:"Aktueller Schritt",fr:"Étape actuelle"}[m.language];
  const currentCaptions=rows.map((a,i)=>text("beat_current_"+i,40+(i%cols)*slot,rowOffsets[Math.floor(i/cols)]+66,slot-16,captionH[i],current,23,[],"green","medium","center"));
  byBeat.forEach((b,i)=>{
   const indexIds=[...markers.filter((_,j)=>j!==i),active[i],...captions.filter((_,j)=>j!==i),currentCaptions[i],...extraIds];
   const shift=!b.mark&&illustrations.size?panelOffset:0;
   const moves=shift?indexIds.slice(0,24).map(id=>{const e=elements.find(e=>e.id===id);return {id,x:e.x,y:e.y-shift};}):[];
   // Shift all or none: do not create an inconsistent gap if a future larger
   // document exceeds the per-step move budget.
   steps.push({title:b.a.text.slice(0,100),note:b.a.text,show:[...base,...indexIds,b.note,...(b.mark?[b.mark,...calloutIds.get(b.mark)]:[])],focus:[active[i]],moves:indexIds.length<=24?moves:[]});
   // A paused player must already show the first explanatory scene.
   if(!shared&&b.mark&&(i>0||m.layoutRevision!==2))events.push({step:i,at:b.a.text.slice(0,100),id:b.mark,action:"reveal",effect:m.layoutRevision===2?"fade":"rise",duration:m.layoutRevision===2 ? .32 : .7,ease:"easeOut"});
  });
  visualReport.art.beats={total:rows.length,illustrated:byBeat.filter(b=>b.mark).length,unillustrated:byBeat.map((b,i)=>b.mark?null:i+1).filter(Boolean)};
  story={voice:m.voice,rate:1,autoAdvance:true,semantic:{events}};
 }else if(m.relations.length){
  const nodes=[...nodesById.keys()],extras=other.filter(a=>!links.some(r=>r.quote===a.text)&&!nodesByPhrase.has(fold(a.text)));
  if(mode==="brief"){
   const h=Math.max(330,Math.ceil(nodes.length/3)*160);
   put({id:"network",kind:"engine",x:32,y,w:656,h,scene:{type:"board",title:m.question,layout:"auto",nodes:nodes.map(k=>({id:k,label:nodesById.get(k).text,refs:[nodesById.get(k).source]})),edges:links.filter(r=>!r.qualified).map(r=>({from:r.from,to:r.to,label:r.label,refs:[r.source]}))},refs:refs(...m.relations.map(r=>r.source))});y+=h+24;
   for(const v of metrics.values()){text("metric_"+v.id,32,y,656,50,v.label+": "+fmt(v.value,m.language)+" "+v.unit,29,[v.source],"green","bold");y+=60;}
   for(const [i,r] of links.entries()){if(r.quote===headline.text)continue;const h=Math.ceil(height(r.quote,656,25));text("relation_note_"+i,32,y,656,h,r.quote,25,[r.source]);y+=h+10;}
   appendFacts(extras);
  }else if(links.length>=2&&links.length<=5&&links.every((r,i)=>!r.qualified&&(i===0||links[i-1].to===r.from))&&new Set([links[0].from,...links.map(r=>r.to)]).size===links.length+1){
   const sequence=[links[0].from,...links.map(r=>r.to)],rowY=y+10,boxW=330,x=32,events=[],hasArt=sequence.some(k=>{const a=nodesById.get(k);return !!findArt(a.text,a.source)}),boxH=hasArt?150:74;
   const gaps=links.map(r=>Math.max(54,Math.ceil(height(r.quote,280,23))+12)),nodeY=[rowY];
   for(const gap of gaps)nodeY.push(nodeY.at(-1)+boxH+gap);
   const nodeMarks=new Map();
   sequence.forEach((k,i)=>{const a=nodesById.get(k),art=findArt(a.text,a.source),ids=[idOf(k)];
    if(art){ids.push(scene(art,"motif_"+k,x,nodeY[i],180,140));ids.push(...calloutIds.get("motif_"+k));text(idOf(k),x+188,nodeY[i]+45,142,80,a.text,24,[a.source],"ink","bold");}
    else put({id:idOf(k),kind:"shape",shape:"ellipse",fill:"wash",tone:"green",x:x+32,y:nodeY[i],w:boxW-64,h:boxH,label:a.text,refs:[a.source]});
    nodeMarks.set(k,ids);
   });
   const chains=links.map((r,i)=>{const yy=nodeY[i]+boxH,path=put({id:"rel_"+i,kind:"path",arrow:true,x:x+boxW/2-4,y:yy,w:8,h:gaps[i],points:[[50,0],[50,100]],tone:"green",refs:[r.source]}),label=text("label_"+i,x+boxW+20,yy+4,280,gaps[i]-8,r.quote,23,[r.source],"ink","medium"),note=r.quote===headline.text?"takeaway":text("note_"+i,32,headlineY,656,headH,r.quote,37,[r.source],"ink","bold");return {path,label,note,quote:r.quote};});
   y=nodeY.at(-1)+boxH+20;appendFacts(extras);
   const base=["question","status",...notice,...extras.map(a=>idOf(a.id))],shown=new Set(nodeMarks.get(sequence[0]));
   steps.push({title:L.given,note:headline.text,show:[...base,"takeaway",...shown]});
   for(const [i,r] of chains.entries()){for(const mark of nodeMarks.get(sequence[i+1]))shown.add(mark);shown.add(r.path);if(r.label)shown.add(r.label);steps.push({title:links[i].label,note:r.quote,show:[...base,r.note,...shown]});events.push({step:i+1,at:r.quote.slice(0,100),id:r.path,action:"trace",duration:.9,ease:"linear"});}
   story={voice:m.voice,rate:1,autoAdvance:true,semantic:{events}};
  }else{
   const rowY=y+45,boxW=240,boxH=100,left=32,right=448,arrowY=rowY+boxH/2;
   for(const k of nodes){const a=nodesById.get(k);put({id:idOf(k),kind:"shape",shape:"rect",fill:"wash",tone:"green",x:left,y:rowY,w:boxW,h:boxH,label:a.text,refs:[a.source]});}
   const relations=links.map((r,i)=>{
    const path=put({id:"rel_"+i,kind:"path",arrow:!r.qualified,dashed:r.qualified,x:left+boxW,y:arrowY-4,w:right-left-boxW,h:8,points:[[0,50],[100,50]],tone:"green",refs:[r.source]});
    const label=r.label.length<=22?text("label_"+i,left+boxW+3,arrowY-64,right-left-boxW-6,54,r.label,22,[r.source],"ink","bold","center"):null;
    const note=r.quote===headline.text?"takeaway":text("note_"+i,32,headlineY,656,headH,r.quote,37,[r.source],"ink","bold");
    return {path,label,note,from:idOf(r.from),to:idOf(r.to),quote:r.quote,qualified:r.qualified};
   });
   y=rowY+boxH+35;
   appendFacts(extras);
   const base=["question","status",...notice,...extras.map(a=>idOf(a.id))];
   steps.push({title:L.given,note:headline.text,show:[...base,"takeaway",relations[0].from]});
   const events=[];
   for(const [i,r] of relations.entries()){
    steps.push({title:links[i].label,note:r.quote,show:[...base,r.from,r.to,r.path,...(r.label?[r.label]:[]),...(r.note?[r.note]:[])],moves:[{id:r.to,x:right,y:rowY}]});
    const prev=relations[i-1];if(prev?.to===r.from)events.push({step:i+1,at:r.quote.slice(0,100),id:r.from,action:"move",x:left,y:rowY,fromPrevious:true,duration:.55,ease:"smooth"});
    events.push({step:i+1,at:r.quote.slice(0,100),id:r.path,action:r.qualified?"reveal":"trace",delay:prev?.to===r.from ? .55 : 0,duration:.9,ease:"linear"});
   }
   story={voice:m.voice,rate:1,autoAdvance:true,semantic:{events}};
  }
 }else{
  if(m.partition&&partitionBasis){const p=m.partition,colors=["green","blue","amber","violet","red","muted","ink","blue"],vs=p.parts.map(k=>metrics.get(k)),h=140+vs.length*52;
   put({id:"partition",kind:"chart",chart:"partition",x:32,y,w:656,h,unit:p.unit,data:vs.map((v,i)=>({label:v.label,value:v.value,tone:colors[i]})),refs:refs(p.source,...vs.map(v=>v.source))});y+=h+18;const bh=Math.ceil(height(partitionBasis,656,24));text("partition_basis",32,y,656,bh,partitionBasis,24,[p.source],"muted");y+=bh+10;
  }else if(m.partition){const note={en:"Overlap not established · separate comparisons",zh:"类别互斥性未确认 · 分别比较",de:"Überschneidung ungeklärt · Einzelvergleich",fr:"Recouvrement non établi · comparaison séparée"}[m.language],nh=Math.ceil(height(note,656,24));text("partition_unverified",32,y,656,nh,note,24,[],"muted");y+=nh+10;}
  if(m.metrics.length){const groups=new Map();for(const v of m.metrics.filter(v=>!(partitionBasis&&m.partition.parts.includes(v.id))&&!(partitionBasis&&v.value===m.partition.total&&v.unit===m.partition.unit&&v.source===m.partition.source&&v.quote===m.partition.quote))){if(!groups.has(v.unit))groups.set(v.unit,[]);groups.get(v.unit).push(v);}
   for(const [unit,vs] of groups){if(vs.length>=2){const h=Math.max(170,vs.length*78);put({id:"metrics_"+y,kind:"chart",chart:"horizontal",x:32,y,w:656,h,unit,data:vs.map(v=>({label:v.label,value:v.value,tone:"green"})),refs:refs(...vs.map(v=>v.source))});y+=h+16;}else{const v=vs[0];text("metric_"+v.id,32,y,656,66,v.label+": "+fmt(v.value,m.language)+" "+v.unit,34,[v.source],"green","bold");y+=76;}}}
  appendFacts(other);
 }
 if(usedArt.size!==illustrations.size)fail("Every illustration must be used in the chosen layout; for branching or qualified Story, use sourced beats with matching illustration subjects");
 if(y+24>1600)fail("quick explanation exceeds one readable canvas; use fewer essentials or advanced composition");
 const document={title:m.question,summary:headline.text,language:m.language,style:"clean",art:renderedArt.art,canvas:{width:W,height:Math.max(360,Math.ceil(y+24))},sources:m.sources,elements,steps,explanation:m};
 if(m.art?.arrangement==="figure-first")figureFirst(document,story);
 return {mode,document,visualReport,...(equationReport?{equationReport}:{}),...(explorer?{explorer}:{}),...(story?{story}:{})};
}

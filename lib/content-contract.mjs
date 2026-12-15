// Authored semantic intent, not an LLM or a topic-to-layout template.
// This contract checks explicit evidence against the compiled work.
// It cannot certify truth, comprehension, or the completeness of source extraction.
import {z} from "zod";
const id=z.string().regex(/^[A-Za-z0-9_-]{1,48}$/),txt=n=>z.string().trim().min(1).max(n),num=z.number().finite().min(-1e12).max(1e12);
const evidence=z.discriminatedUnion("kind",[
 z.object({kind:z.literal("text"),mark:id}).strict(),
 z.object({kind:z.literal("quantity"),mark:id,dataset:id,row:id,value:num.nullable(),unit:txt(32),status:z.enum(["supplied","illustrative","scenario"])}).strict(),
 z.object({kind:z.literal("count"),mark:id,value:z.number().int().min(0).max(240).nullable(),unit:txt(32),label:txt(100)}).strict(),
 z.object({kind:z.literal("relation"),mark:id,from:id,to:id,label:txt(70)}).strict(),
 z.object({kind:z.literal("flow"),mark:id,fromMark:id,toMark:id,labelMark:id,label:txt(70)}).strict(),
 z.object({kind:z.literal("initial"),mark:id,valueId:id,value:num,unit:txt(24)}).strict()
]);
export const contentSchema=z.object({
 question:txt(240),audience:txt(80),takeaway:id,
 claims:z.array(z.object({id,evidence}).strict()).min(1).max(16),
 sourceFacts:z.array(z.object({source:id,quote:txt(600).optional(),importance:z.enum(["essential","supporting"]),claims:z.array(id).max(16),omission:txt(180).optional()}).strict()).min(1).max(32),
 beats:z.array(z.object({step:z.number().int().min(0).max(7),claims:z.array(id).min(1).max(16)}).strict()).min(2).max(8).optional(),
 cases:z.array(z.object({inputs:z.record(id,num),expected:z.record(id,num.nullable())}).strict()).min(2).max(24).optional()
}).strict();
const fail=m=>{throw Error("Content contract: "+m)};
const same=(a,b)=>a===b||(typeof a==="number"&&typeof b==="number"&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b)));
const unique=(a,what)=>{if(new Set(a).size!==a.length)fail("duplicate "+what)};
const includesAll=(have,need)=>need.every(x=>have.includes(x));
const evidenceMarks=v=>v.kind==="flow"?[v.mark,v.fromMark,v.toMark,v.labelMark]:[v.mark];
const point=(e,p)=>[e.x+p[0]*e.w/100,e.y+p[1]*e.h/100];
const distanceToBox=(p,e)=>Math.hypot(Math.max(e.x-p[0],0,p[0]-e.x-e.w),Math.max(e.y-p[1],0,p[1]-e.y-e.h));
const segmentDistance=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/len)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)};
const format=(n,language,decimals=4)=>n===null?"—":Number(n.toFixed(decimals)).toLocaleString(language,{maximumFractionDigits:6});

function sourceLinks(d){
 const c=d.content,claims=new Map(c.claims.map(x=>[x.id,x])),sourceMap=new Map(d.sources.map(x=>[x.id,x])),links=new Map(c.claims.map(x=>[x.id,new Set()])),keys=new Set();
 unique(c.claims.map(x=>x.id),"claim ID");
 for(const [i,f] of c.sourceFacts.entries()){
  const src=sourceMap.get(f.source),path="sourceFacts["+i+"]";
  if(!src)fail(path+": unknown source "+f.source);
  if(!src.excerpt)fail(path+": sources entry "+f.source+" needs excerpt containing the supplied original text. Add sources[].excerpt; do not invent text.");
  const quote=f.quote??src.excerpt,key=f.source+"\n"+quote;
  if(!src.excerpt.includes(quote))fail(path+": quote not found verbatim in sources["+f.source+"].excerpt. Omit quote only when mapping the entire excerpt.");
  if(keys.has(key))fail(path+": duplicate source fact");keys.add(key);unique(f.claims,"source fact claim");
  if(!f.claims.length&&(f.importance==="essential"||!f.omission))fail(path+": essential fact must be mapped; supporting omission needs a reason");
  if(f.claims.length&&f.omission)fail(path+": mapped source fact cannot also be omitted");
  for(const k of f.claims){if(!claims.has(k))fail(path+": unknown claim "+k);links.get(k).add(f.source);}
 }
 for(const [k,v] of links)if(!v.size)fail("claim "+k+" has no sourceFacts mapping");
 return links;
}
// Deterministic metadata lowering from explicit author declarations. Does not
// infer claims, change pixels, fabricate sources, or silently alter facts.
export function bindContentSources(d){
 if(!d.content)return d;
 const out=structuredClone(d),links=sourceLinks(out),marks=new Map(out.elements.map(e=>[e.id,e]));
 for(const cl of out.content.claims){for(const id of cl.evidence.kind==="flow"?[cl.evidence.mark,cl.evidence.labelMark]:[cl.evidence.mark]){const e=marks.get(id);if(!e)fail(cl.id+": missing mark "+id);e.refs=[...new Set([...(e.refs??[]),...links.get(cl.id)])];if(e.refs.length>8)fail("too many source refs on "+id);}}
 return out;
}
export function checkContent(p,{evaluate,project}){
 const d=p.document,c=d.content;if(!c)return undefined;
 const claims=new Map(c.claims.map(x=>[x.id,x])),marks=new Map(d.elements.map(e=>[e.id,e])),links=sourceLinks(d);
 const main=claims.get(c.takeaway);
 if(!main||main.evidence.kind!=="text")fail("takeaway must name a text claim ID, not a mark ID. Available text claims: "+c.claims.filter(x=>x.evidence.kind==="text").map(x=>x.id).join(", "));
 if(p.mode!=="story"&&c.beats)fail("beats are only for Story");
 if(p.mode!=="explorer"&&c.cases)fail("cases are only for Explorer");
 const results=[];
 for(const claim of c.claims){
  const sources=[...links.get(claim.id)];
  const v=claim.evidence,e=marks.get(v.mark);if(!e)fail(claim.id+": missing mark "+v.mark);
  let refs=e.refs??[];
  if(v.kind==="text"){
   // Exact visible label, not hidden metadata or accessibility details.
   const visible=e.kind==="text"?e.text:e.kind==="shape"?e.label:e.kind==="symbol"?e.label:null;
   if(!visible?.trim())fail(claim.id+": text evidence requires actual visible text or label");
  }else if(v.kind==="quantity"){
   const ds=d.datasets.find(x=>x.id===v.dataset),row=ds?.type==="series"?ds.rows.find(x=>x.id===v.row):null;
   if(e.kind!=="dataArt"||e.dataset!==v.dataset||!row||row.value!==v.value||(row.unit??ds.unit)!==v.unit||ds.status!==v.status)fail(claim.id+": exact displayed dataset row/value/unit/status mismatch");
   refs=[...refs,...ds.refs,...row.refs];
  }else if(v.kind==="count"){
   if(!(e.kind==="units"||e.kind==="repeat"&&e.role==="count")||e.count!==v.value||e.unit!==v.unit||e.label!==v.label)fail(claim.id+": exact count mark value/unit/label mismatch");
  }else if(v.kind==="initial"){
   const m=p.explorer,b=m?.bindings.find(b=>b.element===e.id&&b.field==="text"&&b.value===v.valueId),variable=m?.variables.find(x=>x.id===v.valueId),formula=m?.formulas.find(x=>x.id===v.valueId),info=variable??formula;
   if(p.mode!=="explorer"||e.kind!=="text"||!b||!info||info.unit!==v.unit||!same(evaluate(m)[v.valueId],v.value)||!b.prefix.includes(info.label)||!(b.prefix+b.suffix).includes(v.unit)||e.text!==b.prefix+format(v.value,d.language,formula?.decimals??4)+b.suffix)fail(claim.id+": initial scenario claim does not match visible initial binding");
  }else if(v.kind==="flow"){
   const from=marks.get(v.fromMark),to=marks.get(v.toMark),label=marks.get(v.labelMark);
   if(new Set(evidenceMarks(v)).size!==4||!from||!to||label?.kind!=="text"||label.text!==v.label||e.kind!=="path"||!e.arrow||e.closed)fail(claim.id+": flow requires distinct endpoint marks, directed open path and exact visible label");
   const a=point(e,e.points[0]),b=point(e,e.points.at(-1)),tol=12;
   if(distanceToBox(a,from)>tol||distanceToBox(b,to)>tol||Math.hypot(a[0]-b[0],a[1]-b[1])<tol)fail(claim.id+": directed connector endpoints do not reach the declared marks");
   const labelPoints=[[label.x,label.y+label.h/2],[label.x+label.w/2,label.y+label.h/2],[label.x+label.w,label.y+label.h/2],[label.x+label.w/2,label.y],[label.x+label.w/2,label.y+label.h]],path=e.points.map(v=>point(e,v));
   if(Math.min(...labelPoints.flatMap(p=>path.slice(1).map((b,i)=>segmentDistance(p,path[i],b))))>Math.max(45,label.h))fail(claim.id+": flow label too far from connector");
   refs=[...refs,...label.refs];
  }else{
   const graph=e.kind==="engine"&&["board","space"].includes(e.scene.type)?e.scene:null,edge=graph?.edges.find(x=>x.from===v.from&&x.to===v.to&&x.label===v.label);
   if(!edge)fail(claim.id+": missing exact directed relationship in visible graph");
   refs=[...refs,...graph.refs,...edge.refs];
  }
  if(!includesAll(refs,sources))fail(claim.id+": claim sources not attached to its evidence");
  results.push({id:claim.id,mark:v.mark,kind:v.kind,sources,...(v.kind==="flow"?{relatedMarks:evidenceMarks(v).slice(1)}:{})});
 }

 const beats=[];
 if(p.mode==="story"){
  if(!c.beats||c.beats.length!==d.steps.length)fail("one content beat per actual Story step is required");
  const covered=new Set();
  for(let i=0;i<c.beats.length;i++){const beat=c.beats[i],step=d.steps[i];if(beat.step!==i)fail("beats must be in step order");unique(beat.claims,"beat claim");
   for(const key of beat.claims){const cl=claims.get(key);if(!cl||!includesAll(step.show,evidenceMarks(cl.evidence)))fail("step "+i+": claim not visible "+key);if(cl.evidence.kind==="flow"){const v=cl.evidence,positions=id=>({...marks.get(id),...(step.moves.find(m=>m.id===id)??{})}),arrow=positions(v.mark),from=positions(v.fromMark),to=positions(v.toMark);if(distanceToBox(point(arrow,arrow.points[0]),from)>12||distanceToBox(point(arrow,arrow.points.at(-1)),to)>12)fail("step "+i+": flow detached from endpoint "+key);if(step.poses?.some(m=>evidenceMarks(v).includes(m.id)&&(m.rotation!==0||m.scale!==1)))fail("step "+i+": transformed flow needs an explicitly authored connector");}covered.add(key);}
   beats.push({step:i,claims:beat.claims});
  }
  if(covered.size!==claims.size)fail("not all claims are presented in the Story");
  if(new Set(c.beats.map(b=>[...b.claims].sort().join("|"))).size<2||new Set(d.steps.map(b=>[...b.show].sort().join("|"))).size<2)fail("Story must introduce or change visible content, not repeat identical beats");
 }
 const cases=[];
 if(p.mode==="explorer"){
  if(!c.cases)fail("Explorer requires authored expected-value cases");
  const m=p.explorer,vars=m.variables.map(x=>x.id),bound=new Set(m.bindings.map(b=>b.value)),first=c.cases[0],inputsSeen=new Set(),expectedSeen=new Set();
  const staticClaims=new Set(c.claims.filter(x=>x.evidence.kind==="text").map(x=>x.evidence.mark));
  const fixedCounts=new Set(c.claims.filter(x=>x.evidence.kind==="count").map(x=>x.evidence.mark));
  if(m.bindings.some(b=>fixedCounts.has(b.element)))fail("fixed count claim cannot be rewritten by a scenario binding; use initial evidence");
  if(m.bindings.some(b=>b.field==="text"&&staticClaims.has(b.element)))fail("static source claim cannot be rewritten by a scenario binding");
  const labelBindings=new Map();
  for(const v of m.variables){
   if(first.inputs[v.id]!==v.initial)fail("first case must match every initial input");
   const b=m.bindings.find(b=>b.value===v.id&&b.field==="text"&&b.prefix.includes(v.label)&&(!v.unit||(b.prefix+b.suffix).includes(v.unit)));
   if(!b)fail("show active input on canvas with its label and unit: "+v.id);
   labelBindings.set(v.id,b);
  }
  for(const c of d.content.claims.filter(x=>x.evidence.kind==="quantity")){
   const ev=c.evidence;if(ev.status!=="scenario"&&m.bindings.some(b=>b.field==="datasetValue"&&(marks.get(b.element)?.dataset===ev.dataset||d.channels.some(ch=>ch.element===b.element&&ch.dataset===ev.dataset))))fail("scenario cannot change a supplied or illustrative evidence dataset");
  }
  const resultBindings=new Map(m.formulas.map(f=>[f.id,m.bindings.find(b=>b.value===f.id&&b.field==="text"&&(!f.unit||(b.prefix+b.suffix).includes(f.unit))&&b.prefix.includes(f.label))]).filter(([,b])=>b));
  const initialProjection=project(d,m,first.inputs).document;
  for(const b of [...labelBindings.values(),...resultBindings.values()])if(marks.get(b.element).text!==initialProjection.elements.find(e=>e.id===b.element)?.text)fail("initial on-canvas value differs from its binding: "+b.element);
  for(const ca of c.cases){
   if(Object.keys(ca.inputs).length!==vars.length||!vars.every(k=>Object.hasOwn(ca.inputs,k)))fail("case must specify all inputs exactly");
   const key=JSON.stringify(vars.map(k=>ca.inputs[k]));if(inputsSeen.has(key))fail("duplicate scenario case");inputsSeen.add(key);
   for(const v of m.variables){const n=ca.inputs[v.id];if(Math.abs((n-v.min)/v.step-Math.round((n-v.min)/v.step))>1e-7)fail("case input off slider grid: "+v.id);}
   const actual=evaluate(m,ca.inputs),projection=project(d,m,ca.inputs);
   if(!Object.keys(ca.expected).length)fail("case requires expected values");
   for(const [k,v] of Object.entries(ca.expected)){if(!bound.has(k)||!Object.hasOwn(actual,k)||!same(actual[k],v))fail("case expected value mismatch or unbound result: "+k);expectedSeen.add(k);if(m.formulas.some(f=>f.id===k)&&!resultBindings.has(k))fail("show tested derived result on canvas with its label and unit: "+k);}
   for(const b of labelBindings.values()){const v=projection.document.elements.find(e=>e.id===b.element);if(v?.text!==b.prefix+format(actual[b.value],d.language)+b.suffix)fail("projected input label mismatch: "+b.element);}
   cases.push({inputs:ca.inputs,expected:ca.expected,projectedMarks:projection.document.elements.length});
  }
  for(const v of m.variables)if(!c.cases.some(a=>a.inputs[v.id]!==v.initial))fail("no alternative case for input "+v.id);
  for(const k of expectedSeen)if(!c.cases.every(ca=>Object.hasOwn(ca.expected,k)))fail("every case must check the same expected outputs: "+k);
  if(!m.formulas.some(f=>expectedSeen.has(f.id)))fail("at least one displayed derived result must be tested");
 }
 return {scope:"authored claim-to-mark traceability and declared scenario checks; not independent fact, pixel, or comprehension verification",claimCount:results.length,declaredSourceFacts:c.sourceFacts.length,declaredSupportingOmissions:c.sourceFacts.filter(f=>f.omission).length,takeaway:c.takeaway,claims:results,beats,cases};
}
export const contentGuide={
 purpose:"Start with the user's question, audience, exact facts, caveats and relationships. Choose the medium by understanding goal: Brief for overview; Story for causal/time sequence; Explorer for meaningful controllable assumptions. Never convert every paragraph into cards. Keep the central claim in the visual, details and sources subordinate.",
 syntax:{question:"What should the reader understand?",audience:"General reader",takeaway:"main",claims:[{id:"main",evidence:{kind:"text",mark:"title"}}],sourceFacts:[{source:"s",importance:"essential",claims:["main"]}]},
 sourceExample:{sources:[{id:"s",label:"Supplied original text",excerpt:"A concise exact visible conclusion."}],marks:[{id:"title",kind:"text",box:[40,40,700,60],text:"A concise exact visible conclusion.",size:30}]},
 evidence:"Content belongs inside artboard/document. Define claims with only id and evidence; do not duplicate visible text or source IDs in each claim. Set takeaway to the ID of a text claim. Use sources:[{id,label,excerpt}] with verbatim supplied text; excerpt is REQUIRED for mapped sources. sourceFacts links claims to an entire source excerpt (omit quote) or exact substring (quote). The compiler attaches references automatically; do not repeat refs on each mark. Essential facts require a claim; supporting facts may be explicitly omitted with reason. Choose evidence text for visible text, count for exact count mark (value, unit, label), quantity for dataArt row (dataset,row,value,unit,status), relation for labeled directed graph edge, flow for an open native arrow with named endpoints and separate label, initial for bound initial scenario value. Story beats: one per step, zero-based, all referenced marks visible. Explorer cases: initial and alternative on-grid inputs, expected outputs; dynamic on-canvas input and tested result labels with units. This checks declared extraction and mapping, not whether all original facts were selected, truth, or comprehension.",
 review:"Before final delivery compare the original content against the rendered work: missing facts, misleading relationships, unsupported causality, readable hierarchy, narrative continuity, meaningful interaction. If pixels are unavailable say so. Do not claim a visual reduces comprehension time without testing humans."
};

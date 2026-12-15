import test from "node:test";
import assert from "node:assert/strict";
import {compileExplanation,sameExplanation} from "../lib/explain.mjs";
import {prepare,evaluate,project} from "../lib/presentation.mjs";
import {portableFromPresentation,normalizeRender} from "../lib/delivery.mjs";
import {validatePortableWork} from "../lib/portable.mjs";
import {createServer} from "../lib/server.mjs";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {brief,story,explorer} from "./fixtures/explain.mjs";
import {compositionDemo} from "../lib/composition.mjs";
const make=raw=>{const {mode,...args}=compileExplanation(raw,{evaluate});return prepare(mode,args)};
const clone=structuredClone;
test("Quick explain auto-routes source-backed comparison, relation story and scenario; model survives portable round-trip",()=>{
 for(const [raw,mode] of [[brief,"brief"],[story,"story"],[explorer,"explorer"]]){const p=make(raw);assert.equal(p.mode,mode);assert.equal(p.quality.warnings.length,0);assert.ok(sameExplanation(p.document.explanation,validatePortableWork(portableFromPresentation(p)).document.explanation));}
 assert.equal(make({...story,mode:"brief"}).mode,"brief");assert.equal(make({...story,goal:"overview"}).mode,"brief");assert.throws(()=>make({...explorer,mode:"brief"}),/scenario/);
});
test("Release-blocker: independent title, narration, arithmetic label and chart binding mutations cannot be re-imported",()=>{
 const cases=[
 [brief,w=>w.document.elements.find(e=>e.id==="takeaway").text="All 30 checks passed"],
 [story,w=>w.document.steps[1].note="The battery produces sunlight."],
 [explorer,w=>w.document.elements.find(e=>e.id==="formula_remain").text="Remaining = Available + Withdrawal"],
 [explorer,w=>w.explorer.bindings.find(b=>b.element==="comparison"&&b.value==="remain").value="w"],
 [explorer,w=>w.document.elements.find(e=>e.id==="comparison").data.at(-1).value=70],
 [story,w=>w.document.elements.find(e=>e.id==="rel_0").points.reverse()]
 ];
 for(const [raw,mutate] of cases){const w=portableFromPresentation(make(raw));mutate(w);assert.throws(()=>validatePortableWork(w),/Explain model\/visual mismatch|Cue phrase missing|Balance bridge total disagrees/);}
});
test("Source quotes, ambiguous metric extraction, relation direction and qualifiers fail closed",()=>{
 let b=clone(brief);b.facts[0].quote="All 30 checks passed";assert.throws(()=>make(b),/quote not present/);
 b=clone(brief);b.metrics[0].value=30;assert.throws(()=>make(b),/first number/);
 b=clone(brief);b.metrics[0].value=999;assert.throws(()=>make(b),/absent from source/);
 const s=clone(story);[s.relations[0].from,s.relations[0].to]=[s.relations[0].to,s.relations[0].from];assert.throws(()=>make(s),/from\/to phrases in order/);
 s.relations[0]={...story.relations[0],quote:"Sunlight produces panels."};assert.throws(()=>make(s),/quote not present/);
 s.relations[0]={...story.relations[0]};s.sources[0].excerpt=s.sources[0].excerpt.replace("Sunlight supplies","Sunlight does not supply");s.relations[0].quote="Sunlight does not supply panels.";assert.ok(make(s).document.elements.some(e=>e.text==="does not supply"));
});
test("One formula ID drives every projected result and chart at all 861 valid states",()=>{
 const p=make(explorer);for(let a=0;a<=40;a++)for(let w=0;w<=20;w++){const q=project(p.document,p.explorer,{a,w}),expected=30+a-w;assert.equal(q.values.remain,expected);assert.equal(q.document.elements.find(e=>e.id==="v_remain").text,"Remaining: "+expected+" L");assert.equal(q.document.elements.find(e=>e.id==="comparison").data.find(d=>d.label==="Remaining").value,expected);}
 const literal=clone(explorer);literal.scenario.formulas[0].a=30;literal.metrics=[];assert.equal(evaluate(make(literal).explorer).remain,35);const raw=clone(explorer);raw.scenario.formulas[1].op="add";assert.throws(()=>make(raw),/expected result|explicit source equation mismatch/);raw.scenario.formulas[1].op="subtract";raw.scenario.formulas[1].unit="CHF";assert.throws(()=>make(raw),/incompatible units/);
});
test("Quick model has no direct mark-edit loophole; time/step selectors are explicit",()=>{
 const p=make(brief);assert.throws(()=>prepare("brief",{document:p.document,edits:[{op:"text",id:"takeaway",text:"False"}]}),/shared explanation model/);
 const work=portableFromPresentation(prepare("story",{document:compositionDemo,story:{voice:"silent"}}));assert.throws(()=>normalizeRender({work,format:"png",time:2}),/Step-only/);assert.equal(normalizeRender({work,format:"png",step:1}).step,1);assert.throws(()=>normalizeRender({work,format:"png",step:7}),/outside/);
});
test("Actual SDK tool call and modular profile inventories; no new backend or required guide",async()=>{
 for(const profile of ["all","brief","story","explorer"]){const [a,b]=InMemoryTransport.createLinkedPair(),server=createServer({profile}),c=new Client({name:"quick-test",version:"1"});try{await server.connect(a);await c.connect(b);const l=(await c.listTools()).tools.map(t=>t.name).sort();assert.ok(l.includes("explain"));assert.equal(l.filter(n=>n.startsWith("create_")).length,profile==="all"?3:1);const raw=profile==="story"?story:profile==="explorer"?explorer:brief;const r=await c.callTool({name:"explain",arguments:raw});assert.ok(!r.isError,JSON.stringify(r.content));assert.equal(r.structuredContent.presentation.mode,profile==="all"?"brief":profile);if(profile==="brief"){const wrong=await c.callTool({name:"explain",arguments:explorer});assert.ok(wrong.isError);}}finally{await c.close();await server.close()}}
});

test("Chinese answer excerpt and exact numerical tokens retain visible context",()=>{const p=make({goal:"overview",language:"zh",status:"illustrative",question:"如何理解这份审查报告？",sources:[{id:"s",label:"示例报告",excerpt:"18 项检查通过，8 项因授权阻塞，4 项失败。不能据此判断是否可以上线。"}],facts:[{id:"main",source:"s",quote:"18 项检查通过"},{id:"limit",source:"s",quote:"不能据此判断是否可以上线。"}],takeaway:"main",metrics:[{id:"pass",label:"通过",value:18,unit:"项",source:"s",quote:"18 项检查通过"},{id:"blocked",label:"授权阻塞",value:8,unit:"项",source:"s",quote:"8 项因授权阻塞"},{id:"failed",label:"失败",value:4,unit:"项",source:"s",quote:"4 项失败"}]});assert.equal(p.document.language,"zh");assert.equal(p.document.elements.find(e=>e.id==="status").text,"示例数据");assert.equal(p.quality.warnings.length,0);});

test("Every quick Story step has exactly its narrated headline, never a stale conclusion",()=>{const p=make(story),headlines=p.document.elements.filter(e=>e.id==="takeaway"||e.id.startsWith("note_"));for(const step of p.document.steps){const visible=headlines.filter(e=>step.show.includes(e.id));assert.equal(visible.length,1);assert.equal(visible[0].text,step.note);}});

test("Independent equation check rejects a wrong operator even with self-consistent authored checks",()=>{
 const x=clone(explorer);assert.equal(make(x).equationReport.status,"matched");
 x.scenario.formulas[1].op="add";for(const c of x.scenario.checks)c.expected.remain=30+c.inputs.a+c.inputs.w;
 assert.throws(()=>make(x),/explicit source equation mismatch/);
 const noEq=clone(explorer);noEq.sources[0].excerpt=noEq.sources[0].excerpt.replace("Remaining = starting water + addition − withdrawal.","Water remains after withdrawals.");noEq.facts[0].quote="Water remains after withdrawals.";
 const p=make(noEq);assert.equal(p.equationReport.status,"unverified");assert.match(p.document.elements.find(e=>e.id==="equation_verification").text,/not verified/);
 const via=clone(explorer);via.sources[0].excerpt=via.sources[0].excerpt.replace("starting water + addition − withdrawal","Available − withdrawal");via.facts[0].quote="Remaining = Available − withdrawal.";
 assert.equal(make(via).equationReport.status,"unverified");
});
test("Explicit partitions conserve total and never infer mutually exclusive parts from a sum alone",()=>{
 const b=clone(brief);b.partition={total:30,unit:"checks",source:"s",quote:"30 checks passed",parts:["passed","blocked","failed"]};
 // This quote is not an exhaustive-total statement; use the actual source's wording.
 b.sources[0].excerpt="Total: 30 checks. These categories are mutually exclusive. "+b.sources[0].excerpt;b.partition.quote="Total: 30 checks.";
 const p=make(b);assert.equal(p.document.elements.find(e=>e.id==="partition").chart,"partition");assert.ok(!make(brief).document.elements.some(e=>e.chart==="partition"));
 b.partition.parts.pop();assert.throws(()=>make(b),/sum exactly/);
});
test("Qualified relations retain the full sentence and avoid a definite causal arrow",()=>{const s=clone(story);s.sources[0].excerpt=s.sources[0].excerpt.replace("Sunlight supplies","Sunlight does not supply");s.relations[0].quote="Sunlight does not supply panels.";const p=make(s),edge=p.document.elements.find(e=>e.id==="rel_0");assert.equal(edge.arrow,false);assert.equal(edge.dashed,true);assert.equal(p.document.steps[1].note,s.relations[0].quote);});
test("Balance bridge displays actual signed contributions and always conserves its calculated result",()=>{const p=make(explorer);for(const c of explorer.scenario.checks){const q=project(p.document,p.explorer,c.inputs),d=q.document.elements.find(e=>e.id==="comparison");assert.equal(d.chart,"bridge");assert.deepEqual(d.data.map(v=>v.direction),["add","add","subtract","total"]);assert.equal(d.data[0].value+d.data[1].value-d.data[2].value,d.data[3].value);assert.equal(d.data[3].value,c.expected.remain);}});

test("No inferred partition from overlapping counts, preserve explicit missing versus zero",()=>{
 const b=clone(brief);b.sources[0].excerpt="Total: 30 checks. Categories may overlap. "+b.sources[0].excerpt;b.partition={total:30,unit:"checks",source:"s",quote:"Total: 30 checks.",parts:["passed","blocked","failed"]};const p=make(b);assert.ok(!p.document.elements.some(e=>e.chart==="partition"));assert.equal(p.visualReport.partition.status,"comparison-only");
 const raw={question:"Zero or missing?",goal:"overview",sources:[{id:"s",label:"Example",excerpt:"Group A has 0 observations. Group B has no measurement. Missing does not mean zero."}],facts:[{id:"main",source:"s",quote:"Missing does not mean zero."}],takeaway:"main",metrics:[{id:"a",label:"Group A",value:0,unit:"observations",source:"s",quote:"0 observations"},{id:"b",label:"Group B",value:null,unit:"observations",source:"s",quote:"Group B has no measurement."}]};const m=make(raw);assert.deepEqual(m.document.elements.find(e=>e.kind==="chart").data.map(d=>d.value),[0,null]);raw.metrics[1].quote="0 observations";assert.throws(()=>make(raw),/explicit missing-data/);
});
test("Source context expands a partial relation to its actual qualification, rejects cross-sentence edges",()=>{
 const raw=clone(story);raw.sources[0].excerpt=raw.sources[0].excerpt.replace("Sunlight supplies panels.","It is not established that Sunlight supplies panels.");const p=make(raw);assert.equal(p.document.elements.find(e=>e.id==="rel_0").arrow,false);assert.equal(p.document.steps[1].note,"It is not established that Sunlight supplies panels.");
 raw.relations[0]={from:"Sunlight",to:"battery",source:"s",quote:"Sunlight supplies panels. Panels charge the battery with surplus."};assert.throws(()=>make(raw),/one unambiguous source clause/);
});
test("A genuine chain retains every reached node and arrow; omitted supplied caveats return",()=>{
 const raw=clone(story);raw.facts.pop();const p=make(raw);assert.equal(p.visualReport.restoredSourceLimits[0].text,"No energy quantities are specified.");assert.ok(p.document.steps.at(-1).show.includes("f_node_0"));assert.ok(p.document.steps.at(-1).show.includes("rel_0"));assert.ok(p.document.steps.at(-1).show.includes("rel_2"));assert.equal(p.document.elements.find(e=>e.id==="label_1").text,"Panels charge the battery with surplus.");assert.equal(p.document.elements.find(e=>e.id==="label_2").text,"The battery supplies the home later.");assert.ok(p.document.steps.at(-1).show.includes("f_source_limit_0"));
});
test("Explicit named input ranges reject a transposed source range even when every check matches",()=>{
 const raw=clone(explorer);raw.scenario.inputs[0].max=20;raw.scenario.checks=raw.scenario.checks.filter(c=>c.inputs.a<=20);raw.scenario.checks.push({inputs:{a:20,w:0},expected:{remain:50}});assert.throws(()=>make(raw),/input range disagrees/);
});
test("Formula label aliases with exact result ID permit a qualified display label",()=>{
 const raw=clone(explorer);raw.scenario.formulas[1].id="remaining";raw.scenario.formulas[1].label="Remaining water";raw.scenario.results=["remaining"];for(const c of raw.scenario.checks){c.expected.remaining=c.expected.remain;delete c.expected.remain;}assert.equal(make(raw).equationReport.status,"matched");
});

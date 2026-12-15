import test from "node:test";
import assert from "node:assert/strict";
import {compileExplanation} from "../lib/explain.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
import {prepare,evaluate,project} from "../lib/presentation.mjs";
import {portableFromPresentation} from "../lib/delivery.mjs";
import {responseExplorer,authoredStory} from "./fixtures/explanation-art.mjs";
import {inspectExplanation,outcomeGrid} from "../lib/understanding-checks.mjs";

function make(a,legacy=false){
 const raw=lowerExplanationArt(a);
 if(legacy)delete raw.layoutRevision;
 const {mode,...args}=compileExplanation(raw,{evaluate});
 return prepare(mode,args);
}
test("A lead fact is always sourced. Explicit invalid references still fail",()=>{
 const {takeaway,...request}=authoredStory;
 const p=make(request);
 assert.equal(p.document.explanation.takeaway,request.facts[0].id);
 assert.throws(()=>make({...request,takeaway:"missing"}),/reference a fact/);
 assert.throws(()=>make({...request,takeaway:"made up sentence"}));
 assert.ok(inspectExplanation(make({...request,illustrations:[]}),evaluate).findings.some(x=>x.code==="text-only"));
});
test("Earlier explanation layouts round trip. The new layout removes only an exact duplicate",()=>{
 for(const legacy of [false,true]){
  const p=make(responseExplorer,legacy);
  assert.equal(p.document.elements.some(e=>e.id==="formula_area"),legacy);
  assert.ok(portableFromPresentation(p));
  assert.ok(portableFromPresentation(make(authoredStory,legacy)));
 }
 const a=structuredClone(responseExplorer);a.facts[0].quote="Assume a rectangular garden.";
 assert.ok(make(a).document.elements.some(e=>e.id==="formula_area"));
});
test("Independent input changes hold all other variables at initial values",()=>{
 const p=make(responseExplorer);
 const {experiment}=inspectExplanation(p,evaluate);
 assert.deepEqual(experiment.initial,{area:6});
 assert.deepEqual(experiment.changes.map(x=>[x.input,x.atMin.area,x.atMax.area]),[["length",2,10],["width",3,15]]);
 assert.equal(experiment.units.area,"m²");
});
test("All 25 selections map to the correct matrix and preserve single-axis slices",()=>{
 const p=make(responseExplorer),m=p.explorer;
 for(let length=1;length<=5;length++)for(let width=1;width<=5;width++){
  const {document,values}=project(p.document,m,{length,width});
  const chart=document.elements.find(e=>e.id==="response"),grid=outcomeGrid(m,values,chart,evaluate);
  assert.deepEqual([grid.selectedX,grid.selectedY],[length,width]);
  grid.ys.forEach((v,i)=>grid.xs.forEach((u,j)=>assert.equal(grid.rows[i][j],u*v)));
  assert.deepEqual(grid.rows[grid.ys.indexOf(width)],chart.data.map(d=>d.value));
 }
});
test("Grid falls back on large, undefined, or unsuitable input spaces",()=>{
 const p=make(responseExplorer),m=structuredClone(p.explorer),v=evaluate(m),e=p.document.elements.find(e=>e.id==="response");
 assert.equal(outcomeGrid(m,v,{...e,w:200},evaluate),undefined);
 m.variables[0].max=1000;
 assert.equal(outcomeGrid(m,v,e,evaluate),undefined);
 m.variables[0].max=5;m.variables[1].min=0;m.formulas[0].op="divide";
 assert.equal(outcomeGrid(m,v,e,evaluate),undefined);
});
test("New stories have visible first-frame artwork without needing play",()=>{
 const p=make(authoredStory);
 assert.ok(p.document.steps[0].show.includes("beat_art_0"));
 assert.ok(!p.story.semantic.events.some(e=>e.step===0&&e.action==="reveal"));
 assert.equal(make(authoredStory,true).story.semantic.events[0].effect,"rise");
});

test("A prose-only numerical brief prompts a grounded comparison, not fabricated metrics",()=>{
 const raw={mode:"brief",language:"zh",question:"两条航线相差多久？",sources:[{id:"s",label:"船期",excerpt:"快船30分钟。慢船50分钟。"}],
 facts:["快船30分钟","慢船50分钟"].map((quote,i)=>({id:"f"+i,quote,source:"s"}))};
 const review=a=>inspectExplanation(make(a),evaluate).findings;
 assert.ok(review(raw).some(f=>f.code==="text-only"&&f.detail.includes("metrics")));
 const metrics=[30,50].map((value,i)=>({id:"m"+i,value,unit:"分钟",label:i?"慢船":"快船",source:"s",quote:raw.facts[i].quote}));
 assert.equal(review({...raw,metrics}).some(f=>f.code==="text-only"),false);
});

import test from "node:test";
import assert from "node:assert/strict";
import {compileExplanation} from "../lib/explain.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
import {prepare,evaluate} from "../lib/presentation.mjs";
import {portableFromPresentation} from "../lib/delivery.mjs";
import {beatPosition} from "../lib/beat-travel.mjs";
import {inspectExplanation} from "../lib/understanding-checks.mjs";
import {scenarioBounds} from "../lib/scenario-bounds.mjs";
import {lift,printGrid} from "../benchmark/lift-study.mjs";

function make(raw){
 const {mode,...args}=compileExplanation(lowerExplanationArt(raw),{evaluate});
 return prepare(mode,args);
}
test("Story keeps one scene and can seek without accumulating motion",()=>{
 const raw=lift(),p=make(raw);
 const scenes=p.document.elements.filter(e=>e.kind==="sceneGroup");
 assert.deepEqual(scenes.map(s=>s.id),["beat_art_0"]);
 assert.equal(p.document.steps.length,3);
 assert.deepEqual(p.document.explanation.travel,raw.travel);
 assert.ok(portableFromPresentation(p));
 const part=scenes[0].parts.find(v=>v.id==="box");
 for(const [step,time,x] of [[0,0,12],[1,.45,31],[1,1,50],[2,0,50],[2,1,88],[0,0,12]]){
  assert.equal(beatPosition(part,raw.travel.box,step,time)[0]+6,x);
 }
});
test("Travel rejects broken references, invalid bounds and stationary paths",()=>{
 const a=lift(),part=a.illustrations[0].parts.find(e=>e.id==="box");
 const xy=part.box.slice(0,2);
 for(const [travel,message] of [[{ghost:[xy,xy]},/reference/],[{box:[xy]},/reference/],[{box:[xy,xy]},/must move/],[{box:[xy,[99,99]]},/bounds/]])
  assert.throws(()=>make({...a,travel}),message);
 assert.throws(()=>make({...lift("brief"),travel:a.travel}),/Story/);
});
test("Translated display preserves source equation and cannot hide conflicting names or operations",()=>{
 const raw=printGrid(),p=make(raw);
 assert.equal(p.explorer.variables[0].label,"每批张数");
 assert.equal(p.document.explanation.scenario.inputs[0].label,"Sheets");
 const b=inspectExplanation(p,evaluate).experiment.bounds;
 assert.deepEqual([b.states,b.oneInputStates,b.results.z.max,b.results.z.oneInputMax],[30,10,35,21]);
 const d=printGrid();d.scenario.inputs[1].display="每批张数";
 assert.throws(()=>make(d),/duplicate/);
 raw.sources[0].excerpt=raw.sources[0].excerpt.replace("×","÷");
 assert.throws(()=>make(raw),/mismatch/i);
 const e=printGrid();e.scenario.formulas[0].label="Total = Sheets × Runs";
 assert.throws(()=>make(e),/original result name/);
});
test("Finite grid includes interior extrema and counts undefined values without inventing large-grid bounds",()=>{
 const axis={id:"x",min:0,max:4,initial:1,step:1};
 const b=scenarioBounds({variables:[axis]},["y"],(_,v)=>({y:v.x===3?null:4-(v.x-2)**2}));
 assert.deepEqual([b.results.y.max,b.results.y.atMax.x,b.results.y.undefined],[4,2,1]);
 for(const max of [256,1.2])assert.equal(scenarioBounds({variables:[{...axis,max}]},["y"],()=>assert.fail()).complete,false);
});

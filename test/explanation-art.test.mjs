import test from "node:test";
import assert from "node:assert/strict";
import {compileExplanation} from "../lib/explain.mjs";
import {prepare,evaluate,project} from "../lib/presentation.mjs";
import {portableFromPresentation} from "../lib/delivery.mjs";
import {validatePortableWork} from "../lib/portable.mjs";
import {illustratedStory,responseExplorer} from "./fixtures/explanation-art.mjs";
const make=raw=>{const {mode,...args}=compileExplanation(raw,{evaluate});return prepare(mode,args)};
test("Authored vector scenes are anchored, narrated, not evidence; conditional beats contain no inferred arrow",()=>{
 const p=make(illustratedStory);assert.equal(p.mode,"story");assert.equal(p.document.elements.filter(e=>e.kind==="sceneGroup").length,3);
 assert.equal(p.document.elements.filter(e=>e.kind==="path").length,0);assert.equal(p.document.steps.length,3);
 assert.deepEqual(p.document.steps.map(s=>s.note),illustratedStory.facts.map(f=>f.quote));
 assert.ok(p.document.elements.some(e=>e.kind==="text"&&e.text==="Actual amounts depend on conditions."));
 assert.ok(p.document.elements.filter(e=>e.kind==="sceneGroup").every(e=>e.refs.includes("s")&&e.detail.includes("does not establish")&&e.parts.length>=6));
 assert.equal(p.document.art.paper,"#F7F1E4");
 assert.ok(p.document.steps.every((s,i)=>s.show.includes("beat_art_"+i)&&s.show.includes("beat_active_"+i)&&s.show.includes("art_notice")&&s.show.includes("beat_current_"+i)&&[0,1,2].every(j=>j===i?!s.show.includes("beat_caption_"+j):s.show.includes("beat_caption_"+j))));
 assert.equal(p.quality.warnings.length,0);
 const w=portableFromPresentation(p);validatePortableWork(w);
 w.document.elements.find(e=>e.id==="beat_art_0").parts[0].color="#000000";
 assert.throws(()=>validatePortableWork(w),/Explain model\/visual mismatch/);
});
test("Illustration subject must be sourced and used; low contrast rejected",()=>{
 const a=structuredClone(illustratedStory);a.illustrations[0].subject="Unmeasured evaporation rate";assert.throws(()=>make(a),/exact phrase/);
 const b=structuredClone(illustratedStory);b.art.ink=b.art.paper;assert.throws(()=>make(b),/contrast/);
 const c=structuredClone(illustratedStory);c.illustrations.push({...c.illustrations[0],subject:"conditions"});assert.throws(()=>make(c),/Every illustration must be used/);
});
test("Response samples and current marker derive from the same formula in every state",()=>{
 const p=make(responseExplorer);assert.equal(p.equationReport.status,"matched");assert.ok(p.document.elements.find(e=>e.chart==="response"));
 for(let length=1;length<=5;length++)for(let width=1;width<=5;width++){
  const q=project(p.document,p.explorer,{length,width}),chart=q.document.elements.find(e=>e.chart==="response");
  assert.equal(q.values.area,length*width);assert.equal(chart.response.selected,length);assert.equal(chart.data.find(d=>d.xValue===length).value,length*width);
  assert.deepEqual(chart.data.map(d=>d.value),[1,2,3,4,5].map(n=>n*width));
 }
 assert.equal(p.quality.warnings.length,0);
 const w=portableFromPresentation(p);validatePortableWork(w);w.document.elements.find(e=>e.chart==="response").data[0].value=17;assert.throws(()=>validatePortableWork(w),/same scenario model/);
});
test("No response plot for an unverified equation; unsupported source is not claimed verified",()=>{
 const a=structuredClone(responseExplorer);a.sources[0].excerpt=a.sources[0].excerpt.replace("Area = Length × Width.","Area may be calculated.");a.facts[0].quote="Area may be calculated.";
 const p=make(a);assert.equal(p.equationReport.status,"unverified");assert.ok(!p.document.elements.some(e=>e.chart==="response"));
});

test("Low-contrast optional palette tones receive a receipt without mutating geometry or input",()=>{const raw=structuredClone(illustratedStory);raw.art.palette.green="#C9C9C9";raw.art.palette.blue="#EEEEEE";const before=structuredClone(raw);const p=make(raw);assert.deepEqual(raw,before);assert.equal(p.visualReport.art.paletteAdjustments.length,2);assert.ok(p.visualReport.art.paletteAdjustments.every(a=>a.after>=4.5));assert.equal(p.document.explanation.art.palette.green,"#C9C9C9");assert.deepEqual(p.document.elements.find(e=>e.id==="beat_art_0").parts,make(illustratedStory).document.elements.find(e=>e.id==="beat_art_0").parts);validatePortableWork(portableFromPresentation(p));});

import test from "node:test";import assert from "node:assert/strict";
import {compileExplanation} from "../lib/explain.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
import {prepare,evaluate} from "../lib/presentation.mjs";
import {previewDraft} from "../lib/review-workflow.mjs";
import {authoredStory} from "./fixtures/explanation-art.mjs";
const make=raw=>{const {mode,...args}=compileExplanation(lowerExplanationArt(raw),{evaluate});return prepare(mode,args)};
const story=()=>{const a=structuredClone(authoredStory);a.illustrations[0].callouts=[{part:"rain",quote:"Rain",box:[1,4,20,12]},{part:"earth",quote:"soil",box:[76,64,20,12]}];return a};
test("Verbatim callouts are visible only with their scene and are grounded to a named part",()=>{
 const a=story(),p=make(a),first=p.document.steps[0],labels=p.document.elements.filter(e=>e.id.startsWith("beat_art_0_label"));
 assert.equal(labels.length,2);assert.deepEqual(labels.map(e=>e.text),["Rain","soil"]);assert.ok(labels.every(e=>e.refs.includes("s")&&first.show.includes(e.id)&&!p.document.steps[1].show.includes(e.id)));
 assert.ok(p.document.elements.some(e=>e.id==="beat_art_0_leader_0"&&e.arrow===false));
 for(const [patch,re] of [[{part:"unknown"},/existing part/],[{quote:"invented"},/verbatim/],[{box:[90,0,20,20]},/outside/],[{box:[0,0,5,5]},/more room/]]){
  const b=story();Object.assign(b.illustrations[0].callouts[0],patch);assert.throws(()=>make(b),re);
 }
 const c=story();c.illustrations[0].callouts[1].box=c.illustrations[0].callouts[0].box;assert.throws(()=>make(c),/overlap/);
});
test("Every frame keeps all facts visible exactly once as headline or index; missing art shifts index",()=>{
 const a=story();a.illustrations.splice(1,1);const p=make(a);
 assert.deepEqual(p.visualReport.art.beats,{total:3,illustrated:2,unillustrated:[2]});
 for(const [i,s] of p.document.steps.entries()){
  const labels=p.document.elements.filter(e=>e.kind==="text"&&s.show.includes(e.id));
  for(const f of a.facts)assert.equal(labels.filter(e=>e.text===f.quote).length,1,f.quote);
  assert.ok(labels.some(e=>e.text==="Actual amounts depend on conditions."));
  if(i===1){assert.ok(s.moves.length>0);assert.ok(!s.show.some(x=>x.startsWith("beat_plain_")));}
 }
 const b=story();b.facts.push({id:"limit",source:"s",quote:"Actual amounts depend on conditions."});b.takeaway="limit";
 assert.ok(make(b).document.steps.every(s=>s.show.includes("takeaway")));
});
test("Quick preview rejects mixed envelopes or wrong modes and honestly reports unavailable renderer",async()=>{
 assert.equal((await previewDraft({mode:"story",explain:story(),frame:{step:0}})).receipt.status,"unavailable");
 await assert.rejects(previewDraft({mode:"brief",explain:story()}),/mode does not match/);
 await assert.rejects(previewDraft({mode:"story",explain:story(),document:{}}),/mixed create/);
 await assert.rejects(previewDraft({mode:"story",explain:story(),frame:{step:6}}),/outside story/);
});

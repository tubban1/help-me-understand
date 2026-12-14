import test from "node:test";
import assert from "node:assert/strict";
import {arrivalStudy} from "../benchmark/arrival-study.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
import {compileExplanation} from "../lib/explain.mjs";
import {prepare,evaluate} from "../lib/presentation.mjs";
import {portableFromPresentation} from "../lib/delivery.mjs";

function linked(){
 const m=arrivalStudy();
 m.follow=Object.fromEntries(Object.keys(m.travel).slice(1).map(id=>[id,"box"]));
 m.restOn={box:"belt"};
 for(const p of m.illustrations[0].parts.slice(-6))p.box[1]-=8;
 m.travel={box:[[44,40],[72,10]]};
 return m;
}
function make(raw){
 const {mode,...args}=compileExplanation(lowerExplanationArt(raw),{evaluate});
 return portableFromPresentation(prepare(mode,args));
}
test("One route with linked parts yields the exact six-route portable work",()=>{
 const input=linked(),copy=structuredClone(input);
 assert.deepEqual(make(input),make(arrivalStudy()));
 assert.deepEqual(input,copy);
});
test("Reject dangling references, conflicting routes and support overrun",()=>{
 for(const patch of [{follow:{missing:"box"}},{follow:{box:"box"}},{restOn:{box:"box"}},{restOn:{box:"switch"}},{travel:{box:[[25,40],[90,40]]}},{follow:{side:"tape",tape:"box"}},{restOn:{box:"panel"}}])
  assert.throws(()=>make({...linked(),...patch}),/restOn|follow|Unknown scene part/);
});
test("Explicit geometry still guards linked parts at the final pose",()=>{
 const m=linked();
 m.illustrations[0].parts.find(p=>p.id==="side").box[0]=46;
 assert.throws(()=>make(m),/bounds/);
});

import {inspectExplanation} from "../lib/understanding-checks.mjs";
test("Advisories detect detached detail and a support gap without silently rewriting the scene",()=>{
 const m=linked();
 delete m.follow.code;
 delete m.restOn;
 m.travel.box=[[44,27],[72,27]];
 for(const p of m.illustrations[0].parts.slice(-6))p.box[1]+=5;
 function inspect(raw){
  const {mode,...args}=compileExplanation(lowerExplanationArt(raw),{evaluate});
  return inspectExplanation(prepare(mode,args),evaluate);
 }
 const {findings,arrival}=inspect(m);
 assert.ok(findings.some(f=>f.code==="detached-detail"&&f.detail.includes("code")));
 assert.ok(findings.some(f=>f.code==="contact-gap"&&f.detail.includes("belt")));
 assert.deepEqual(arrival.expectedEndOfStep,[0,0,1]);
 assert.deepEqual(inspect(linked()).findings,[]);
});

test("Flag an explicit transition before its event without treating caveats as motion",()=>{
 const raw=linked(),quote="到达时，显示数由0变成1。";
 raw.sources[0].excerpt+=quote;
 raw.facts.push({id:"premature",source:"s",quote});
 const inspect=()=>{const {mode,...args}=compileExplanation(lowerExplanationArt(raw),{evaluate});
  return inspectExplanation(prepare(mode,args),evaluate).findings.some(f=>f.code==="transition-timing")};
 raw.beats[1]="premature";assert.equal(inspect(),true);
 raw.beats[1]="f1";raw.beats[2]="premature";assert.equal(inspect(),false);
});

import {proposeArrivalHold} from "../lib/motion-repair.mjs";
test("A late arrival can be repaired without changing evidence or unbinding details",()=>{
 const raw=linked(),quote="计数从0变为1。";
 raw.sources[0].excerpt+=quote;
 raw.facts.push({id:"trigger",source:"s",quote});
 raw.beats=["f0","trigger","f3"];
 const inspect=model=>{
  const {mode,...args}=compileExplanation(lowerExplanationArt(model),{evaluate});
  return inspectExplanation(prepare(mode,args),evaluate);
 };
 const original=structuredClone(raw),checks=inspect(raw);
 const proposal=proposeArrivalHold(raw,checks);
 assert.deepEqual(raw,original);
 assert.deepEqual(checks.arrival.expectedEndOfStep,[0,0,1]);
 const retry={...raw,travel:proposal.travel},after=inspect(retry);
 assert.deepEqual(after.arrival.expectedEndOfStep,[0,1,1]);
 assert.deepEqual(after.findings,[]);
 assert.equal(proposeArrivalHold(retry,after),undefined);
 assert.equal(proposeArrivalHold({...raw,travel:arrivalStudy().travel},checks),undefined);
});

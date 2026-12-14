import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm,writeFile,readFile,symlink} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {captureFixture,verifyBundle} from "../evaluation/vccf/adapter.mjs";
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+lmS8AAAAASUVORK5CYII=","base64"); // synthetic one-pixel PNG, not real rendering
const render=async()=>({format:"png",data:png.toString("base64"),bytes:png.length,sha256:createHash("sha256").update(png).digest("hex"),observedState:{step:null,time:null,values:{},visibleElementIds:["a"],labels:{a:"Fixture"},narration:null}});
const call=async()=>({structuredContent:{presentation:{mode:"brief",document:{synthetic:true}}}});
const options=out=>({out,runId:"case1",sut:{commit:"a".repeat(40),environment:"synthetic unit"},tool:"create_brief",args:{fixture:true},call,render,samples:[{id:"frame"}]});
async function withTemp(fn){const out=await mkdtemp(join(tmpdir(),"vccf-adapter-test-"));try{await fn(out)}finally{await rm(out,{recursive:true,force:true})}}
test("record and verify exact bytes; unknowns stay null",()=>withTemp(async out=>{const m=await captureFixture(options(out));assert.equal(m.status,"RECORDED");assert.equal(m.source,"fixture");assert.equal(m.schema,"vccf.evidence/0.2");assert.equal(m.budget.usage,null);assert.equal(m.budget.actualBilledCostUsd,null);assert.equal(m.provenance.actualModel,null);assert.equal(m.budget.toolCalls,1);assert.equal(m.budget.localRenderCalls,1);assert.equal(m.sut.model,null);assert.equal(m.observations.actualInteractionTrace,null);assert.deepEqual(m.observations.samples[0].observedState.visibleElementIds,["a"]);assert.equal((await verifyBundle(join(out,"case1"))).files,4)}));
test("failed render is not a successful run",()=>withTemp(async out=>{const m=await captureFixture({...options(out),render:async()=>{throw Error("render failed")}});assert.equal(m.status,"ERROR");assert.equal(m.observations.errors.length,1)}));
test("tamper and duplicate run rejected",()=>withTemp(async out=>{await captureFixture(options(out));await assert.rejects(captureFixture(options(out)));await writeFile(join(out,"case1","frame.png"),"tampered");await assert.rejects(verifyBundle(join(out,"case1")),/integrity mismatch/)}));
test("invalid sample path and duplicate ID rejected",()=>withTemp(async out=>{await assert.rejects(captureFixture({...options(out),samples:[{id:"../escape"}]}));await assert.rejects(captureFixture({...options(out),samples:[{id:"same"},{id:"same"}]}))}));
test("wrong mode is recorded as ERROR",()=>withTemp(async out=>{const m=await captureFixture({...options(out),tool:"create_story"});assert.equal(m.status,"ERROR")}));
test("tampered manifest cannot declare missing frame recorded",()=>withTemp(async out=>{await captureFixture(options(out));const p=join(out,"case1","manifest.json"),m=JSON.parse(await readFile(p));m.files=m.files.filter(x=>x.path!=="frame.png");await writeFile(p,JSON.stringify(m));await assert.rejects(verifyBundle(join(out,"case1")),/missing recorded frame/)}));

test("a valid PNG with wrong displayed state fails capture",()=>withTemp(async out=>{const m=await captureFixture({...options(out),samples:[{id:"frame",time:2}]});assert.equal(m.status,"ERROR");assert.match(m.observations.errors[0].message,/Rendered time mismatch/)}));
test("a valid PNG with no state readback fails capture",()=>withTemp(async out=>{const m=await captureFixture({...options(out),render:async()=>{const {observedState,...r}=await render();return r}});assert.equal(m.status,"ERROR")}));

test("tampered requested state is rejected even with valid observed state",()=>withTemp(async out=>{await captureFixture(options(out));const p=join(out,"case1","manifest.json"),m=JSON.parse(await readFile(p));m.observations.samples[0].requestedState={step:0};m.observations.samples[0].observedState.step=0;await writeFile(p,JSON.stringify(m));await assert.rejects(verifyBundle(join(out,"case1")),/sample plan mismatch/)}));
test("recorded fixture cannot claim billed cost",()=>withTemp(async out=>{await captureFixture(options(out));const p=join(out,"case1","manifest.json"),m=JSON.parse(await readFile(p));m.budget.actualBilledCostUsd=0;await writeFile(p,JSON.stringify(m));await assert.rejects(verifyBundle(join(out,"case1")),/invalid fixture provenance/)}));

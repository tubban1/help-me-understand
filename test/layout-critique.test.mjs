import test from "node:test";import assert from "node:assert/strict";import {createHash} from "node:crypto";
import {compareDrafts} from "../lib/review-workflow.mjs";
import {before,after} from "./fixtures/layout-critique.mjs";
const draft={mode:"brief",comparison:{before,after}};
const state={step:null,time:null,values:{},visibleElementIds:before.document.elements.map(e=>e.id),labels:Object.fromEntries(before.document.elements.map(e=>[e.id,e.text])),narration:null};
function fake(req){const b=Buffer.alloc(34);Buffer.from("89504e470d0a1a0a0000000d49484452","hex").copy(b);b.writeUInt32BE(2,16);b.writeUInt32BE(2,20);b[33]=req.work.document.elements[1].size;return {format:"png",mimeType:"image/png",data:b.toString("base64"),bytes:b.length,sha256:createHash("sha256").update(b).digest("hex"),observedState:state};}
test("compare renders both actual requests, content hashes retained and no aesthetic judgment invented",async()=>{let count=0;const r=await compareDrafts(draft,async req=>{count++;return fake(req)});assert.equal(count,2);assert.equal(r.images.length,2);assert.notEqual(r.receipt.before.workSha256,r.receipt.after.workSha256);assert.equal(r.receipt.pixelsChanged,true);assert.equal(r.receipt.reviewStatus,"requires-review");});
test("changing a fact blocks even before renderer",async()=>{const changed=structuredClone(draft);changed.comparison.after.document.elements[1].text="Direct · 10 min";await assert.rejects(compareDrafts(changed,()=>{throw Error("must not render")}),/changed recorded content/);});
test("same work and unavailable renderer are not comparisons",async()=>{await assert.rejects(compareDrafts({mode:"brief",comparison:{before,after:before}},fake),/must change/);assert.equal((await compareDrafts(draft)).receipt.status,"unavailable");});

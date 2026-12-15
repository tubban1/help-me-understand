import test from "node:test";import assert from "node:assert/strict";
import {normalizeRender,portableFromPresentation,deliveryInfo} from "../lib/delivery.mjs";
import {prepare,exampleExplorer} from "../lib/presentation.mjs";
test("portable work reuses validated canonical document without UI or storage",()=>{
 const p=prepare("explorer",exampleExplorer),w=portableFromPresentation(p);
 assert.equal(w.format,"world2-work-1");assert.deepEqual(normalizeRender({work:w,format:"json"}).work,w);
 assert.equal(deliveryInfo(p).renderStatus,"portable-only");
 assert.throws(()=>normalizeRender({work:w,format:"png",values:{unknown:1}}));
 assert.throws(()=>normalizeRender({work:w,format:"png",time:1}));
 assert.throws(()=>normalizeRender({work:w,format:"json",values:{r:10}}));
});

import {compositionDemo} from "../lib/composition.mjs";
import {timelineFixture} from "./fixtures/timeline.mjs";
test("stepped exports select exact zero-based step; reject mixed and invalid modes",()=>{
 const w=portableFromPresentation(prepare("story",{document:compositionDemo,story:{voice:"silent"}}));
 assert.equal(normalizeRender({work:w,format:"png",step:2}).step,2);
 for(const r of [{step:3},{step:0,time:0},{step:-1},{step:0,format:"json"}])assert.throws(()=>normalizeRender({work:w,format:"png",...r}));
 const t=portableFromPresentation(prepare("story",timelineFixture));assert.equal(normalizeRender({work:t,format:"png",step:0}).step,0);
});

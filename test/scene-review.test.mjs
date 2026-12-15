import test from "node:test";
import assert from "node:assert/strict";
import {markField} from "../lib/mark-field.mjs";
import {checkRevision,revisionKey,liveIssues} from "../lib/rethink.mjs";
import {sceneLight} from "../ui/scene-light.js";
import {authoredStory} from "./fixtures/explanation-art.mjs";
import {compileExplanation,explainWireSchema} from "../lib/explain.mjs";
import {prepare,evaluate} from "../lib/presentation.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
test("Three mark fields retain counts and fit for every supported population",()=>{
 for(const layout of [undefined,"arc","spiral"])for(let n=2;n<=72;n++){
  const points=markField(n,layout);
  assert.equal(points.length,n);
  for(const [i,p] of points.entries()){
   const r=p.size*.5*(Math.abs(Math.cos(p.angle*Math.PI/180))+Math.abs(Math.sin(p.angle*Math.PI/180)));
   assert.ok(p.x-r>0&&p.x+r<360&&p.y-r>30&&p.y+r<310,[layout,n,p.y,r].join(","));
   for(const q of points.slice(i+1))assert.ok(Math.hypot(q.x-p.x,q.y-p.y)>=p.size-.001);
  }
 }
});
test("A redraw must keep content and change geometry",()=>{
 const {mode,...args}=compileExplanation(lowerExplanationArt(explainWireSchema.parse(authoredStory)),{evaluate});
 const p=prepare(mode,args),key=revisionKey(p);
 assert.throws(()=>checkRevision(p,"bad"),/content/);
 p.document.art.paper="#f6f6f6";assert.throws(()=>checkRevision(p,key),/structure/);
 p.document.elements.find(e=>e.kind==="sceneGroup").parts[0].x+=1;
 assert.doesNotThrow(()=>checkRevision(p,key));
 p.document.explanation.question+="?";assert.throws(()=>checkRevision(p,key),/content/);
});
test("Different readouts alone cannot attest to changed scene pixels",()=>{
 const f=(markState,sceneHash)=>({pixelAudit:{region:"live",markState,sceneHash}});
 assert.equal(liveIssues([f(1,"a"),f(3,"a")]).length,1);
 assert.equal(liveIssues([f(1,"a"),f(1,"a")]).length,0);
 assert.equal(liveIssues([f(1,"a"),f(3,"b")]).length,0);
});
test("Lighting is opt-in and respects explicit fills, outlines and masks",()=>{
 const part={color:"#bc6131",w:48,h:12};
 assert.equal(sceneLight(part),undefined);
 for(const layer of [{paint:{}},{stroke:"#111122"},{clipTo:"a"}])assert.equal(sceneLight({...part,...layer},"warm"),undefined);
 assert.notDeepEqual(sceneLight(part,"cool"),sceneLight(part,"warm"));
});

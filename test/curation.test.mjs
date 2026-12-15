import test from "node:test";
import assert from "node:assert/strict";
import {choose,propose} from "../lib/curation.mjs";
import {figureFirst} from "../lib/figure-first.mjs";
import {prepare,evaluate} from "../lib/presentation.mjs";
import {compileExplanation,explainWireSchema} from "../lib/explain.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
import {semanticDigest} from "../lib/creative-director.mjs";
import {authoredStory} from "./fixtures/explanation-art.mjs";
const good={hard:[],tasks:[]},bad={hard:["clipped"],tasks:[]};
const review=(focusY,g="3")=>({status:"sampled",frames:[{frame:{step:0},pixelAudit:{focusY,grid:g.repeat(192)}}]});
test("Do not promote cosmetic duplicates, partial evidence or inconsistent arrivals",()=>{
 const a=review(320),b=review(120,"9");
 assert.equal(choose(a,review(30),good,good),"near-duplicate");
 assert.equal(choose(a,{...b,status:"partial"},good,good),"incomplete");
 b.frames[0].arrivalReadout=3;
 assert.equal(choose(a,b,good,good),"incompatible");
});
test("Visible defects outrank first-screen prominence",()=>{
 const a=review(320),b=review(130,"7");
 assert.equal(choose(a,b,good,good),"earlier-focus");
 assert.equal(choose(a,b,bad,bad),"alternative-needs-revision");
 assert.equal(choose(b,a,bad,good),"repair");
});
test("Keep comparison axes together and do not cut through an overlay",()=>{
 const doc={steps:[],elements:[{id:"takeaway",y:100,h:40},{kind:"chart",y:160,h:150},{kind:"chart",y:326,h:150}]};
 const copy=structuredClone(doc);copy.elements.push({y:150,h:20});
 assert.equal(figureFirst(copy),false);
 assert.equal(figureFirst(doc),true);
 assert.deepEqual(doc.elements.map(e=>e.y),[432,100,266]);
});
test("Validate replacement graphics, preserve the content hash, disclose fallbacks",()=>{
 const raw=explainWireSchema.parse(authoredStory);
 const {mode,...args}=compileExplanation(lowerExplanationArt(raw),{evaluate});
 const p=prepare(mode,args);
 const alt=structuredClone(raw.illustrations);
 assert.equal(propose(p,raw,alt).rejected,"Same visual structure");
 assert.ok(propose(p,raw,[{source:"other"}]).rejected);
 alt[0].parts.find(part=>part.id==="rain").box=[12,6,25,34];
 const {origin,q}=propose(p,raw,alt);
 assert.equal(origin,"agent");assert.equal(semanticDigest(p),semanticDigest(q));
});
import {readView} from "../lib/view-state.mjs";
import {silhouette} from "../lib/unit-silhouette.mjs";
test("Restore valid grid positions only, without changing the initial model",()=>{
 const v=[{min:0,max:48,step:2,initial:4}];
 for(const s of ["-1","49","7","NaN","Infinity","1,2",""])assert.equal(readView(s,v),undefined);
 assert.deepEqual(readView("48",v),[48]);assert.equal(v[0].initial,4);
});
test("A unit mark must enclose readable area without crossing itself",()=>{
 for(const s of ["0,0 10,10 20,20","0,0 100,100 0,80 100,0","url(#clip)","0,0 100,0 101,90"])assert.equal(silhouette(s),undefined);
 assert.ok(silhouette("0,0 100,0 100,100 0,100"));
});
test("Allow separated collinear edges such as two feet",()=>{
 assert.ok(silhouette("14,6 86,6 86,48 98,48 98,85 86,85 86,98 75,98 75,85 25,85 25,98 14,98 14,85 2,85 2,48 14,48"));
});

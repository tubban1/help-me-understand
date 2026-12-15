import test from "node:test";import assert from "node:assert/strict";
import {preparePublic} from "../lib/visual-routing.mjs";
import {authoringKit,preflight} from "../lib/authoring-workflow.mjs";
const base={title:"Shared silhouette",summary:"Illustrative art",canvas:{width:800,height:600},art:{paper:"#F4ECE0",ink:"#202D31"},marks:[{kind:"text",id:"title",box:[30,30,740,50],text:"Shared silhouette",size:32}]};
const sample=()=>{const b=structuredClone(base);b.marks.push({...authoringKit({operators:["sceneGroup"]}).syntax.sceneGroup,box:[200,100,400,400]});return b};
test("Layered scene compact curve, gradient, clip and geometry compile to canonical representation without mutation",()=>{const b=sample(),before=JSON.stringify(b),p=preparePublic("brief",{artboard:b});const [a,c]=p.document.elements[1].parts;assert.equal(a.paint.type,"linear");assert.equal(c.paint.stops.length,2);assert.equal(c.commands[1].op,"C");assert.equal(c.clipTo,"body");assert.equal(JSON.stringify(b),before);assert.equal(preflight({mode:"brief",artboard:b}).ok,true);assert.deepEqual(preparePublic("brief",{document:p.document}).document.elements[1].parts,p.document.elements[1].parts);});
test("Layered scene rejects missing and future clip targets, open paths, clipped masks, ambiguous or invisible fills",()=>{const bad=fn=>{const b=sample();fn(b.marks[1].parts);return()=>preparePublic("brief",{artboard:b});};
 assert.throws(bad(p=>p[1].clipTo="missing"),/earlier unclipped/);
 assert.throws(bad(p=>p.reverse()),/earlier unclipped/);
 assert.throws(bad(p=>{p[0].kind="path";delete p[0].curve;p[0].path=[["M",[5,5]],["L",[90,90]]]}),/closed geometric/);
 assert.throws(bad(p=>p.push({...p[1],id:"third",clipTo:"layer"})),/earlier unclipped/);
 assert.throws(bad(p=>p[0].fill="#123456"),/exactly one/);
 assert.throws(bad(p=>{delete p[0].gradient;p[0].fill="none"}),/visible paint/);
 assert.throws(bad(p=>{p[1].points=[[0,0],[40,0],[50,50]]}),/exactly one|unrecognized_keys/);
});

test("The visible title is not a duplicate of hidden metadata",()=>{const b=sample();assert.ok(!preparePublic("brief",{artboard:b}).quality.warnings.some(w=>w.code==="duplicate_title"));b.marks.push({...b.marks[0],id:"duplicate",box:[30,540,740,50]});assert.ok(preparePublic("brief",{artboard:b}).quality.warnings.some(w=>w.code==="duplicate_title"));});

test("Smooth contour traverses the exact authored points and closes without repeating a vertex",()=>{const b=sample(),part=b.marks[1].parts[0];part.kind="path";part.curve={points:[[10,10],[90,10],[65,50],[90,90],[10,90],[35,50]],closed:true,tension:.4};const r=preparePublic("brief",{artboard:b}),c=r.document.elements[1].parts[0].commands;assert.deepEqual(c[0],{op:"M",to:part.curve.points[0]});assert.deepEqual(c.filter(v=>v.op==="C").map(v=>v.to),[...part.curve.points.slice(1),part.curve.points[0]]);assert.equal(c.at(-1).op,"Z");assert.ok(c.filter(v=>v.op==="C").every(v=>[...v.control,...v.control2].every(x=>x>=0&&x<=100)));part.curve.points.push(part.curve.points[0]);assert.throws(()=>preparePublic("brief",{artboard:b}),/distinct/);});

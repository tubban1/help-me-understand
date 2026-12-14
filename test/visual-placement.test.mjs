import test from "node:test";
import assert from "node:assert/strict";
import {compileExplanation} from "../lib/explain.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
import {prepare,evaluate} from "../lib/presentation.mjs";
const source="A sample sits inside a chamber. A handle lies above the chamber. The exterior clearance is not measured.";
const part=(id,box,fill)=>({id,kind:"rect",box,fill});
const fixture=()=>({question:"How is a sample positioned?",goal:"overview",sources:[{id:"s",label:"Supplied",excerpt:source}],facts:[{id:"f",source:"s",quote:"A sample sits inside a chamber."},{id:"h",source:"s",quote:"A handle lies above the chamber."}],takeaway:"f",illustrations:[{source:"s",subject:"A sample sits inside a chamber.",parts:[part("chamber",[25,30,50,55],"#DDDDDD"),part("sample",[35,45,20,20],"#556677"),part("handle",[35,8,20,16],"#994422")],placements:[{a:"sample",b:"chamber",relation:"inside",quote:"A sample sits inside a chamber."},{a:"handle",b:"chamber",relation:"above",quote:"A handle lies above the chamber."}],callouts:[{part:"sample",quote:"sample",box:[0,35,20,12]}]}]});
const make=a=>{const {mode,...p}=compileExplanation(lowerExplanationArt(a),{evaluate});return prepare(mode,p)};
test("Author-declared placement checks use whole box and source phrase, not centres",()=>{
 const a=fixture(),p=make(a);assert.equal(p.visualReport.art.placementChecks,2);
 assert.equal(p.document.elements.filter(e=>e.kind==="text"&&e.text===a.facts[0].quote).length,1);
 for(const mutate of [x=>x.parts[1].box=[23,45,20,20],x=>x.parts[2].box=[35,22,20,16],x=>x.placements[0].a="missing",x=>x.placements[0].quote="Not supplied",x=>x.placements[0].b="sample"]){const v=fixture();mutate(v.illustrations[0]);assert.throws(()=>make(v),/placement/);}
});
test("Clearance checks reject crossing a side, even if centre is on correct side",()=>{
 const a=fixture(),i=a.illustrations[0];i.placements=[{a:"sample",b:"chamber",relation:"left",quote:"A sample sits inside a chamber."}];i.parts[1].box=[9,45,18,10];assert.throws(()=>make(a),/clearance/);i.parts[1].box=[5,45,18,10];assert.equal(make(a).visualReport.art.placementChecks,1);
});

test("Callout leader for a rectangle stops at its outside edge",()=>{
 const p=make(fixture()),scene=p.document.elements.find(e=>e.kind==="sceneGroup"),leader=p.document.elements.find(e=>e.id==="illustration_0_leader_0"),target=scene.parts.find(e=>e.id==="sample");
 const [px,py]=leader.points[0],x=leader.x+leader.w*px/100,y=leader.y+leader.h*py/100;
 assert.ok(Math.abs(x-(scene.x+scene.w*target.x/100))<1e-6);
 assert.ok(y>=scene.y+scene.h*target.y/100&&y<=scene.y+scene.h*(target.y+target.h)/100);
});

import test from "node:test";
import assert from "node:assert/strict";
import {compileArtboard} from "../lib/artboard.mjs";
import {compileExplanation} from "../lib/explain.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
import {lowerSceneParts,sceneAuthorExample} from "../lib/scene-authoring.mjs";
import {evaluate,prepare} from "../lib/presentation.mjs";
import {portableFromPresentation} from "../lib/delivery.mjs";
import {validatePortableWork} from "../lib/portable.mjs";
const parts=[
 {id:"body",kind:"path",box:[8,8,84,84],curve:{points:[[50,0],[95,30],[85,85],[25,100],[0,35]],tension:.7},gradient:{colors:["#233D48","#5B9186","#E6BD8C"],angle:35}},
 {id:"stratum",kind:"path",box:[0,48,100,48],points:[[0,20],[40,0],[100,45],[100,100],[0,100]],fill:"#B17B58",clipTo:"body"},
 {id:"light",kind:"path",box:[15,15,65,38],path:[["M",[0,90]],["C",[20,5],[70,0],[100,25]]],stroke:"#F4E8D2",fill:"none",strokeWidth:1.2,clipTo:"body"},
 {id:"grain",kind:"ellipse",box:[45,43,8,12],fill:"#E8C8A2",opacity:.8,clipTo:"body"}
];
const board=()=>({title:"Layered material",summary:"Illustration of layers, not measured geometry.",canvas:{width:800,height:600},art:{paper:"#FFFFFF",ink:"#202020"},marks:[{id:"headline",kind:"text",box:[24,20,750,60],text:"Layered material"},{id:"scene",kind:"sceneGroup",box:[100,100,500,350],label:"Layered material",parts:structuredClone(parts)}]});
const explanation=()=>({question:"What does a layered material look like?",goal:"overview",sources:[{id:"s1",label:"Supplied example",excerpt:"A layered material contains several strata. Geometry is illustrative."}],facts:[{id:"f1",source:"s1",quote:"A layered material contains several strata."},{id:"f2",source:"s1",quote:"Geometry is illustrative."}],takeaway:"f1",illustrations:[{source:"s1",subject:"layered material",parts:structuredClone(parts)}]});
test("One author payload yields identical canonical scene geometry in advanced and explain",()=>{
 const b=board(),e=explanation(),b0=structuredClone(b),e0=structuredClone(e);
 const advanced=compileArtboard(b).elements.find(x=>x.kind==="sceneGroup");
 const {mode,...raw}=compileExplanation(lowerExplanationArt(e),{evaluate}),quick=prepare(mode,raw);
 const scene=quick.document.elements.find(x=>x.kind==="sceneGroup");
 assert.deepEqual(scene.parts,advanced.parts);assert.deepEqual(scene.parts,lowerSceneParts(parts));
 assert.deepEqual(b,b0);assert.deepEqual(e,e0);
 assert.deepEqual(scene.refs,["s1"]);assert.match(scene.detail,/does not establish/);
 assert.ok(scene.parts[0].paint.stops.length===3&&scene.parts[0].commands.some(x=>x.op==="C"));
 assert.equal(scene.parts[1].clipTo,"body");
 validatePortableWork(portableFromPresentation(quick));
});
test("Shared public syntax rejects ambiguous paints, unsafe fields, invalid geometry and obsolete aliases",()=>{
 for(const [patch,re] of [[{fill:"#FFFFFF"},/exactly one/],[{points:[[0,0],[1,1],[2,0]]},/exactly one/],[{color:"#112233"},/Unrecognized/],[{box:[90,0,20,10]},/outside local scene/],[{script:"alert(1)"},/Unrecognized/]]){
  const b=board(),e=explanation();Object.assign(b.marks[1].parts[0],patch);Object.assign(e.illustrations[0].parts[0],patch);
  assert.throws(()=>compileArtboard(b),re);assert.throws(()=>lowerExplanationArt(e),re);
 }
 assert.throws(()=>lowerSceneParts([{...parts[1],clipTo:"missing"}]),/earlier unclipped/);
 assert.throws(()=>lowerSceneParts([{id:"bad",kind:"path",box:[0,0,100,100],path:[["M",[0,0]],["C",[1,2],[3,4]]],stroke:"#112233"}]),/Invalid/);
});
test("Shared example is executable, single-part illustration supported, canonical model not author aliases",()=>{
 assert.equal(lowerSceneParts(sceneAuthorExample).length,2);
 const e=explanation();e.illustrations[0].parts=[{id:"single",kind:"ellipse",box:[15,20,70,60],fill:"#448899"}];
 const {mode,...raw}=compileExplanation(lowerExplanationArt(e),{evaluate}),p=prepare(mode,raw);
 const part=p.document.explanation.illustrations[0].parts[0];
 assert.equal(part.color,"#448899");assert.equal(part.x,15);assert.ok(!("box" in part));
 const work=portableFromPresentation(p);work.document.elements.find(x=>x.kind==="sceneGroup").parts[0].color="#FF0000";
 assert.throws(()=>validatePortableWork(work),/Explain model\/visual mismatch/);
});

test("Exact printed caption avoids duplicate paragraph without erasing source facts",()=>{
 const e=explanation();e.illustrations[0].subject=e.facts[1].quote;
 const {mode,...raw}=compileExplanation(lowerExplanationArt(e),{evaluate}),p=prepare(mode,raw);
 assert.equal(p.document.elements.filter(x=>x.kind==="text"&&x.text===e.facts[1].quote).length,1);
 assert.equal(p.document.explanation.facts.length,2);
 const distinct=explanation();distinct.illustrations[0].subject="Geometry";const {mode:m,...a}=compileExplanation(lowerExplanationArt(distinct),{evaluate});
 assert.ok(prepare(m,a).document.elements.some(x=>x.kind==="text"&&x.text===distinct.facts[1].quote));
});
test("Actor, open strokes and 32-part budget work in both paths",()=>{
 const person={id:"person",kind:"actor",box:[20,10,40,80],label:"Observer",skin:"#D9A278",clothing:"#35596F",ink:"#172532",hair:"#48372D",arms:[[10,42],[80,35]],feet:[[30,96],[70,96]]};
 const line={id:"line",kind:"path",box:[10,20,70,30],points:[[0,50],[100,50]],stroke:"#35495E",fill:"none"};
 const many=[person,line,...Array.from({length:30},(_,i)=>({id:"dot"+i,kind:"ellipse",box:[2+i%10*9,2+Math.floor(i/10)*9,4,4],fill:"#ADC3B5"}))];
 const b=board(),e=explanation();b.marks[1].parts=many;e.illustrations[0].parts=many;
 const {mode,...a}=compileExplanation(lowerExplanationArt(e),{evaluate}),p=prepare(mode,a);
 assert.deepEqual(p.document.elements.find(x=>x.kind==="sceneGroup").parts,compileArtboard(b).elements.find(x=>x.kind==="sceneGroup").parts);
 assert.equal(lowerSceneParts(many)[1].commands.at(-1).op,"L");
 assert.throws(()=>lowerSceneParts([{...line,closed:true}]),/at least three/);
 assert.throws(()=>lowerSceneParts([{...line,stroke:undefined}]),/visible stroke/);
 e.illustrations=Array.from({length:4},()=>({source:"s1",subject:"material",parts:many}));
 assert.throws(()=>lowerExplanationArt(e),/96 scene parts/);
});

import test from "node:test";import assert from "node:assert/strict";import {compileArtboard,artboardExample} from "../lib/artboard.mjs";import {prepare} from "../lib/presentation.mjs";import {visualGuide} from "../lib/visual-guide.mjs";
const absolute=(e,p)=>[e.x+p[0]*e.w/100,e.y+p[1]*e.h/100];
test("Artboard compiles shared endpoints exactly, preserves refs and auto bounds",()=>{const d=compileArtboard(artboardExample),a=d.elements[0],b=d.elements[1];assert.deepEqual(absolute(a,a.commands.at(-1).to),[590,250]);assert.deepEqual(absolute(b,b.commands.at(-1).to),[590,250]);assert.deepEqual(a.refs,["given"]);assert.ok(a.w>=8&&a.h>=8);assert.deepEqual(prepare("brief",{artboard:artboardExample}).document,d)});
test("Thin horizontal line and simple fills compile, bounds reject overflow and unknown anchors",()=>{const a=structuredClone(artboardExample);a.marks[0].commands=[["M",[50,100]],["L",[650,100]]];let e=compileArtboard(a).elements[0];assert.equal(e.h,8);assert.deepEqual(absolute(e,e.commands[1].to),[650,100]);a.marks[0].commands[1][1]="missing";assert.throws(()=>compileArtboard(a),/Unknown anchor/);a.marks[0].commands[1][1]=[799,100];assert.throws(()=>compileArtboard(a),/outside canvas/);a.marks[0].commands[1][1]=[650,100];a.marks[0].script="alert(1)";assert.throws(()=>compileArtboard(a))});
test("Artboard supports Story and Explorer references without new tools",()=>{let a=structuredClone(artboardExample);a.steps=[{title:"First",show:["a","title"]},{title:"Together",show:a.marks.map(m=>m.id)}];assert.equal(prepare("story",{artboard:a,story:{direction:"cinematic"}}).document.steps.length,2);assert.equal(prepare("explorer",{artboard:artboardExample,explorer:{variables:[{id:"n",label:"Example",min:0,max:100,step:1,initial:20}],bindings:[{element:"label",field:"text",value:"n"}]}}).mode,"explorer");assert.throws(()=>prepare("brief",{artboard:artboardExample,document:compileArtboard(artboardExample)}),/exactly one/)});
test("Artboard guide example is executable and count glyphs remain exact",()=>{assert.ok(compileArtboard(visualGuide("creative",undefined,"artboard").example.artboard));const a=structuredClone(artboardExample);a.marks.push({id:"seeds",kind:"count",box:[50,90,250,300],label:"Example seeds",unit:"seeds",count:12,color:"#E8B06C"});const e=compileArtboard(a).elements.at(-1);assert.equal(e.role,"count");assert.equal(e.count,12)});

test("Wide brush strokes and pixel count sizes are explicit; only decoration may bleed",()=>{const a=structuredClone(artboardExample);a.marks[0].strokeWidth=42;assert.equal(compileArtboard(a).elements[0].stroke,42);a.marks[0].commands=[["M",[0,120]],["L",[800,120]]];assert.throws(()=>compileArtboard(a),/outside canvas/);a.marks[0].bleed=true;assert.throws(()=>compileArtboard(a),/decorative/);a.marks[0].refs=[];assert.equal(compileArtboard(a).elements[0].x,0);a.marks.push({kind:"count",id:"count",box:[100,100,200,246],count:12,label:"Seeds",unit:"seeds",color:"#E8B06C",size:30});assert.equal(compileArtboard(a).elements.at(-1).appearance.size,.15);});
test("Independent author envelope isolates invalid JSON, retains missing tasks and exact failure reason",async()=>{const {unpackWorks}=await import("./creative-quality/round4/packets.mjs");const tasks=[{id:"a"},{id:"b"},{id:"c"}];const r=unpackWorks({works:[{id:"a",artboardJson:'{"title":"Good"}'},{id:"b",artboardJson:'{"x":seventy}'}]},tasks);assert.deepEqual(r[0].artboard,{title:"Good"});assert.match(r[1].error,/Artwork JSON/);assert.equal(r[2].error,"Missing/duplicate task");assert.equal(unpackWorks({authorError:"Timed out"},tasks)[0].error,"Timed out");});

test("Local geometry, polygon shorthand and gradient compile identically to explicit vectors",()=>{
 const a=structuredClone(artboardExample),b=structuredClone(a);
 a.marks[0]={id:"a",kind:"path",box:[100,100,400,200],points:[[0,100],[50,0],[100,100]],closed:true,gradient:{colors:["#152936","#8AD4CA","#F4E6C8"],angle:90},refs:["given"]};
 b.marks[0]={id:"a",kind:"path",commands:[["M",[100,300]],["L",[300,100]],["L",[500,300]],["Z"]],paint:{type:"linear",from:[50,0],to:[50,100],stops:[{at:0,color:"#152936"},{at:.5,color:"#8AD4CA"},{at:1,color:"#F4E6C8"}]},refs:["given"]};
 assert.deepEqual(compileArtboard(a),compileArtboard(b));
 assert.ok(JSON.stringify(a.marks[0]).length<JSON.stringify(b.marks[0]).length);
 a.marks[0]={id:"a",kind:"path",box:[100,100,400,200],commands:[["M",[0,50]],["C",[20,0],[80,100],[100,50]]],stroke:"#F4E6C8"};
 const e=compileArtboard(a).elements[0];
 assert.deepEqual(absolute(e,e.commands[1].to),[500,200]);
 assert.deepEqual(absolute(e,e.commands[1].control),[180,100]);
});
test("Compact authoring rejects ambiguous inputs, out-of-bounds local geometry and unknown code",()=>{
 const a=structuredClone(artboardExample),m={id:"a",kind:"path",box:[100,100,400,200],points:[[0,0],[100,100]],stroke:"#F4E6C8"};
 const bad=[
  [{commands:[["M",[0,0]],["L",[100,100]]]},/exactly one/],
  [{points:[[0,0],[101,100]]},/0–100/],
  [{points:["left",[100,100]]},/not anchors/],
  [{box:[500,100,400,200]},/box outside canvas/],
  [{closed:true},/three points/],
  [{gradient:{colors:["#152936","#F4E6C8"]},fill:"#FFFFFF"},/exactly one/],
  [{script:"alert(1)"},/Unrecognized/]
 ];
 for(const [patch,re] of bad){a.marks[0]={...m,...patch};assert.throws(()=>compileArtboard(a),re);}
});

const surfaceBoard=()=>({title:"Abstract relief study",summary:"Fictional folded surfaces, no measured content.",canvas:{width:800,height:500},art:{paper:"#141E2A",ink:"#F0E8D7"},marks:[
 {kind:"sceneGroup",id:"depth",label:"Layered plinth",box:[70,100,650,350],parts:[{id:"side",role:"object",kind:"path",box:[5,10,90,80],points:[[0,10],[75,0],[100,25],[90,100],[0,80]],fill:"#303D4F"}]},
 {kind:"material_surface",id:"fold",label:"Copper fold",box:[200,110,400,300],material:"metal",shape:"vector",points:[[0,10],[70,0],[100,40],[70,100],[0,80]],color:"#A76B4C",light:{angle:-35,roughness:.28,metalness:.8,relief:.5}},
 {kind:"text",id:"title",box:[70,25,650,60],text:"Folded light",size:35}
]});
test("Compact spatial parts and physical material compile to strict canonical geometry",()=>{
 const a=surfaceBoard(),d=compileArtboard(a),[g,m]=d.elements;
 assert.equal(g.parts[0].x,5);assert.equal(g.parts[0].commands.at(-1).op,"Z");
 assert.equal(m.physics.type,"lighting");assert.equal(m.physics.lightAngle,-35);assert.equal(m.physics.metalness,.8);
 assert.match(m.highlight,/^#[0-9a-f]{6}$/i);assert.match(m.shadow,/^#[0-9a-f]{6}$/i);
 const b=structuredClone(a);b.marks[1].physics={type:"lighting"};assert.throws(()=>compileArtboard(b),/no explicit physics/);
 b.marks[1]=structuredClone(a.marks[1]);b.marks[1].shape="ellipse";assert.throws(()=>compileArtboard(b),/vector shape/);
 b.marks[1]=structuredClone(a.marks[1]);b.marks[0].parts[0].box=[10,20,95,80];assert.throws(()=>compileArtboard(b),/outside local scene/);
});
test("Bounded visual revision changes only target geometry and protects facts and labels",()=>{
 const a=surfaceBoard(),before=compileArtboard(a),b=structuredClone(a);
 b.revisions=[{id:"fold",scope:"decorative",purpose:"Refine light direction",set:{light:{angle:70,elevation:32,roughness:.5}}}];
 const after=compileArtboard(b);assert.deepEqual(before.elements[0],after.elements[0]);assert.deepEqual(before.elements[2],after.elements[2]);assert.equal(after.elements[1].physics.lightAngle,70);assert.equal(a.marks[1].light.angle,-35);assert.equal(after.elements[1].label,before.elements[1].label);
 b.revisions[0].set={label:"Changed claim"};assert.throws(()=>compileArtboard(b),/visual properties/);
 b.revisions[0].set={light:{angle:70}};b.sources=[{id:"s",label:"Source"}];assert.throws(()=>compileArtboard(b),/evidence-free/);
 b.sources=[];b.revisions[0].id="title";assert.throws(()=>compileArtboard(b),/decorative geometry/);
 b.revisions[0].id="fold";b.revisions[0].set={light:{angle:70},physics:{type:"lighting"}};assert.throws(()=>compileArtboard(b),/Ambiguous revision/);
});

test("Named nested frames compose box-based elements into canonical geometry without copying or changing facts",()=>{
 const root={title:"Frame study",summary:"Explicit illustrative geometry",canvas:{width:800,height:600},art:{paper:"#101925",ink:"#F5EBDD"},marks:[
 {id:"a",kind:"rect",box:[10,10,50,50],fill:"#497889",refs:["given"]},
 {id:"b",kind:"ellipse",box:[10,10,50,50],fill:"#A76B4C"},
 {id:"label",kind:"text",box:[20,20,500,60],text:"A label"}
 ],sources:[{id:"given",label:"Illustrative"}],frames:[{id:"outer",box:[10,20,80,60],members:["a"]},{id:"inner",parent:"outer",box:[25,25,50,50],members:["b"]}]};
 const d=compileArtboard(root),abs=structuredClone(root);delete abs.frames;abs.marks[0].box=[144,156,320,180];abs.marks[1].box=[272,228,160,90];
 assert.deepEqual(d,compileArtboard(abs));assert.deepEqual(root.marks[0].box,[10,10,50,50]);assert.deepEqual(d.elements[0].refs,["given"]);
 const bad=structuredClone(root);bad.frames[1].parent="missing";assert.throws(()=>compileArtboard(bad),/precede/);
 bad.frames[1].parent="outer";bad.frames[1].members=["a"];assert.throws(()=>compileArtboard(bad),/unique box-based/);
 bad.frames[1].members=["b"];bad.marks[1].center=[30,30];assert.throws(()=>compileArtboard(bad),/box only/);
 bad.marks[1].center=undefined;bad.frames[1].box=[80,0,50,50];assert.throws(()=>compileArtboard(bad),/Invalid or duplicate frame/);
});

test("Compact count preserves missing separately from observed zero",()=>{const a=structuredClone(artboardExample);for(const [id,count] of [["missing",null],["zero",0]])a.marks.push({kind:"count",id,box:[100,100,200,246],count,label:id,unit:"seeds",color:"#E8B06C"});const d=compileArtboard(a);assert.equal(d.elements.find(e=>e.id==="missing").count,null);assert.equal(d.elements.find(e=>e.id==="zero").count,0);assert.throws(()=>compileArtboard({...a,marks:a.marks.map(m=>m.id==="missing"?{...m,count:-1}:m)}));});

test("Local pixel paths and small ellipse boxes preserve geometry without guessing",()=>{
 const a=structuredClone(artboardExample);
 a.marks=[{id:"line",kind:"path",box:[80,120,400,80],coordinateSpace:"local-pixels",commands:[["M",[0,20]],["L",[400,20]]],stroke:"#E8B06C"},{id:"grain",kind:"ellipse",box:[320,160,5,5],fill:"#F4E6C8"}];
 const b=structuredClone(a);delete b.marks[0].coordinateSpace;b.marks[0].commands=[["M",[0,25]],["L",[100,25]]];
 assert.deepEqual(compileArtboard(a),compileArtboard(b));
 b.marks[0].commands=[["M",[0,20]],["L",[400,20]]];assert.throws(()=>compileArtboard(b),/coordinate space/);
});

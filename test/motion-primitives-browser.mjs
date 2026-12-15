import {clickExport,openEditor} from "./fixtures/chrome-controls.mjs";
import {chromium,firefox,webkit} from "playwright-core";
import {spawn} from "node:child_process";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {compileSemantic,semanticState,semanticCamera} from "../lib/semantic-story.mjs";
import {orbitPosition} from "../lib/motion-primitives.mjs";
const base=process.env.VISUAL_TEST_URL||"http://127.0.0.1:4182",child=process.env.VISUAL_TEST_URL?null:spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","inherit"]});
const out=process.env.VIS_OUT||"/tmp/w2v-motion-next";await mkdir(out,{recursive:true});let browser;
const document={title:"Motion language",summary:"Illustrative geometry and formulas",style:"clean",canvas:{width:800,height:480},elements:[
 {kind:"path",id:"route",x:100,y:80,w:600,h:200,points:[[0,0],[0,100],[100,100]],arrow:true},
 {kind:"shape",id:"signal",x:80,y:60,w:40,h:40,shape:"ellipse",fill:"solid",tone:"green"},
 {kind:"shape",id:"rotate",x:300,y:100,w:60,h:60,shape:"rect",tone:"blue"},
 {kind:"vector",id:"vector",x:100,y:320,w:200,h:120,commands:[{op:"M",to:[0,0]},{op:"L",to:[100,100]}],tone:"violet"},
 {kind:"math",id:"eq1",x:420,y:320,w:280,h:100,tex:"x+x",label:"x plus x"},
 {kind:"math",id:"eq2",x:420,y:320,w:280,h:100,tex:"2x",label:"two x"}
],steps:[{title:"Observe",note:"Observe the signal and shape.",show:["route","signal","rotate","vector"]},{title:"Change",note:"Change the formula.",show:["route","signal","rotate","vector","eq1","eq2"]}]};
const events=[{step:0,at:"Observe",id:"signal",action:"follow",path:"route",duration:2},
 {step:0,at:"Observe",id:"rotate",action:"transform",rotation:90,scale:1.5,duration:2},
 {step:0,at:"Observe",id:"vector",action:"morph",commands:[{op:"M",to:[0,100]},{op:"L",to:[100,0]}],duration:2},
 {step:0,at:"Observe",id:"rotate",action:"camera",zoom:1.5,duration:2},
 {step:1,at:"Change",id:"eq1",action:"replace",target:"eq2",duration:1.5},
 {step:1,at:"Change",id:"eq2",action:"camera",zoom:1,duration:1.5}];
const space={title:"Orbit a scene",summary:"Illustrative solids",canvas:{width:800,height:480},elements:[{kind:"engine",id:"space",x:20,y:20,w:760,h:400,scene:{type:"space",title:"Geometry",nodes:[{id:"a",label:"Sphere",x:35,y:50,z:50,solid:"sphere",dimensions:[2,2,2]},{id:"b",label:"Cylinder",x:65,y:50,z:50,solid:"cylinder",dimensions:[1.5,2,1.5],tone:"positive"}],edges:[]}},{kind:"text",id:"label",x:20,y:435,w:760,h:30,text:"Illustrative geometry"}],steps:[{title:"Orbit",note:"Orbit around the solids.",show:["space","label"]},{title:"Hold",show:["space","label"]}]};
async function rpc(method,params={}){const r=await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})}),j=(await r.json()).result;assert.ok(j&&!j.isError,JSON.stringify(j).slice(0,900));return j}
try{
 if(child)await new Promise((r,j)=>{const t=setTimeout(()=>j(Error("startup")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);r()}});child.once("exit",j)});
 const list=await rpc("tools/list");assert.deepEqual(list.tools.map(t=>t.name).sort(),["create_brief","create_explorer","create_story","explain","get_visual_guide"]);const guide=await rpc("tools/call",{name:"get_visual_guide",arguments:{topic:"story",section:"motion:follow"}});assert.equal(guide.structuredContent.schema.properties.action.const,"follow");console.log("PASS real focused guide");
 const name=process.env.VIS_BROWSER||"chromium";browser=await ({chromium,firefox,webkit})[name].launch(name==="chromium"?{executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]}:{headless:true});
 const p=await browser.newPage({viewport:{width:1000,height:900},acceptDownloads:true,reducedMotion:"reduce"}),errors=[];p.on("pageerror",e=>errors.push(e.message));const results=[];
 async function show(doc,events){const result=await rpc("tools/call",{name:"create_story",arguments:{document:doc,story:{voice:"silent",semantic:{events}}}});await p.goto(base);await p.evaluate(result=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:result}}})),result);await p.locator(".composition").waitFor();const pres=result.structuredContent.presentation;return {doc:pres.document,c:compileSemantic(pres.story.semantic,pres.document)}}
 const seek=t=>p.getByRole("slider",{name:"Timeline position"}).fill(String(t));
 const element=id=>p.locator('[data-element="'+id+'"]');
 const picture=p.locator(".canvas-viewport > svg");
 let x=await show(document,events);await p.waitForFunction(()=>document.querySelector('[data-element="eq2"]')?.dataset.mathState==="ready");
 const capture=async()=>({signal:await element("signal").evaluate(g=>[g.transform.baseVal.consolidate().matrix.e,g.transform.baseVal.consolidate().matrix.f]),rotation:+await element("rotate").getAttribute("data-motion-rotation"),scale:+await element("rotate").getAttribute("data-motion-scale"),vector:await element("vector").locator('[data-renderer="vector"]').getAttribute("d"),camera:(await picture.getAttribute("viewBox")).split(" ").map(Number)});
 await seek(1);const m=await capture();assert.deepEqual(m.signal,[280,260]);assert.equal(m.rotation,45);assert.equal(m.scale,1.25);assert.equal(m.vector,"M 0 60 L 200 60");assert.ok(m.camera[2]<800);await p.screenshot({path:out+"/"+name+"-motion-mid.png",fullPage:true});
 const [svg]=await Promise.all([p.waitForEvent("download"),clickExport(p,"Export SVG")]);await svg.saveAs(out+"/"+name+"-motion-mid.svg");const raw=await readFile(out+"/"+name+"-motion-mid.svg","utf8");assert.ok(raw.includes('viewBox="'+m.camera.join(" ")+'"'));assert.ok(raw.includes('M 0 60 L 200 60'));
 await seek(2);const end=await capture();assert.deepEqual(end.signal,[680,260]);assert.equal(end.rotation,90);await seek(1);assert.deepEqual(await capture(),m);
 await seek(x.c.cues[1]+.75);assert.equal(await element("eq1").evaluate(g=>g.style.opacity),"0.5");assert.equal(await element("eq2").evaluate(g=>g.style.opacity),"0.5");await seek(x.c.duration);assert.equal(await element("eq1").evaluate(g=>g.style.opacity),"0");assert.equal(await element("eq2").evaluate(g=>g.style.opacity),"1");assert.equal(await picture.getAttribute("viewBox"),"0 0 800 480");await p.screenshot({path:out+"/"+name+"-formula-end.png",fullPage:true});results.push(m);console.log("PASS",name,"native path, transform, morph, replacement, camera, reverse seek and SVG");
 if(name==="chromium"&&process.env.VIS_MP4==="1"){const [v]=await Promise.all([p.waitForEvent("download",{timeout:120000}),clickExport(p,"Export MP4 (30 FPS)")]);await v.saveAs(out+"/native-motion.mp4");const {Input,BufferSource,ALL_FORMATS}=await import("mediabunny"),media=new Input({source:new BufferSource(new Uint8Array(await readFile(out+"/native-motion.mp4"))),formats:ALL_FORMATS}),track=await media.getPrimaryVideoTrack(),stats=await track.computePacketStats();assert.equal(stats.packetCount,Math.ceil(x.c.duration*30));assert.equal(await track.getCodec(),"avc");console.log("PASS native motion MP4",stats.packetCount,"frames");media.dispose()}
 x=await show(space,[{step:0,at:"Orbit",id:"space",action:"orbit",azimuth:90,elevation:0,distance:12,duration:2}]);
 await p.waitForFunction(()=>document.querySelector('[data-engine-element="space"] .engine-mount')?.__visualEvidence);
 const camera=()=>p.evaluate(()=>document.querySelector('[data-engine-element="space"] .engine-mount').__visualEvidence().interaction.camera);
 for(const time of [0,1,2,x.c.duration,1]){await seek(time);const actual=await camera(),expected=orbitPosition(semanticState(x.c,x.doc,time<x.c.cues[1]?0:1,time).get("space").orbit);assert.ok(actual.every((v,i)=>Math.abs(v-expected[i])<.001),JSON.stringify({actual,expected}));}
 await p.screenshot({path:out+"/"+name+"-orbit.png",fullPage:true});console.log("PASS",name,"real Three camera orbit and reverse seek");assert.deepEqual(errors,[]);await writeFile(out+"/"+name+"-report.json",JSON.stringify({results,errors},null,2));
}finally{await browser?.close();child?.kill()}

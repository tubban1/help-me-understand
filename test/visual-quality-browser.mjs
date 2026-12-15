import {chartFixtureArgs} from "./fixtures/public-chart-decision.mjs";
import {chromium} from "playwright-core";import {spawn} from "node:child_process";import {writeFile,mkdir} from "node:fs/promises";import assert from "node:assert/strict";import {mixedDemo} from "../lib/presentation.mjs";
const remote=process.env.VISUAL_TEST_URL,base=remote||"http://127.0.0.1:4182",child=remote?null:spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","pipe"]});let browser;
const dest=process.env.VIS_EVIDENCE_DIR??"/tmp/world2-vis-quality";await mkdir(dest,{recursive:true});
try{
if(child)await new Promise((res,rej)=>{let t=setTimeout(()=>rej(Error("startup")),12000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);res()}});child.once("exit",rej)});
browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
let d=structuredClone(mixedDemo);let board=d.elements.find(e=>e.id==="board").scene;
board.nodes=[{id:"a",label:"A",x:10,y:10},{id:"b",label:"B",x:90,y:90},{id:"c",label:"C",x:10,y:90},{id:"d",label:"D",x:90,y:10},{id:"x",label:"X overlapping Y",x:50,y:50},{id:"y",label:"Y overlapping X",x:50,y:50}];board.edges=[{from:"a",to:"b"},{from:"c",to:"d"}];
d.elements.find(e=>e.id==="units").scene.items[0].label="Extremely long label that is deliberately wider than this small nested canvas panel";
const r=await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"create_brief",arguments:chartFixtureArgs("create_brief",{document:d})}})});const j=await r.json();assert.ok(!j.result?.isError,JSON.stringify(j));const p=await browser.newPage({viewport:{width:800,height:900},reducedMotion:"reduce"});await p.route("**/assets/v0328/three.js",route=>route.abort());await p.goto(base+"/?diagnostics=1",{waitUntil:"networkidle"});await p.evaluate(result=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:result}}})),j.result);
await p.waitForFunction(()=>[...document.querySelectorAll(".embedded-engine .engine-shell")].length===4&&[...document.querySelectorAll(".embedded-engine .engine-shell")].every(e=>e.dataset.renderState!=="loading"),null,{timeout:15000});
await p.waitForTimeout(650);
await p.locator('[data-element="header"] text').evaluate(e=>{e.style.fontFamily='"World2Visual-DefinitelyMissing-917843", monospace'});
await p.locator(".render-evidence summary").click();await p.getByRole("button",{name:"Measure current render",exact:true}).click();
const m=JSON.parse(await p.locator(".render-evidence-json").textContent());const boardResult=m.engines.find(e=>e.engine==="konva"),p5=m.engines.find(e=>e.engine==="p5"),three=m.engines.find(e=>e.engine==="three");
for(const reason of ["edge_crossing","label_overlap","edge_label_collision"])assert.ok(boardResult.issues.some(x=>x.reason===reason),JSON.stringify(boardResult.issues));
assert.ok(p5.issues.some(x=>["label_overflow","panel_clip"].includes(x.reason)),JSON.stringify(p5.issues));assert.ok(m.issues.some(x=>x.reason==="small_label"));assert.ok(m.issues.some(x=>x.reason==="font_fallback_suspected"),"missing font not detected");assert.equal(three.status,"error");assert.ok(three.errors.length);
await writeFile(dest+"/defects.json",JSON.stringify(m,null,2));await p.screenshot({path:dest+"/defects.png",fullPage:true});console.log("PASS actual nested overlap, edge crossings, edge-label collision, overflow, small text, missing named font heuristic and blocked engine error");
}finally{await browser?.close();child?.kill()}

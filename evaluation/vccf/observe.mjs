// Independent browser observations of public synthetic fixtures; no model or aesthetic score.
import {chromium} from "playwright-core";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compositionDemo} from "../../lib/composition.mjs";
import {exampleExplorer} from "../../lib/presentation.mjs";
import {timelineFixture} from "../../test/fixtures/timeline.mjs";
import {chartFixtureArgs} from "../../test/fixtures/public-chart-decision.mjs";
const out=resolve(process.argv[2]||"");
if(!process.argv[2])throw Error("new output directory required");
await mkdir(out,{recursive:false,mode:0o700});
const base="http://127.0.0.1:4182",rows=[],files=[];
const report={scope:"public synthetic browser fixture observations; not model runs or VCCF capability estimates",commit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),browser:null,rows,files};
const sha=b=>createHash("sha256").update(b).digest("hex");
async function save(name,data){const b=Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data,null,2)+"\n");await writeFile(join(out,name),b,{flag:"wx"});files.push({path:name,bytes:b.length,sha256:sha(b)});}
async function rpc(name,args){const params={name,arguments:chartFixtureArgs(name,args)};const response=await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream","MCP-Protocol-Version":"2025-06-18"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params}),signal:AbortSignal.timeout(30000)});const j=await response.json();assert.ok(response.ok&&j.result&&!j.result.isError,JSON.stringify(j.error??j.result?.content).slice(0,500));return {request:params,result:j.result};}
const snapshot=page=>page.evaluate(()=>{
 const root=document.querySelector(".composition"),svg=root.querySelector(".canvas-viewport svg");
 const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
 return {viewport:{width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth},canvas:box(svg),elements:[...svg.querySelectorAll("[data-element]")].map(e=>({id:e.dataset.element,visible:e.dataset.visible!=="0"&&getComputedStyle(e).visibility!=="hidden",label:e.getAttribute("aria-label"),rect:box(e),transform:e.getAttribute("transform")})),timeline:{time:root.dataset.timelineTime===undefined?null:Number(root.dataset.timelineTime),running:root.dataset.timelineRunning??null},controls:[...root.querySelectorAll("input[type=range]")].map(e=>({label:e.getAttribute("aria-label"),value:Number(e.value),min:Number(e.min),max:Number(e.max),step:Number(e.step)})),narration:root.querySelector(".canvas-narration")?.textContent??null,results:root.querySelector(".explorer-results")?.textContent??null};
});
async function check(row,id,fn){try{const detail=await fn();row.checks.push({id,status:"PASS",detail:detail??null});}catch(e){row.checks.push({id,status:"FAIL",error:String(e.message).slice(0,400)});}}
const cases=[["brief","create_brief",{document:compositionDemo}],["step-story","create_story",{document:compositionDemo,story:{voice:"silent",autoAdvance:false}}],["timeline","create_story",timelineFixture],["explorer","create_explorer",exampleExplorer]];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
report.browser=browser.version();
try{
 for(const [id,tool,args] of cases){
 const wire=await rpc(tool,args);await save(id+"-wire.json",wire);
 for(const width of [320,768,1440]){
 const row={id,width,checks:[],pageErrors:[]};rows.push(row);
 const ctx=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block",reducedMotion:"no-preference"});await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const page=await ctx.newPage();page.setDefaultTimeout(12000);page.on("pageerror",e=>row.pageErrors.push(e.message.slice(0,300)));
 try{
 await page.goto(base+"/");await page.evaluate(result=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:result}}})),wire.result);
 await page.locator(".canvas-viewport svg [data-element]").first().waitFor();await page.evaluate(()=>document.fonts.ready);
 await page.waitForFunction(()=>[...document.querySelectorAll(".canvas-viewport .engine-shell")].every(e=>["ready","error"].includes(e.dataset.renderState)));
 const initial=await snapshot(page);await save(id+"-"+width+"-initial.json",initial);await save(id+"-"+width+"-initial.png",await page.screenshot({fullPage:true}));
 await check(row,"geometry-observed",()=>{assert.ok(initial.canvas.w>0&&initial.canvas.h>0);assert.ok(initial.elements.length>0);assert.ok(initial.elements.every(e=>Object.values(e.rect).every(Number.isFinite)));return {elementCount:initial.elements.length,canvas:initial.canvas};});
 await check(row,"page-no-horizontal-overflow",()=>assert.ok(initial.viewport.scrollWidth<=width+2,JSON.stringify(initial.viewport)));
 if(id==="step-story")await check(row,"step-next-back",async()=>{const a=await snapshot(page);await page.getByRole("button",{name:"Next",exact:true}).click();const b=await snapshot(page);assert.notEqual(a.narration,b.narration);await page.getByRole("button",{name:"Back",exact:true}).click();const c=await snapshot(page);assert.equal(c.narration,a.narration);await save(id+"-"+width+"-steps.json",{a,b,c});});
 if(id==="timeline")await check(row,"timeline-seek-play-pause-restart",async()=>{const seek=page.getByRole("slider",{name:"Timeline position"});await seek.fill("2");const a=await snapshot(page);assert.equal(a.timeline.time,2);await seek.fill("4");const b=await snapshot(page);assert.equal(b.timeline.time,4);await page.getByRole("button",{name:"Play timeline",exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector(".composition").dataset.timelineTime)>4.15);await page.getByRole("button",{name:"Pause timeline",exact:true}).click();const paused=await snapshot(page);await page.waitForTimeout(220);const after=await snapshot(page);assert.equal(paused.timeline.time,after.timeline.time);assert.equal(after.timeline.running,"false");await page.getByRole("button",{name:"Restart timeline",exact:true}).click();const restart=await snapshot(page);assert.ok(restart.timeline.time<0.3);await save(id+"-"+width+"-trace.json",{a,b,paused,after,restart});await save(id+"-"+width+"-trace.png",await page.screenshot({fullPage:true}));});
 if(id==="explorer")await check(row,"enumerate-revenue-states",async()=>{const slider=page.getByRole("slider",{name:"Revenue",exact:true}),trace=[];for(let v=0;v<=200;v+=5){const start=performance.now();await slider.fill(String(v));await page.waitForFunction(v=>document.querySelector('[data-element="profit"]')?.getAttribute("aria-label")==="Profit "+(v-70),v);const actual=await page.locator('[data-element="profit"]').getAttribute("aria-label");trace.push({input:v,expected:v-70,observed:actual,elapsedMs:Math.round(performance.now()-start)});}await slider.fill("100");await page.waitForFunction(()=>document.querySelector('[data-element="profit"]')?.getAttribute("aria-label")==="Profit 30");await save(id+"-"+width+"-trace.json",{trace,restored:await snapshot(page),resetMethod:"explicit slider restoration, not a reset-button test"});return {states:trace.length,p95Ms:trace.map(t=>t.elapsedMs).sort((a,b)=>a-b)[Math.ceil(.95*trace.length)-1]};});
 }catch(e){row.checks.push({id:"suite",status:"FAIL",error:String(e.message).slice(0,500)});}finally{await ctx.close();console.log(JSON.stringify(row));}
 }
 }
}finally{await browser.close();await writeFile(join(out,"summary.json"),JSON.stringify(report,null,2));}
if(rows.some(r=>r.pageErrors.length||r.checks.some(c=>c.status!=="PASS")))process.exitCode=1;

import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";
import {timelineFixture} from "./fixtures/timeline.mjs";
import {chartFixtureArgs} from "./fixtures/public-chart-decision.mjs";
const base="http://127.0.0.1:4182",child=spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","inherit"]});
let browser;
const document={title:"Two fictional travel times",summary:"Exact example values, no distance inference.",language:"en",canvas:{width:900,height:400},elements:[{id:"a",kind:"text",x:40,y:30,w:360,h:65,text:"30 minutes",size:36,role:"body"},{id:"b",kind:"text",x:460,y:30,w:360,h:65,text:"50 minutes",size:36,role:"body"},{id:"delta",kind:"text",x:40,y:160,w:820,h:80,text:"20 minutes faster",size:36,role:"body"}]};
const narrowLayout={canvas:{width:600,height:420},boxes:[{id:"a",x:24,y:24,w:552,h:82,size:36},{id:"b",x:24,y:135,w:552,h:82,size:36},{id:"delta",x:24,y:260,w:552,h:100,size:32}]};
const directionPlan={question:"Which trip is faster and by how much?",alternatives:[{id:"a",idea:"Two traces",encoding:"Length represents minutes",composition:"Aligned lanes",typography:"Exact labels",material:"Graphite line",risk:"No geography inference"},{id:"b",idea:"Three editorial readouts",encoding:"Exact numbers and delta",composition:"Read in order",typography:"Large tabular text",material:"Neutral paper",risk:"Do not imply data by area"}],selected:"b",rationale:"The factual brief only asks elapsed time and its difference",viewport:"authored-narrow",checks:[{question:"Are both values and difference legible?",elementIds:["a","b","delta"]}]};
async function rpc(name,args){const r=await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream","MCP-Protocol-Version":"2025-06-18"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:chartFixtureArgs(name,args)}})});const j=await r.json();return j;}
async function show(page,name,args){const j=await rpc(name,args);assert.ok(j.result&&!j.result.isError,JSON.stringify(j).slice(0,800));await page.goto(base);await page.evaluate(result=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:result}}})),j.result);await page.locator(".canvas-viewport svg [data-element]").first().waitFor();return j.result;}
const observe=page=>page.evaluate(()=>{const root=document.querySelector(".composition"),svg=root.querySelector(".canvas-viewport svg"),texts=[...svg.querySelectorAll("[data-visible='1'] text")].filter(t=>!t.closest("[aria-hidden='true']")&&t.textContent.trim());return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,viewBox:svg.getAttribute("viewBox"),fonts:texts.map(t=>{const m=t.getScreenCTM();return parseFloat(getComputedStyle(t).fontSize)*Math.min(Math.hypot(m.a,m.b),Math.hypot(m.c,m.d))}),step:root.dataset.storyStep,labels:[...svg.querySelectorAll("[data-visible='1']")].map(e=>e.getAttribute("aria-label"))};});
try{
 await new Promise((res,rej)=>{let timer=setTimeout(()=>rej(Error("server startup timeout")),12000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(timer);res()}});child.once("exit",rej)});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 const page=await browser.newPage({viewport:{width:320,height:900},reducedMotion:"reduce"});page.setDefaultTimeout(12000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
 const brief=await show(page,"create_brief",{document,narrowLayout,directionPlan});assert.equal(brief.structuredContent.presentation.directionPlan.selected,"b");
 await page.waitForFunction(()=>document.querySelector(".canvas-viewport svg").getAttribute("viewBox").startsWith("0 0 600"));
 const mobile=await observe(page);assert.equal(mobile.viewBox,"0 0 600 420");assert.ok(mobile.fonts.length>=3&&Math.min(...mobile.fonts)>=12,JSON.stringify(mobile));assert.ok(mobile.scrollWidth<=320+2);
 await page.setViewportSize({width:1440,height:900});await page.waitForFunction(()=>document.querySelector(".canvas-viewport svg").getAttribute("viewBox").startsWith("0 0 900"));assert.equal((await observe(page)).viewBox,"0 0 900 400");
 const storyDoc={...document,steps:[{title:"Compare travel times",show:["a","b"],focus:["a"]},{title:"Difference",show:["a","b","delta"],focus:["delta"]}]};
 await show(page,"create_story",{document:storyDoc,narrowLayout,story:{voice:"silent",autoAdvance:false}});await page.getByRole("button",{name:"Next",exact:true}).click();await page.waitForFunction(()=>document.querySelector(".composition").dataset.storyStep==="1");await page.setViewportSize({width:320,height:900});await page.waitForFunction(()=>document.querySelector(".canvas-viewport svg").getAttribute("viewBox").startsWith("0 0 600"));const step=await observe(page);assert.equal(step.step,"1");assert.ok(Math.min(...step.fonts)>=12&&step.labels.some(x=>x?.includes("20 minutes")));
 const bad=structuredClone(timelineFixture);bad.story.timeline.tracks[0].frames[1].x=95;const rejected=await rpc("create_story",bad);assert.ok(rejected.error||rejected.result?.isError);assert.match(JSON.stringify(rejected),/exits declared container/);
 await show(page,"create_story",timelineFixture);
 for(const width of [320,768,1440]){
  await page.setViewportSize({width,height:900});
  for(let i=0;i<=16;i++){const t=i/2;await page.getByRole("slider",{name:"Timeline position"}).fill(String(t));const b=await page.evaluate(()=>{const svg=document.querySelector(".canvas-viewport svg"),rect=id=>{const e=svg.querySelector('[data-element="'+id+'"]'),r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};return {a:rect("series"),c:rect("border1")};});
   assert.ok(b.a.x>=b.c.x-2&&b.a.y>=b.c.y-2&&b.a.x+b.a.w<=b.c.x+b.c.w+2&&b.a.y+b.a.h<=b.c.y+b.c.h+2,JSON.stringify({width,t,...b}));
  }
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({status:"PASS",mobileMinFont:Math.min(...mobile.fonts),steppedMobileMinFont:Math.min(...step.fonts),timelineSamples:51,negativeRejected:true,pageErrors:errors.length,scope:"authored narrow fixture; not general mobile capability"}));
}finally{await browser?.close();child.kill()}

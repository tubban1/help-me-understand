import {arrivalStudy} from "../benchmark/arrival-study.mjs";
import {compileSemantic} from "../lib/semantic-story.mjs";

import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {createServer} from "../lib/server.mjs";
import {portableFromPresentation} from "../lib/delivery.mjs";
import fs from "node:fs";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const [a,b]=InMemoryTransport.createLinkedPair(),server=createServer({originalExcerpts:[arrivalStudy().sources[0].excerpt]}),client=new Client({name:"offline",version:"1"});
await server.connect(a);await client.connect(b);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const dir=(process.argv[2]||"/tmp/arrival-proof")+"/";fs.mkdirSync(dir,{recursive:true});
try{
for(const mode of ["story"]){
 const arg=arrivalStudy();arg.sources[0].excerpt="@original:1";
 const r=await client.callTool({name:"explain",arguments:arg});
 if(r.isError)throw Error(r.content[0].text);
 assert.equal(r.structuredContent.checks.sourceReceipt.status,"matched");
 const p=r.structuredContent.presentation;
 fs.writeFileSync(dir+mode+".json",JSON.stringify(portableFromPresentation(p),null,2));
 const boot='<script>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:'+JSON.stringify({structuredContent:r.structuredContent}).replaceAll('<','\\u003c')+'}}}));</script>';
 fs.writeFileSync(dir+mode+".html",fs.readFileSync("public/index.html","utf8").replace(/<\/body><\/html>$/,()=>boot+"</body></html>"));
 const page=await browser.newPage({viewport:{width:1080,height:1320},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(pathToFileURL(dir+mode+".html").href);
 page.setDefaultTimeout(4000);
 const panel=page.locator(".canvas-viewport");
 await panel.locator("svg [data-element]").first().waitFor();
 await panel.screenshot({path:dir+mode+"-live.png"});
 {
 const slider=page.getByRole("slider").first();
 const timeline=compileSemantic(p.story.semantic,p.document,p.story.rate);
 const original=await panel.locator('[data-scene-part="box"]').elementHandle();
 for(const [i,t] of [0,...timeline.cues.slice(1).flatMap(t=>[.02,.15,.3,.45,.6,.75,1].map(v=>t+v)),0,timeline.cues[2]+1,timeline.cues[2]+1.1,timeline.cues[2]+.4,0].entries()){
  await slider.fill(String(t.toFixed(2)));await page.waitForTimeout(55);
  const state=await panel.evaluate(g=>Object.fromEntries(Array.from(g.querySelectorAll("[data-scene-part]"),el=>{const m=el.transform.baseVal.consolidate().matrix;return [el.dataset.scenePart,[m.e/6.56,m.f/3.2]]})));
  const [px,py]=state.box;
  assert.ok(Math.abs(py+30-60)<.001);
  assert.ok(Math.abs(state.tape[0]-px-4)<.001);
  assert.ok(await original.evaluate(el=>el.isConnected));
  if(i===14)assert.ok(Math.abs(px+8-80)<.001);
  if(i===0||i===15)assert.ok(Math.abs(px-19)<.001);
  if(i===4)assert.ok(px>29&&px<34);
  const label=await panel.locator('[data-element="arrival_count"] text').first().textContent();
  assert.equal(await panel.locator('[data-element="arrival_count"]').getAttribute("aria-label"),label);
  const current=i===0||i===15||i===19?0:i<=7?1:2;
  assert.equal(await panel.locator('[data-beat-index][data-state="past"]').count(),current);
  assert.equal(await panel.locator('[data-element="beat_active_'+current+'"] circle[fill]:not([fill="none"])').getAttribute("fill")!=="none",true);
  console.log(i,label);
  assert.equal(label.trim().slice(-1),[14,16,17].includes(i)?"1":"0");
  console.log("story",i,t.toFixed(2),px.toFixed(3),py.toFixed(3));
  if([0,4,7,11,14,15,16,18].includes(i))await panel.screenshot({path:dir+"frame"+i+".png"});
 }
 }
 const seek=page.getByRole("slider").first();
 const last=compileSemantic(p.story.semantic,p.document,p.story.rate).cues[2];
 await seek.fill(String(last.toFixed(2)));
 await page.getByRole("button",{name:"播放",exact:true}).click();
 await panel.locator('[data-arrivals="1"]').waitFor();
 await page.getByRole("button",{name:"暂停",exact:true}).click();
 const paused=await seek.inputValue();
 await page.waitForTimeout(200);
 assert.equal(await seek.inputValue(),paused);
 console.log("play and pause",paused);
 await page.setViewportSize({width:390,height:900});await page.waitForTimeout(200);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await page.screenshot({path:dir+mode+"-mobile.png",fullPage:true});
 assert.deepEqual(errors,[]);console.log(mode,"OK");await page.close();
}
}finally{await browser.close();await client.close()}

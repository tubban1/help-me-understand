import {chromium} from "playwright-core";
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {brief,story,explorer} from "./fixtures/explain.mjs";
import {compileSemantic} from "../lib/semantic-story.mjs";
import {portableFromPresentation,normalizeRender} from "../lib/delivery.mjs";
import {renderWork} from "../scripts/headless-render.mjs";
import {compositionDemo} from "../lib/composition.mjs";
const out=process.env.VIS_OUT||"/tmp/w2v-explain",base="http://127.0.0.1:4182";
await mkdir(out,{recursive:true});const child=spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","inherit"]});let browser;
async function call(name,args){const start=performance.now(),j=await(await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})})).json();assert.ok(j.result&&!j.result.isError,JSON.stringify(j).slice(0,2000));return {result:j.result,ms:Math.round(performance.now()-start)}}
const results=[];
try{
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("startup")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok()}});child.once("exit",bad)});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true});
 for(const [mode,raw] of [["brief",{...brief,sources:[{...brief.sources[0],excerpt:"Total: 30 checks. These categories are mutually exclusive. "+brief.sources[0].excerpt}],partition:{total:30,unit:"checks",source:"s",quote:"Total: 30 checks.",parts:["passed","blocked","failed"]}}],["story",story],["explorer",explorer]]){
 const {result,ms}=await call("explain",raw),p=result.structuredContent.presentation;assert.equal(p.mode,mode);
 const page=await browser.newPage({viewport:{width:1120,height:1200},reducedMotion:"reduce"});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 // Mock explicitly local device speech to test the actual narration playback
 // lifecycle in a reproducible browser. This is NOT an audible voice test.
 if(mode==="story")await page.addInitScript(()=>{window.voiceEvents=[];window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};const synth={getVoices:()=>[{localService:true,lang:"en-US"}],speak(u){window.voiceEvents.push(u.text);setTimeout(()=>{u.onstart?.();setTimeout(()=>u.onend?.(),20)},10)},cancel(){},pause(){},resume(){}};Object.defineProperty(window,"speechSynthesis",{value:synth,configurable:true});});
 await page.goto(base);await page.evaluate(r=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:r}}})),result);
 await page.locator(".canvas-viewport > svg [data-element]").first().waitFor();
 const shot=async name=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.locator(".canvas-viewport").screenshot({path:join(out,mode+"-"+name+".png")})};
 let states=[];
 if(mode==="brief"){assert.match(await page.locator('[data-element="takeaway"]').textContent(),/18 of 30/);assert.match(await page.locator('[data-element="status"]').textContent(),/Illustrative/);assert.match(await page.locator('[data-element="partition"]').textContent(),/18 checks/);const bars=await page.locator("[data-part-value]").evaluateAll(es=>es.map(e=>({value:Number(e.dataset.partValue),width:Number(e.getAttribute("width"))})));assert.equal(bars.length,3);assert.ok(Math.abs(bars.reduce((n,b)=>n+b.width,0)-656)<.0001);assert.ok(bars.every(b=>Math.abs(b.width-656*b.value/30)<.0001));await shot("desktop");}
 if(mode==="story"){
  const c=compileSemantic(p.story.semantic,p.document,p.story.rate),slider=page.getByRole("slider",{name:"Timeline position"});assert.ok(await slider.count());const check=async(t,name)=>{await slider.fill(String(t));await shot(name)};
  await check(0,"initial");assert.equal(await page.locator('[data-element="f_node_0"]').getAttribute("data-visible"),"1");
  await check(c.cues[1]+.45,"mid");await check(c.cues[1]+1.2,"step1");assert.equal(await page.locator('[data-element="rel_0"]').getAttribute("data-visible"),"1");
  await check(c.cues[2]+.3,"move");await check(c.cues[2]+1.6,"step2");assert.equal(await page.locator('[data-element="rel_1"]').getAttribute("data-visible"),"1");
  await check(c.cues[3]+1.6,"step3");assert.match(await page.locator('[data-element="label_1"]').textContent(),/with surplus/);assert.match(await page.locator('[data-element="label_2"]').textContent(),/later/);assert.equal(await page.locator('[data-element="rel_2"]').getAttribute("data-visible"),"1");await check(0,"return");assert.equal(await page.locator('[data-element="rel_1"]').getAttribute("data-visible"),"0");
  await page.getByRole("button",{name:"Play timeline",exact:true}).click();await page.waitForFunction(()=>window.voiceEvents.length>0);states.push({mockVoiceCalls:await page.evaluate(()=>window.voiceEvents)});
  await page.getByRole("button",{name:"Pause timeline",exact:true}).click();await slider.fill(String(c.cues[3]+1.6));
 }
 if(mode==="explorer"){for(const c of raw.scenario.checks){for(const v of raw.scenario.inputs)await page.getByRole("slider",{name:v.label,exact:true}).fill(String(c.inputs[v.id]));await page.waitForFunction(n=>document.querySelector('[data-element="v_remain"]').textContent.includes("Remaining: "+n+" L"),c.expected.remain);const vals=JSON.parse(await page.locator('[data-element="comparison"]').getAttribute("data-render-values"));assert.equal(vals.at(-1),c.expected.remain);assert.match(await page.locator('[data-element="comparison"]').textContent(),new RegExp(c.expected.remain+" L"));const bridge=await page.locator("[data-bridge-index]").evaluateAll(es=>es.map(e=>({start:Number(e.dataset.bridgeStart),end:Number(e.dataset.bridgeEnd)})));assert.deepEqual(bridge,[{start:0,end:30},{start:30,end:30+c.inputs.a},{start:30+c.inputs.a,end:c.expected.remain},{start:0,end:c.expected.remain}]);states.push(c);await shot("case-"+states.length);}}
 await page.setViewportSize({width:390,height:900});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const fit=await page.evaluate(()=>{const v=document.querySelector(".canvas-viewport"),a=v.getBoundingClientRect(),b=v.querySelector("svg").getBoundingClientRect();return {fits:b.left>=a.left-1&&b.right<=a.right+1,scroll:v.scrollWidth>v.clientWidth+1,pageFits:document.documentElement.scrollWidth<=innerWidth+2}});assert.ok(fit.fits&&!fit.scroll&&fit.pageFits,JSON.stringify(fit));await shot("mobile");assert.deepEqual(errors,[]);
 results.push({mode,ms,inputBytes:Buffer.byteLength(JSON.stringify(raw)),warnings:p.quality.warnings,states,fit,errors});await writeFile(join(out,mode+".json"),JSON.stringify(raw,null,2));await page.close();console.log("PASS",mode,"one HTTP call",ms,"ms; mobile fit");
 }
 // Reproduce the prior step-only timeout via actual headless export, not a mock.
 const {result}=await call("create_story",{document:compositionDemo,story:{voice:"silent"}});const work=portableFromPresentation(result.structuredContent.presentation);const start=performance.now();assert.throws(()=>normalizeRender({work,format:"png",time:2}),/Step-only/);const frame=await renderWork({work,format:"png",step:1});await writeFile(join(out,"step-only.png"),Buffer.from(frame.data,"base64"));console.log("PASS step-only frame export",Math.round(performance.now()-start),"ms");
 await writeFile(join(out,"report.json"),JSON.stringify({scope:"Developer-authored one-call fixtures; local HTTP/browser, mocked voice events, no actual audio or human learning test",results,stepOnly:{bytes:frame.bytes,sha256:frame.sha256}},null,2));
}finally{await browser?.close();child.kill()}

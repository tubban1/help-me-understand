import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {chromium} from "playwright-core";
import {contentExamples} from "./fixtures/content-first.mjs";
import {compileSemantic} from "../lib/semantic-story.mjs";
const out=process.env.VIS_OUT||"/tmp/w2v-content-first",base="http://127.0.0.1:4182";await mkdir(out,{recursive:true});
const server=spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","inherit"]});let browser;
const call=async(name,args)=>{const r=await(await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})})).json();assert.ok(r.result&&!r.result.isError,JSON.stringify(r).slice(0,1800));return r.result};
const report=[];
try{
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("startup")),10000);server.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok()}});server.once("exit",bad)});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true});
 for(const t of contentExamples){
 const page=await browser.newPage({viewport:{width:1120,height:1000},reducedMotion:"reduce"});const errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(base);
 const pre=await call("get_visual_guide",{topic:"creative",section:"preflight",draft:{mode:t.mode,...t.args}});assert.equal(pre.structuredContent.example.ok,true);assert.ok(pre.structuredContent.example.contentReport);
 const r=await call("create_"+t.mode,t.args);const p=r.structuredContent.presentation;assert.deepEqual(p.contentReport,pre.structuredContent.example.contentReport);await page.evaluate(r=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:r}}})),r);await page.locator(".canvas-viewport > svg [data-element]").first().waitFor();
 const states=[],shot=async name=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.locator(".canvas-viewport").screenshot({path:join(out,t.id+"-"+name+".png")});};
 if(t.mode==="brief"){assert.match(await page.locator('[data-element="title"]').textContent(),/18 of 30/);assert.match(await page.locator('[data-element="caveat"]').textContent(),/No production readiness/);const count=await page.locator('[data-element="marks"] [data-data-role="particle"]').count();assert.equal(count,30);assert.match(await page.locator('[data-element="sub"]').textContent(),/8 blocked by authorization/);states.push({count});await shot("main");}
 if(t.mode==="story"){const c=compileSemantic(p.story.semantic,p.document,p.story.rate);for(let i=0;i<p.document.steps.length;i++){const time=i===p.document.steps.length-1?c.duration:c.cues[i+1]-.04;await page.getByRole("slider",{name:"Timeline position"}).fill(String(time));for(const id of p.document.steps[i].show)assert.equal(await page.locator('[data-element="'+id+'"]').getAttribute("data-visible"),"1");states.push({step:i,show:p.document.steps[i].show});await shot("step-"+i);}}
 if(t.mode==="explorer"){for(const c of p.document.content.cases){for(const [id,label] of [["i","Inflows"],["o","Outflows"]])await page.getByRole("slider",{name:label,exact:true}).fill(String(c.inputs[id]));await page.waitForFunction(v=>document.querySelector('[data-element="ending"]').textContent.includes("Ending cash: "+v+" CHF"),c.expected.ending);assert.match(await page.locator('[data-element="inflows"]').textContent(),new RegExp("Inflows: "+c.inputs.i+" CHF"));assert.match(await page.locator('[data-element="outflows"]').textContent(),new RegExp("Outflows: "+c.inputs.o+" CHF"));states.push(c);await shot("case-"+states.length);}}
 assert.deepEqual(errors,[]);report.push({id:t.id,mode:t.mode,source:t.source,report:p.contentReport,warnings:p.quality.warnings,states,errors});await writeFile(join(out,t.id+".json"),JSON.stringify(t.args,null,2));await page.close();console.log("PASS",t.id,states.length,"states",p.quality.warnings.length,"warnings");
 }
 await writeFile(join(out,"report.json"),JSON.stringify(report,null,2));
}finally{await browser?.close();server.kill()}

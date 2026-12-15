import {clickExport,openEditor} from "./fixtures/chrome-controls.mjs";
import {chromium} from "playwright-core";import assert from "node:assert/strict";import {spawn} from "node:child_process";import {compositionDemo} from "../lib/composition.mjs";
import {build} from "esbuild";
const remote=process.env.VISUAL_TEST_URL,base=remote||"http://127.0.0.1:4182",child=remote?null:spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","pipe"]});let browser;
try{if(child)await new Promise((res,rej)=>{let t=setTimeout(()=>rej(Error("startup")),8000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);res()}});child.once("exit",rej)});
let r=await fetch(base+"/mcp",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"create_brief",arguments:{document:compositionDemo}}})});let j=await r.json(),result=j.result;assert.ok(!result?.isError,JSON.stringify(j));assert.equal(result.structuredContent.presentation.routingReport.route,"document");
if(!remote)result._meta={"world2/feedback":{capability:"a".repeat(64)}};
assert.equal(result.structuredContent.feedback,undefined);
browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true});const page=await browser.newPage({viewport:{width:1100,height:900},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));let requests=[];
if(!remote)await page.route(base+"/research",async route=>{let body=route.request().postDataJSON();requests.push(body);await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,receipt:"a".repeat(64)})})});
await page.goto(base,{waitUntil:"networkidle"});await page.evaluate(result=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:result}}})),result);
await openEditor(page);
assert.equal(await page.locator(".quality-feedback").count(),0,"actual user work must not expose research upload controls");
assert.equal(requests.length,0);
if(remote){console.log("PASS live user artwork has no research upload controls");process.exitCode=0;}
else{
 // Mount the identical product component with synthetic data and a synthetic capability.
 // This is an isolated consent/transport test, not a live user upload route.
 const fixture=await build({stdin:{contents:'import {researchPanel} from "./ui/quality-feedback.js"; globalThis.mountResearchFixture=(opts)=>{document.body.append(researchPanel(opts));};',resolveDir:process.cwd()},bundle:true,write:false,format:"iife"});
 await page.addScriptTag({content:fixture.outputFiles[0].text});
 await page.evaluate(({doc,capability})=>globalThis.mountResearchFixture({doc,capability}),{doc:result.structuredContent.presentation.document,capability:"a".repeat(64)});
 await page.getByText("Layout review & feedback",{exact:true}).click();assert.match(await page.locator(".quality-feedback").innerText(),/Measured rendering/);
await page.getByText("Contribute an optional research sample",{exact:true}).click();await page.getByRole("button",{name:"Contribute reviewed sample",exact:true}).click();assert.match(await page.locator(".quality-feedback [role=status]").innerText(),/confirm permission/);assert.equal(requests.length,0);
await page.getByRole("combobox",{name:"How clearly did this visual communicate?"}).selectOption("5");await page.getByRole("button",{name:"Submit rating and anonymous layout metrics"}).click();await page.waitForFunction(()=>document.querySelector(".quality-feedback [role=status]")?.textContent==="Feedback received.");
await page.getByRole("combobox",{name:"Content category",exact:true}).selectOption("other");await page.locator(".research-optin textarea").fill("SYNTHETIC ACCEPTANCE TEST: explain a simple three-stage workflow.");await page.locator(".research-optin input[type=checkbox]").check();await page.getByRole("button",{name:"Contribute reviewed sample",exact:true}).click();await page.waitForSelector(".research-optin input[readonly]");const receipt=await page.locator(".research-optin input[readonly]").inputValue();assert.match(receipt,/^[a-f0-9]{64}$/);
{assert.equal(requests.length,2);assert.equal(requests[0].action,"feedback");assert.ok(!JSON.stringify(requests[0]).includes("SYNTHETIC"));assert.equal(requests[1].excerpt,"SYNTHETIC ACCEPTANCE TEST: explain a simple three-stage workflow.")}
assert.deepEqual(errors,[]);console.log("PASS isolated research component: no sample before consent, anonymous feedback, reviewed sample, mocked transport");} assert.deepEqual(errors,[]);
}finally{await browser?.close();child?.kill()}

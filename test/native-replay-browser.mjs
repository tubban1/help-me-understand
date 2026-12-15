import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {chromium} from "playwright-core";
import {compileSemantic} from "../lib/semantic-story.mjs";
const out=process.env.VIS_OUT||"/tmp/w2v-native-replay",base="http://127.0.0.1:4182";
await mkdir(out,{recursive:true});
const child=spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","inherit"]});
let browser;
const rpc=async(name,args)=>{const r=await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})});const j=await r.json();assert.ok(j.result&&!j.result.isError,JSON.stringify(j));return j.result;};
try{
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("Startup timeout")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok();}});child.once("exit",bad);});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true});
 const page=await browser.newPage({viewport:{width:1120,height:1000},reducedMotion:"reduce"});const errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(base);
 const show=async(mode)=>{const args=JSON.parse(await readFile("docs/examples/audit-0310/native-"+mode+".json","utf8"));const result=await rpc("create_"+mode,args);assert.equal(result._meta["world2/rendererVersion"],"0.32.8");await page.evaluate(r=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:r}}})),result);await page.locator(".canvas-viewport > svg [data-element]").first().waitFor();return result.structuredContent.presentation;};
 const shot=async(name)=>page.locator(".canvas-viewport").screenshot({path:join(out,name+".png")});
 const p=await show("story"),c=compileSemantic(p.story.semantic,p.document,p.story.rate),poses=[];
 for(const [name,time,expected] of [["initial",0,-45],["turn",c.cues[1]+1,45],["return",c.duration,-45]]){
 await page.getByRole("slider",{name:"Timeline position"}).fill(String(time));const s=await page.locator('[data-element="fin"]').evaluate(g=>{const m=g.transform.baseVal.consolidate().matrix;return {angle:Math.atan2(m.b,m.a)*180/Math.PI,visible:g.dataset.visible,opacity:Number(g.style.opacity)};});assert.ok(Math.abs(s.angle-expected)<.001,JSON.stringify(s));assert.equal(s.visible,"1");assert.equal(s.opacity,1);poses.push({name,...s});await shot("story-"+name);
 }
 await show("explorer");const range=page.getByRole("slider",{name:"Tokens in blue group",exact:true}),counts=[];
 for(const n of [9,...Array.from({length:25},(_,i)=>i)]){await range.fill(String(n));await page.waitForFunction(v=>document.querySelectorAll('[data-element="first"] [data-repeat-mark]').length===v&&document.querySelectorAll('[data-element="second"] [data-repeat-mark]').length===24-v,n);counts.push({input:n,first:n,second:24-n,total:24});if([0,9,24].includes(n))await shot("explorer-"+n);}
 assert.deepEqual(errors,[]);await writeFile(join(out,"replay-report.json"),JSON.stringify({version:"0.32.8",scope:"Exact replay of independent native Codex-authored arguments; browser DOM checks, not aesthetic acceptance",poses,counts,errors},null,2));console.log("PASS 3 native story poses; 25 distinct explorer slider values; 24 actual glyphs at each value");
}finally{await browser?.close();child.kill();}

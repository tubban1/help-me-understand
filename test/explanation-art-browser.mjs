import {chromium} from "playwright-core";
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {authoredStory,responseExplorer} from "./fixtures/explanation-art.mjs";
import {compileSemantic} from "../lib/semantic-story.mjs";
const out=process.env.VIS_OUT||"/tmp/w2v-art",base="http://127.0.0.1:4182";
await mkdir(out,{recursive:true});const child=spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","inherit"]});let browser;
const report=[];
try {
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("startup")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok()}});child.once("exit",bad)});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true});
 for(const raw of [authoredStory,responseExplorer]){
  const j=await(await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"explain",arguments:raw}})})).json();assert.ok(j.result&&!j.result.isError,JSON.stringify(j).slice(0,2000));const result=j.result,p=result.structuredContent.presentation,mode=p.mode;
  assert.equal(result._meta["world2/rendererVersion"],"0.32.8");
  const page=await browser.newPage({viewport:{width:1120,height:1300},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base);await page.evaluate(r=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:r}}})),result);await page.locator(".canvas-viewport > svg [data-element]").first().waitFor();
  const shot=async name=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.locator(".canvas-viewport").screenshot({path:join(out,mode+"-"+name+".png")})};
  const states=[];
  if(mode==="story"){
   const c=compileSemantic(p.story.semantic,p.document,p.story.rate),slider=page.getByRole("slider",{name:"Timeline position"});
   for(let i=0;i<3;i++){await slider.fill(String(c.cues[i]+1));await page.waitForFunction(i=>document.querySelector('[data-element="beat_art_'+i+'"]')?.getAttribute("data-visible")==="1",i);for(let k=0;k<3;k++)assert.equal(await page.locator('[data-element="beat_art_'+k+'"]').getAttribute("data-visible"),k===i?"1":"0");assert.equal(await page.locator('[data-element="beat_active_'+i+'"]').getAttribute("data-visible"),"1");assert.equal(await page.locator('[data-element="f_source_limit_0"]').getAttribute("data-visible"),"1");for(let k=0;k<3;k++)assert.equal(await page.locator('[data-element="beat_caption_'+k+'"]').getAttribute("data-visible"),k===i?"0":"1");states.push(i);await shot("scene-"+i)}
  }else{
   for(const [length,width] of [[3,2],[1,5],[5,1],[4,5]]){
    await page.getByRole("slider",{name:"Length",exact:true}).fill(String(length));await page.getByRole("slider",{name:"Width",exact:true}).fill(String(width));
    await page.waitForFunction(({length,width})=>{const e=document.querySelector('[data-response-current="true"]');return e&&Number(e.dataset.responseInput)===length&&Number(e.dataset.responseValue)===length*width},{length,width});
    const points=await page.locator("[data-response-input]").evaluateAll(es=>es.map(e=>({x:Number(e.dataset.responseInput),y:Number(e.dataset.responseValue)})));
    assert.deepEqual(points,[1,2,3,4,5].map(x=>({x,y:x*width})));states.push({length,width,area:length*width});await shot("state-"+states.length);
   }
  }
  await page.setViewportSize({width:390,height:900});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const fit=await page.evaluate(()=>{const v=document.querySelector(".canvas-viewport"),a=v.getBoundingClientRect(),b=v.querySelector("svg").getBoundingClientRect();return b.left>=a.left-1&&b.right<=a.right+1&&document.documentElement.scrollWidth<=innerWidth+2});assert.ok(fit);assert.deepEqual(errors,[]);assert.deepEqual(p.quality.warnings,[]);await shot("mobile");
  report.push({mode,states,mobileFit:fit,errors,warnings:p.quality.warnings});await page.close();console.log("PASS",mode,states.length,"real browser states and mobile fit");
 }
 await writeFile(join(out,"report.json"),JSON.stringify({version:"0.32.8",scope:"Developer-authored browser fixtures; not independent aesthetic approval",report},null,2));
}finally{await browser?.close();child.kill();}

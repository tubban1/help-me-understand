import {chartFixtureArgs} from "./fixtures/public-chart-decision.mjs";
import {chromium,firefox,webkit} from "playwright-core";
import {spawn} from "node:child_process";
import {writeFile,mkdir} from "node:fs/promises";
import assert from "node:assert/strict";
import {mixedDemo,exampleExplorer} from "../lib/presentation.mjs";
import {compositionDemo} from "../lib/composition.mjs";
const remote=process.env.VISUAL_TEST_URL,base=remote||"http://127.0.0.1:4182",child=remote?null:spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","pipe"]});
const dest=process.env.VIS_EVIDENCE_DIR||"/tmp/world2-vis-p0";await mkdir(dest,{recursive:true});
const results=[];
async function call(name,args){const r=await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:chartFixtureArgs(name,args)}})});assert.equal(r.status,200);const j=await r.json();assert.ok(!j.error&&!j.result?.isError,JSON.stringify(j.error??j.result?.content));return j.result}
async function present(p,name,args){const r=await call(name,args);await p.evaluate(result=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:result}}})),r);await p.locator(".composition").waitFor();}
async function evidence(p){await p.locator(".render-evidence summary").scrollIntoViewIfNeeded();if(!await p.locator(".render-evidence").getAttribute("open").then(x=>x!==null))await p.locator(".render-evidence summary").click();await p.getByRole("button",{name:"Measure current render",exact:true}).click();return JSON.parse(await p.locator(".render-evidence-json").textContent());}
const engines=["echarts","p5","konva","three"];
const get=(r,n)=>r.engines.find(e=>e.engine===n);
async function check(id,fn,report){try{const detail=await fn();report.checks.push({id,status:"PASS",detail:detail??null})}catch(e){report.checks.push({id,status:"FAIL",error:String(e.message).slice(0,500)});}}
async function drag(p,locator,x=.5,y=.5,dx=24,dy=18){await locator.scrollIntoViewIfNeeded();let b=await locator.boundingBox();assert.ok(b&&b.width>10&&b.height>10);let a=b.x+b.width*x,c=b.y+b.height*y;await p.mouse.move(a,c);await p.mouse.down();await p.mouse.move(a+dx,c+dy,{steps:12});await p.mouse.up();}
async function touchDrag(p,ctx,locator,x,y,dx,dy){await locator.scrollIntoViewIfNeeded();let b=await locator.boundingBox(),a=b.x+b.width*x,c=b.y+b.height*y,cdp=await ctx.newCDPSession(p);try{await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:a,y:c}]});for(let i=1;i<=8;i++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:a+i*dx/8,y:c+i*dy/8}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}finally{await cdp.detach()}}
function boardPoint(r){let e=get(r,"konva"),n=e.labels.find(l=>l.id==="node:a"),c=e.canvases[0].bounds;return {x:(n.x+n.w/2-c.x)/c.w,y:(n.y+n.h/2-c.y)/c.h}}
try{
 if(child)await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error("startup")),12000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);resolve()}});child.once("exit",reject)});
 for(const [name,type] of [["chromium",chromium],["firefox",firefox],["webkit",webkit]]){
 let browser;
 try{browser=await type.launch(name==="chromium"?{executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]}:name==="firefox"&&process.env.VIS_FIREFOX_XVFB==="1"?{headless:false,env:{...process.env,LIBGL_ALWAYS_SOFTWARE:"1",MOZ_X11_EGL:"1"},firefoxUserPrefs:{"webgl.force-enabled":true,"webgl.disabled":false}}:{headless:true})}
 catch(e){results.push({browser:name,status:"BLOCKED",error:String(e.message)});continue}
 try{for(const mobile of [false,true]){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1120,height:900},hasTouch:mobile, ...(name!=="firefox"?{isMobile:mobile}:{}),reducedMotion:"no-preference"}),p=await ctx.newPage();p.setDefaultTimeout(7000);
 const report={browser:name,version:browser.version(),device:mobile?"mobile-emulated":"desktop",checks:[],pageErrors:[]};results.push(report);p.on("pageerror",e=>report.pageErrors.push(String(e.message).slice(0,300)));
 const prefix=dest+"/"+name+"-"+report.device;
 try{
 await p.goto(base+"/?diagnostics=1",{waitUntil:"networkidle"});
 report.webgl2=await p.evaluate(()=>{const gl=document.createElement("canvas").getContext("webgl2");if(!gl)return {available:false};const ext=gl.getExtension("WEBGL_debug_renderer_info");const info={available:true,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),version:gl.getParameter(gl.VERSION)};gl.getExtension("WEBGL_lose_context")?.loseContext();return info});console.log(name,report.device,"WebGL2",JSON.stringify(report.webgl2));await present(p,"create_brief",{document:mixedDemo});
 await p.waitForFunction(()=>[...document.querySelectorAll(".embedded-engine .engine-shell")].length===4&&[...document.querySelectorAll(".embedded-engine .engine-shell")].every(e=>e.dataset.renderState!=="loading"),null,{timeout:15000}).catch(()=>{});
 await p.waitForTimeout(900);
 let first=await evidence(p);await writeFile(prefix+"-render.json",JSON.stringify(first,null,2));await p.screenshot({path:prefix+"-mixed.png",fullPage:true});
 for(const n of engines)await check("render-"+n,async()=>{let e=get(first,n);assert.equal(e?.status,"rendered",JSON.stringify(e));assert.ok(e.labels.length>0,"missing adapter label geometry");assert.ok(e.canvases.some(c=>c.width>0&&c.height>0));assert.ok(e.frame>0);return {frame:e.frame,labels:e.labels.length,issues:e.issues.length}},report);
 await check("canvas-bounds",()=>{assert.ok(first.canvas.bounds.w>0&&first.canvas.bounds.h>0);assert.equal(first.elements.length,mixedDemo.elements.length);assert.ok(first.elements.every(e=>Object.values(e.bounds).every(Number.isFinite)));return first.canvas},report);
 await check("viewport-no-overflow",async()=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));},report);
 await check("konva-drag",async()=>{let a=await evidence(p),e=get(a,"konva");assert.equal(e.status,"rendered");let pt=boardPoint(a),loc=p.locator('[data-engine-element="board"] canvas').first();if(mobile&&name==="chromium")await touchDrag(p,ctx,loc,pt.x,pt.y,16,18);else await drag(p,loc,pt.x,pt.y,mobile?16:25,mobile?15:25);let b=await evidence(p);let changed=get(b,"konva").interaction.drags>e.interaction.drags;assert.ok(changed,JSON.stringify({before:e.interaction,after:get(b,"konva").interaction}));return {before:e.interaction,after:get(b,"konva").interaction,input:mobile&&name==="chromium"?"CDP touch":"mouse"}},report);
 await check("three-rotate",async()=>{let a=get(await evidence(p),"three");assert.equal(a.status,"rendered");let loc=p.locator('[data-engine-element="space"] canvas').first();if(mobile&&name==="chromium")await touchDrag(p,ctx,loc,.5,.5,22,13);else await drag(p,loc,.5,.5,22,13);let b=get(await evidence(p),"three");assert.notDeepEqual(a.interaction.camera,b.interaction.camera);return {before:a.interaction,after:b.interaction,input:mobile&&name==="chromium"?"CDP touch":"mouse"}},report);
 await check("three-zoom",async()=>{let a=get(await evidence(p),"three");assert.equal(a.status,"rendered");const loc=p.locator('[data-engine-element="space"] canvas').first();await loc.scrollIntoViewIfNeeded();let b=await loc.boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);if(mobile&&name==="webkit"){await p.locator('[data-engine-element="space"]').getByRole("button",{name:"Zoom in",exact:true}).tap()}else await p.mouse.wheel(0,-130);await p.waitForTimeout(180);let z=get(await evidence(p),"three");assert.notDeepEqual(a.interaction.camera,z.interaction.camera);return {before:a.interaction,after:z.interaction,input:"wheel"}},report);
 await present(p,"create_story",{document:compositionDemo,story:{voice:"silent",autoAdvance:false}});
 await check("clean-mobile-canvas",async()=>{const priorSize=p.viewportSize();await p.setViewportSize({width:390,height:844});assert.equal(await p.getByRole("button",{name:/^(Focus|Reset view|Overview)$/}).count(),0);await p.setViewportSize(priorSize)},report);
 await present(p,"create_story",{document:compositionDemo,story:{voice:"silent",autoAdvance:false}});
 await check("story-animation",async()=>{assert.match(await p.locator(".canvas-narration").innerText(),/1 \/ 3/);let next=p.getByRole("button",{name:"Next",exact:true});if(mobile)await next.tap();else await next.click();await p.waitForTimeout(650);assert.match(await p.locator(".canvas-narration").innerText(),/2 \/ 3/);let a=await evidence(p);assert.equal(a.step,1);assert.equal(get(a,"gsap").status,"observed");assert.ok(a.elements.some(e=>e.visible));return {step:a.step,progress:get(a,"gsap").progress}},report);
 await check("play-pause",async()=>{await p.getByRole("button",{name:"Play",exact:true}).click();await p.getByRole("button",{name:"Pause",exact:true}).click();assert.match(await p.locator(".voice-status").innerText(),/Paused/);},report);
 await present(p,"create_explorer",exampleExplorer);
 await check("slider-calc",async()=>{let s=p.getByRole("slider",{name:"Revenue"});await s.fill("150");await p.waitForFunction(()=>document.querySelector('[data-element="profit"]')?.getAttribute("aria-label")==="Profit 80");assert.match(await p.locator(".explorer-results").innerText(),/53.33/);await s.fill("0");await p.waitForFunction(()=>document.querySelector('[data-element="profit"]')?.getAttribute("aria-label")==="Profit -70");assert.match(await p.locator(".explorer-results").innerText(),/—/);return {normal:80,zeroRevenue:-70,margin:null}},report);
 if(mobile)await check("touch-slider-tap",async()=>{let s=p.getByRole("slider",{name:"Revenue"});await s.scrollIntoViewIfNeeded();let b=await s.boundingBox();await p.touchscreen.tap(b.x+b.width*.7,b.y+b.height/2);let v=Number(await s.inputValue());assert.ok(v>0);await p.waitForFunction(v=>document.querySelector('[data-element="profit"]')?.getAttribute("aria-label")==="Profit "+(v-70),v);return {revenue:v,profit:v-70}},report);
 await p.screenshot({path:prefix+"-explorer.png",fullPage:true});
 }catch(e){report.checks.push({id:"suite",status:"FAIL",error:String(e.message).slice(0,700)})}finally{await ctx.close();await writeFile(dest+"/summary.json",JSON.stringify(results,null,2));console.log(name,report.device,JSON.stringify(report.checks.map(c=>[c.id,c.status,c.error??""])));}
 }}finally{await browser.close()}
 }
}finally{child?.kill();await writeFile(dest+"/summary.json",JSON.stringify(results,null,2))}
const failures=results.flatMap(r=>r.status==="BLOCKED"?[r]:[...r.checks.filter(c=>c.status!=="PASS"),...r.pageErrors]);
console.log("TOTAL",results.length,"configurations;",failures.length,"failures or blockers");if(failures.length)process.exitCode=1;

import { chromium } from "playwright-core";
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import {studioDemo} from "../lib/scenes.mjs";
const remote=process.env.VISUAL_TEST_URL;
const base=remote||"http://127.0.0.1:4182";
const child=remote?null:spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","pipe"]});
let browser;
try {
 if(child)await new Promise((res,rej)=>{const timer=setTimeout(()=>rej(Error("Startup timeout")),8000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(timer);res()}});child.once("exit",c=>{clearTimeout(timer);rej(Error("Server exited "+c))});child.stderr.on("data",b=>process.stderr.write(b))});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 const p=await browser.newPage({viewport:{width:1060,height:900},reducedMotion:"reduce"});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error")console.log("console:",m.text().slice(0,250))});p.on("requestfailed",r=>console.log("request failed:",r.url(),r.failure()?.errorText));
 await p.goto(base+"/?gallery=engines",{waitUntil:"networkidle"});
 await p.waitForFunction(()=>!!document.querySelector(".scene-node"),null,{timeout:15000});
 assert.equal(await p.locator(".block-diagram .scene-node").count(),4);
 await p.locator(".block-diagram .scene-node").first().click({timeout:8000});
 assert.match(await p.locator(".block-diagram .scene-focus").innerText(),/Raw report/);
 await p.waitForFunction(()=>["echarts","p5","konva","three"].every(k=>!!window.World2VisualEngines?.[k]),null,{timeout:20000});
 console.log("Engine state:",await p.locator(".engine-shell").evaluateAll(es=>es.map(e=>({canvas:e.querySelectorAll("canvas").length,message:e.querySelector(".engine-status")?.textContent}))));
 await p.waitForFunction(()=>document.querySelectorAll(".engine-mount canvas").length>=4,null,{timeout:20000});
 for(const type of ["series","units","board","space"]){assert.ok(await p.locator(".block-"+type+" canvas").count(),type+" must render canvas");assert.equal(await p.locator(".block-"+type+" .engine-status").count(),0,type+" fallback");console.log("PASS renderer",type)}
 await p.locator(".block-story button").filter({hasText:"Next"}).click();assert.match(await p.locator(".block-story .counter").innerText(),/2 \/ 3/);
 assert.equal(await p.locator(".block-story .scene-node").count(),2);
 await p.locator(".block-story button").filter({hasText:"Show all"}).click();assert.equal(await p.locator(".block-story .scene-node").count(),3);
 await p.locator(".block-board button").filter({hasText:"Reset layout"}).click();
 // c0ec1fd removed the global theme picker in favor of independently authored art.
 // Test the supported demo navigation, authored design and restoration of all engines.
 await p.getByRole("navigation",{name:"Demo modes"}).getByRole("button",{name:"Brief",exact:true}).click();
 assert.equal(await p.locator("#app").getAttribute("data-theme"),"authored");
 assert.equal(await p.locator("#app").getAttribute("data-style"),null);
 assert.ok(await p.locator("svg").count(),"authored brief must draw artwork");
 await p.getByRole("navigation",{name:"Demo modes"}).getByRole("button",{name:"Engine gallery",exact:true}).click();
 assert.equal(await p.locator("#app").getAttribute("data-theme"),null);
 assert.equal(await p.locator("#app").getAttribute("data-style"),"sketch");
 await p.waitForFunction(()=>document.querySelectorAll(".engine-mount canvas").length>=4,null,{timeout:15000});
 for(const type of ["series","units","board","space"]){assert.ok(await p.locator(".block-"+type+" canvas").count());assert.equal(await p.locator(".block-"+type+" .engine-status").count(),0)}
 await p.screenshot({path:process.env.VISUAL_SCREENSHOT||"/tmp/world2-visual-v020.png",fullPage:true});
 const mobile=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});mobile.on("pageerror",e=>errors.push(e.message));await mobile.goto(base+"/?gallery=engines",{waitUntil:"networkidle"});await mobile.waitForFunction(()=>document.querySelectorAll(".engine-mount canvas").length>=4,null,{timeout:15000});assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),"mobile horizontal overflow");await mobile.screenshot({path:"/tmp/world2-visual-v020-mobile.png",fullPage:true});
 assert.deepEqual(errors,[]);console.log("PASS all renderers, graph selection, story steps, board reset, authored demo navigation, mobile layout");
} finally {if(browser)await browser.close();if(child)child.kill();}

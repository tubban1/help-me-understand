import {chromium} from "playwright-core";
import {spawn} from "node:child_process";import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {authoringKit} from "../lib/authoring-workflow.mjs";
const out=process.env.VIS_OUT||"/tmp/w2v-layered-scene",base="http://127.0.0.1:4182";
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,["scripts/dev.mjs"],{env:{...process.env,VISUAL_ENABLE_LOCAL_RENDER:"1"},stdio:["ignore","pipe","pipe"]});server.stderr.resume();
let browser;
const call=async(name,args)=>{const r=await(await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})})).json();assert.ok(r.result&&!r.result.isError,JSON.stringify(r).slice(0,1500));return r.result};
try{
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("startup")),10000);server.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok()}});server.once("exit",bad)});
 const artboard={title:"Layer test",summary:"Synthetic geometry, no inferred data",canvas:{width:800,height:600},art:{paper:"#FFFFFF",ink:"#151515",texture:"none"},marks:[{id:"title",kind:"text",box:[25,20,750,50],text:"Layer test",size:30},{id:"g",kind:"sceneGroup",label:"Clipped colored layer",box:[200,100,400,400],parts:[{id:"mask",kind:"ellipse",role:"object",box:[15,15,70,70],gradient:{colors:["#003399","#00BBDD"],angle:0}},{id:"band",kind:"rect",role:"object",box:[0,50,100,50],fill:"#CC3300",clipTo:"mask"},{id:"glint",kind:"path",role:"object",box:[10,10,80,80],path:[["M",[8,40]],["Q",[35,4],[70,10]]],fill:"none",stroke:"#FFFFFF",strokeWidth:2,clipTo:"mask"}]}]};
 const r=await call("create_brief",{artboard});assert.equal(r._meta["world2/rendererVersion"],"0.32.8");
 const preview=await call("get_visual_guide",{topic:"creative",section:"preview",draft:{mode:"brief",artboard}});const png=preview.content.find(x=>x.type==="image");assert.ok(png);assert.ok(Math.max(preview.structuredContent.example.width,preview.structuredContent.example.height)<=960);assert.ok(png.data.length<=440000);await writeFile(out+"/preview.png",Buffer.from(png.data,"base64"));
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true});
 const page=await browser.newPage({viewport:{width:1120,height:900}});const errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(base);await page.evaluate(result=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:result}}})),r);
 await page.locator('[data-scene-clipped-to="mask"]').first().waitFor();assert.equal(await page.locator('[data-scene-clipped-to="mask"]').count(),2);assert.equal(await page.locator('[data-element="g"] linearGradient').count(),1);
 const pixels=await page.evaluate(async data=>{const i=new Image();i.src="data:image/png;base64,"+data;await i.decode();const c=document.createElement("canvas");c.width=800;c.height=600;const ctx=c.getContext("2d");ctx.drawImage(i,0,0,800,600);return Object.fromEntries(Object.entries({outside:[220,430],inside:[400,380],blueLeft:[330,250],blueRight:[470,250]}).map(([k,[x,y]])=>[k,[...ctx.getImageData(x,y,1,1).data].slice(0,3)]));},png.data);
 assert.ok(pixels.outside.every(v=>v>245),JSON.stringify(pixels));assert.ok(pixels.inside[0]>170&&pixels.inside[1]<80,JSON.stringify(pixels));assert.ok(pixels.blueLeft[2]>100&&pixels.blueRight[1]>pixels.blueLeft[1]+20,JSON.stringify(pixels));assert.deepEqual(errors,[]);
 await page.locator(".canvas-viewport").screenshot({path:out+"/browser.png"});await writeFile(out+"/report.json",JSON.stringify({pixels,preview:preview.structuredContent.example,errors},null,2));console.log("PASS clip outside transparent, inside color, gradient changes across material; real preview PNG + browser");
}finally{await browser?.close();server.kill()}

import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {chromium} from "playwright-core";
import {compileSemantic} from "../lib/semantic-story.mjs";
const out=resolve(process.env.VIS_OUT||"/tmp/w2v-scene-program"),base="http://127.0.0.1:4182";
await mkdir(out,{recursive:true});
const board={title:"Scene program fixture",summary:"Illustrative values; not a design benchmark.",canvas:{width:960,height:640},art:{paper:"#14222D",ink:"#F5EEDD"}};
const story={...board,marks:[{id:"a",kind:"rect",box:[10,10,50,50],fill:"#497889"},{id:"b",kind:"ellipse",box:[10,10,50,50],fill:"#A76B4C"},{id:"t",kind:"text",box:[25,25,850,60],text:"A two-part group moves together",size:30}],frames:[{id:"outer",box:[10,20,50,50],members:["a"]},{id:"inner",parent:"outer",box:[25,25,50,50],members:["b"]}],sequence:[{title:"Initial",show:["outer","t"]},{title:"Translated",show:["outer","t"],shift:[{target:"outer",by:[160,0]}]}]};
const count={...board,marks:[{kind:"count",id:"n",box:[40,140,360,420],label:"Items",unit:"items",count:3,color:"#77C2B4"},{kind:"text",id:"t",box:[470,200,430,90],text:"Twice: 6",size:35}],scenario:{inputs:[{id:"v",label:"Items",range:[0,10,1,3]}],derive:[{id:"twice",label:"Twice",op:"multiply",operands:["v",2],decimals:0}],bind:[{mark:"n",value:"v"},{mark:"t",value:"twice",prefix:"Twice: "}]}};
const model={...board,datasets:[{id:"d",type:"series",label:"Example geometry",status:"scenario",unit:"cm",rows:[{id:"side",label:"Side",value:4}]}],marks:[{id:"t",kind:"text",box:[30,20,900,55],text:"Square: area changes with side length",size:32},{id:"square",kind:"dataArt",box:[30,90,900,520],label:"Square dimensions",dataset:"d",mapping:"model_geometry",model:{type:"square",side:"side",maxSide:9},colors:["#77C2B4","#E8B06C"]}],scenario:{inputs:[{id:"s",label:"Side",range:[1,9,1,4],unit:"cm"}],derive:[{id:"area",label:"Area",op:"multiply",operands:["s","s"],unit:"cm²",decimals:0}],bind:[{mark:"square",row:"side",value:"s"}]}};
const child=spawn(process.execPath,["scripts/dev.mjs"],{stdio:["ignore","pipe","inherit"]});let browser;
const receipt={version:"0.32.8",scope:"Developer-authored real MCP/browser behavior regression, not aesthetic acceptance",checks:[],frames:[]};
const rpc=async(name,args)=>{const r=await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})});const j=await r.json();assert.ok(j.result&&!j.result.isError,JSON.stringify(j));return j.result;};
try{
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("Startup timeout")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok();}});child.once("exit",bad);});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true});
 const page=await browser.newPage({viewport:{width:1120,height:1000},reducedMotion:"reduce"});await page.goto(base);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 const show=async(mode,artboard)=>{const pre=await rpc("get_visual_guide",{topic:"creative",section:"preflight",draft:{mode,artboard}});assert.equal(pre.structuredContent.example.ok,true,JSON.stringify(pre));const result=await rpc("create_"+mode,{artboard});assert.equal(result._meta["world2/rendererVersion"],"0.32.8");await page.evaluate(r=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:r}}})),result);await page.locator(".canvas-viewport > svg [data-element]").first().waitFor();return result.structuredContent.presentation;};
 const capture=async tag=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const data=await page.locator(".canvas-viewport").screenshot({path:join(out,tag+".png")});receipt.frames.push({tag,sha256:createHash("sha256").update(data).digest("hex")});};
 const transform=async id=>page.locator('[data-element="'+id+'"]').evaluate(g=>{const m=g.transform.baseVal.consolidate().matrix;return [m.e,m.f]});
 const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,`expected ${b}, got ${a}`);
 const p=await show("story",story),c=compileSemantic(p.story.semantic,p.document,p.story.rate),ev=c.events.find(e=>e.action==="move"),slider=page.getByRole("slider",{name:"Timeline position"});
 for(const [tag,time,dx] of [["before",c.cues[1]-.04,0],["middle",ev.time+ev.duration/2,80],["after",c.duration,160],["reverse",c.cues[1]-.04,0]]){
  await slider.fill(String(time));const a=await transform("a"),b=await transform("b"),aa=p.document.elements.find(e=>e.id==="a"),bb=p.document.elements.find(e=>e.id==="b");
  // Slider resolution .01s can round mid-time; relative spacing must be exact.
  near(b[0]-a[0],bb.x-aa.x);near(b[1]-a[1],bb.y-aa.y);near(a[0]-aa.x,dx,tag==="middle"?6:1e-5);await capture("story-"+tag);
  receipt.checks.push({tag,relative:[b[0]-a[0],b[1]-a[1]],dx:a[0]-aa.x});
 }
 const poseBoard={...board,marks:[{id:"blade",kind:"path",box:[350,250,200,100],points:[[0,45],[90,0],[100,55],[10,100]],closed:true,fill:"#A76B4C"},{id:"t",kind:"text",box:[25,25,850,60],text:"An individual mark changes pose",size:30}],sequence:[{title:"Initial",show:["blade","t"],pose:[{mark:"blade",rotation:-45,scale:.75}]},{title:"Opened",show:["blade","t"],pose:[{mark:"blade",rotation:45,scale:1.25}]},{title:"Return",show:["blade","t"]}]};
 const pp=await show("story",poseBoard),pc=compileSemantic(pp.story.semantic,pp.document,pp.story.rate);
 assert.ok(await page.locator(".composition").evaluate(e=>e.firstElementChild.classList.contains("canvas-viewport")));
 for(const [tag,time,angle,scale] of [["initial",0,-45,.75],["middle",pc.cues[1]+.425,0,1],["open",pc.cues[1]+1,45,1.25],["return",pc.duration,0,1],["reverse",pc.cues[1]-.04,-45,.75]]){
  await page.getByRole("slider",{name:"Timeline position"}).fill(String(time));
  const state=await page.locator('[data-element="blade"]').evaluate(g=>{const m=g.transform.baseVal.consolidate().matrix;return {angle:Math.atan2(m.b,m.a)*180/Math.PI,scale:Math.hypot(m.a,m.b),opacity:Number(g.style.opacity),visible:g.dataset.visible}});assert.equal(state.visible,"1");assert.equal(state.opacity,1);
  near(state.angle,angle,tag==="middle"?3:.0001);near(state.scale,scale,tag==="middle"?.025:.0001);await capture("pose-"+tag);receipt.checks.push({tag:"pose-"+tag,...state});
 }
 await show("explorer",count);assert.ok(await page.locator(".explorer-view").evaluate(e=>e.nextElementSibling.classList.contains("explorer-controls")));const range=page.getByRole("slider",{name:"Items",exact:true});
 for(const value of [3,0,10,3]){await range.fill(String(value));await page.waitForFunction(v=>document.querySelectorAll('[data-element="n"] [data-repeat-mark]').length===v&&document.querySelector('[data-element="t"]').textContent.includes("Twice: "+v*2),value);assert.equal(await page.locator('[data-element="n"] [data-repeat-mark]').count(),value);assert.match(await page.locator('[data-element="t"]').textContent(),new RegExp("Twice: "+value*2));await capture("count-"+value+"-"+receipt.frames.length);receipt.checks.push({tag:"exact-count",value,twice:value*2});}
 await show("explorer",model);const side=page.getByRole("slider",{name:"Side",exact:true}),body=page.locator('[data-element="square"] [data-model-body]');let scale;
 for(const value of [4,1,9,4]){await side.fill(String(value));await page.waitForFunction(v=>document.querySelector(".explorer-result strong")?.textContent===v*v+" cm²",value);const w=Number(await body.getAttribute("width")),h=Number(await body.getAttribute("height"));near(w,h);if(!scale)scale=w/value;near(w,value*scale);assert.equal(await page.locator(".explorer-result strong").innerText(),value*value+" cm²");await capture("square-"+value+"-"+receipt.frames.length);receipt.checks.push({tag:"square",value,w,h,area:value*value});}
 assert.deepEqual(errors,[]);await writeFile(join(out,"report.json"),JSON.stringify(receipt,null,2));console.log("PASS",receipt.checks.length,"state checks",receipt.frames.length,"PNG frames");
}finally{await browser?.close();child.kill();}

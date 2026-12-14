// Reuse the actual Web Studio export renderer, with isolated browser context and a closed network.
import {chromium} from "playwright-core";
import {readFile,mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath,pathToFileURL} from "node:url";
import {normalizeRender,assertObservedState} from "../lib/delivery.mjs";
const root=fileURLToPath(new URL("../public/",import.meta.url));
const origin="http://127.0.0.1:4182";
const MIME={png:"image/png",svg:"image/svg+xml",json:"application/json"};
export async function renderWork(raw,{executablePath=process.env.CHROME_PATH,timeout=25000}={}){
 const request=normalizeRender(raw);let data,observedState;
 const readState=page=>page.evaluate(()=>{
 const root=document.querySelector(".composition"),nodes=[...root.querySelectorAll(".canvas-viewport > svg [data-element][data-visible='1']")];
 return {step:root.dataset.storyStep===""||root.dataset.storyStep===undefined?null:Number(root.dataset.storyStep),time:root.dataset.timelineTime===undefined?null:Number(root.dataset.timelineTime),values:Object.fromEntries([...document.querySelectorAll("input[data-scenario-input-id]")].map(x=>[x.dataset.scenarioInputId,Number(x.value)])),visibleElementIds:nodes.map(x=>x.dataset.element),labels:Object.fromEntries(nodes.map(x=>[x.dataset.element,x.getAttribute("aria-label")??x.textContent??""])),narration:root.querySelector(".canvas-narration")?.textContent??null};
 });
 if(request.format==="json")data=Buffer.from(JSON.stringify(request.work,null,2));
 else{
 const dir=await mkdtemp(join(tmpdir(),"world2-render-"));let browser;
 try{
 browser=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"],timeout});
 const ctx=await browser.newContext({viewport:{width:1440,height:1800},acceptDownloads:true,reducedMotion:"reduce",serviceWorkers:"block"});
 await ctx.route("**/*",async route=>{const u=new URL(route.request().url());if(u.origin!==origin||u.search)return route.abort();
 const path=u.pathname;let mime;
 if(path==="/")mime="text/html";
 else if(/^\/assets\/v0291\/(echarts|p5|konva|three|math|video|shader-field)\.js$/.test(path))mime="application/javascript";
 else if(/^\/(favicon\.ico|apple-touch-icon\.png|brand\/favicon-32\.png)$/.test(path))mime=path.endsWith(".ico")?"image/x-icon":"image/png";
 else return route.abort();
 try{return await route.fulfill({contentType:mime,body:await readFile(join(root,path==="/"?"index.html":path.slice(1)))})}catch{return route.abort()}
 });
 const page=await ctx.newPage();page.setDefaultTimeout(timeout);const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(origin+"/");
 await page.evaluate(work=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:{structuredContent:{presentation:work}}}}})),request.work);
 await page.locator(".canvas-viewport > svg [data-element]").first().waitFor();
 if(request.values){for(const [id,n] of Object.entries(request.values)){const v=request.work.explorer.variables.find(x=>x.id===id);await page.getByRole("slider",{name:v.label,exact:true}).fill(String(n));}await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))}
 if(request.step!==undefined){const next=page.getByRole("button",{name:({zh:"下一步",en:"Next",de:"Weiter",fr:"Suivant"}[request.work.document.language]??"Next"),exact:true});
 for(let i=0;i<request.step;i++)await next.click();
 await page.waitForFunction(n=>Number(document.querySelector(".composition").dataset.storyStep)===n,request.step);}
 if(request.time!==undefined){if(!request.work.story?.timeline)throw Error("Continuous time requires an explicit story timeline; use the initial frame for stepped stories");const s=page.getByRole("slider",{name:({zh:"播放进度",en:"Timeline position",de:"Zeitposition",fr:"Position temporelle"}[request.work.document.language]??"Timeline position")});const max=Number(await s.getAttribute("max"));if(!Number.isFinite(max)||request.time>max)throw Error("Requested time outside rendered timeline");await s.fill(String(request.time));}
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForFunction(()=>[...document.querySelectorAll('.canvas-viewport [data-visible="1"][data-math-state]')].every(e=>e.dataset.mathState==="ready")&&[...document.querySelectorAll('.canvas-viewport .engine-shell')].every(e=>["ready","error"].includes(e.dataset.renderState)));
 if(await page.locator('.canvas-viewport .engine-shell[data-render-state="error"]').count())throw Error("Renderer engine reported error");
 observedState=assertObservedState(request,await readState(page));
 const labels={png:request.work.document.language==="zh"?"导出 PNG":"Export PNG",svg:({zh:"导出 SVG",de:"SVG exportieren",fr:"Exporter SVG"}[request.work.document.language]??"Export SVG")};
 await page.locator(".composition-editor > summary").click();await page.locator(".export-menu > summary").click();
 const [download]=await Promise.all([page.waitForEvent("download",{timeout}),page.getByRole("button",{name:labels[request.format],exact:true}).click()]);
 const path=join(dir,"frame."+request.format);await download.saveAs(path);data=await readFile(path);
 const after=assertObservedState(request,await readState(page));
 if(JSON.stringify(after)!==JSON.stringify(observedState))throw Error("Displayed state changed during frame export");
 if(errors.length)throw Error("Renderer page errors: "+errors.join("; ").slice(0,400));
 }finally{await browser?.close();await rm(dir,{recursive:true,force:true})}
 }
 if(data.length>4_000_000)throw Error("Rendered artifact exceeds 4 MB; reduce canvas complexity");
 return {format:request.format,mimeType:MIME[request.format],bytes:data.length,sha256:createHash("sha256").update(data).digest("hex"),data:data.toString("base64"),scope:request.format==="json"?"editable-work":"single-frame",...(observedState?{observedState}:{})};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {writeFile}=await import("node:fs/promises");try{const raw=JSON.parse(await readFile(process.argv[2],"utf8"));const result=await renderWork(raw);await writeFile(process.argv[3],Buffer.from(result.data,"base64"));console.log(JSON.stringify({...result,data:undefined}));}catch(e){console.error(e.message);process.exitCode=1;}
}

// Reuse the actual Web Studio export renderer, with isolated browser context and a closed network.
import {chromium} from "playwright-core";
import {readFile,mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath,pathToFileURL} from "node:url";
import {compileSemantic} from "../lib/semantic-story.mjs";
import {readState} from "./render-state.mjs";
import {normalizeRender,assertObservedState} from "../lib/delivery.mjs";
const root=fileURLToPath(new URL("../public/",import.meta.url));
const origin="http://127.0.0.1:4182";
const MIME={png:"image/png",svg:"image/svg+xml",json:"application/json"};
export async function renderWork(raw,{executablePath=process.env.CHROME_PATH,timeout=25000,preview=false}={}){
 const request=normalizeRender(raw);let data,arrivalReadout,observedState;
 if(request.format==="json")data=Buffer.from(JSON.stringify(request.work,null,2));
 else{
 const dir=await mkdtemp(join(tmpdir(),"world2-render-"));let browser;
 try{
 browser=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"],timeout});
 const ctx=await browser.newContext({viewport:{width:1440,height:1800},acceptDownloads:true,reducedMotion:"reduce",serviceWorkers:"block"});
 await ctx.route("**/*",async route=>{const u=new URL(route.request().url());if(u.origin!==origin||u.search)return route.abort();
 const path=u.pathname;let mime;
 if(path==="/")mime="text/html";
 else if(/^\/assets\/v0328\/(echarts|p5|konva|three|math|video|shader-field)\.js$/.test(path))mime="application/javascript";
 else if(/^\/(favicon\.ico|apple-touch-icon\.png|brand\/favicon-32\.png)$/.test(path))mime=path.endsWith(".ico")?"image/x-icon":"image/png";
 else return route.abort();
 try{return await route.fulfill({contentType:mime,body:await readFile(join(root,path==="/"?"index.html":path.slice(1)))})}catch{return route.abort()}
 });
 const page=await ctx.newPage();page.setDefaultTimeout(timeout);const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(origin+"/");
 await page.evaluate(work=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:{structuredContent:{presentation:work}}}}})),request.work);
 await page.locator(".canvas-viewport > svg [data-element]").first().waitFor();
 if(request.values){for(const [id,n] of Object.entries(request.values)){const v=request.work.explorer.variables.find(x=>x.id===id);await page.getByRole("slider",{name:v.label,exact:true}).fill(String(n));}await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))}
 if(request.step!==undefined){const work=request.work,timeline=work.story.timeline??(work.story.semantic?compileSemantic(work.story.semantic,work.document,work.story.rate):null);if(timeline){request.time=Math.max(timeline.cues[request.step],(timeline.cues[request.step+1]??timeline.duration)-.02);}else{const next=({en:"Next",zh:"下一步",de:"Weiter",fr:"Suivant"})[work.document.language];for(let i=0;i<request.step;i++)await page.getByRole("button",{name:next,exact:true}).click();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))}}
 if(request.time!==undefined){const s=page.getByRole("slider",{name:({zh:"播放进度",en:"Timeline position",de:"Zeitposition",fr:"Position temporelle"}[request.work.document.language]??"Timeline position")});if(!await s.count())throw Error("This is a step-only Story: use a step selector instead of time");const max=Number(await s.getAttribute("max"));if(!Number.isFinite(max)||request.time>max)throw Error("Requested time outside rendered timeline");await s.fill(String(request.time));}
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForFunction(()=>[...document.querySelectorAll('.canvas-viewport [data-visible="1"][data-math-state]')].every(e=>e.dataset.mathState==="ready")&&[...document.querySelectorAll('.canvas-viewport .engine-shell')].every(e=>["ready","error"].includes(e.dataset.renderState)));
 // Record the text actually mounted in the active SVG before export.
 // This is not OCR and cannot certify legibility or absence of occlusion.
 if(preview&&request.work.document.explanation?.countArrivals){
  const readout=page.locator('.canvas-viewport [data-element="arrival_count"][data-visible="1"] text[data-arrivals]');
  if(await readout.count()===1&&await readout.isVisible()){
   const text=(await readout.textContent()??"").trim();
   const match=text.match(/(\d+)$/);
   if(match)arrivalReadout=Number(match[1]);
  }
 }
 if(await page.locator('.canvas-viewport .engine-shell[data-render-state="error"]').count())throw Error("Renderer engine reported error");
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 observedState=assertObservedState(request,await readState(page));
 const labels={png:request.work.document.language==="zh"?"导出 PNG":"Export PNG",svg:({zh:"导出 SVG",de:"SVG exportieren",fr:"Exporter SVG"}[request.work.document.language]??"Export SVG")};
 await page.locator(".composition-editor > summary").click();await page.locator(".export-menu > summary").click();
 const [download]=await Promise.all([page.waitForEvent("download",{timeout}),page.getByRole("button",{name:labels[request.format],exact:true}).click()]);
 const path=join(dir,"frame."+request.format);await download.saveAs(path);data=await readFile(path);
 if(preview&&request.format==="png"){const encoded=await page.evaluate(async b64=>{const img=new Image();img.src="data:image/png;base64,"+b64;await img.decode();let limit=960;while(limit>=360){const scale=Math.min(1,limit/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext("2d").drawImage(img,0,0,c.width,c.height);const d=c.toDataURL("image/png").split(",")[1];if(d.length<=440000)return d;limit=Math.floor(limit*.75);}throw Error("Unable to fit preview transport budget");},data.toString("base64"));data=Buffer.from(encoded,"base64");}

 const after=assertObservedState(request,await readState(page));if(JSON.stringify(after)!==JSON.stringify(observedState))throw Error("Displayed state changed during frame export");
 if(errors.length)throw Error("Renderer page errors: "+errors.join("; ").slice(0,400));
 }finally{await browser?.close();await rm(dir,{recursive:true,force:true})}
 }
 if(data.length>4_000_000)throw Error("Rendered artifact exceeds 4 MB; reduce canvas complexity");
 return {...(observedState?{observedState}:{}),...(arrivalReadout!==undefined?{arrivalReadout}:{}),format:request.format,mimeType:MIME[request.format],bytes:data.length,sha256:createHash("sha256").update(data).digest("hex"),data:data.toString("base64"),scope:request.format==="json"?"editable-work":"single-frame"};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {writeFile}=await import("node:fs/promises");try{const raw=JSON.parse(await readFile(process.argv[2],"utf8"));const result=await renderWork(raw);await writeFile(process.argv[3],Buffer.from(result.data,"base64"));console.log(JSON.stringify({...result,data:undefined}));}catch(e){console.error(e.message);process.exitCode=1;}
}

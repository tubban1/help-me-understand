// Preview only: independent pages, no external origins, downloads or navigation.
import {readState} from "./render-state.mjs";
import {assertObservedState} from "../lib/delivery.mjs";
import {pixelProbe} from "./pixel-probe.mjs";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";
import {widgetHtml} from "../lib/widget.generated.mjs";
import {compileSemantic} from "../lib/semantic-story.mjs";
const require=createRequire(import.meta.url);
export async function studioPreview(request,{timeout=13000,preview,session}={}){
 if(!preview||request.format!=="png")throw Error("Preview only");
 const start=Date.now(),work=request.work;
 const [{chromium},runtime]=await Promise.all([import("playwright-core"),process.env.CHROME_PATH?null:import("@sparticuz/chromium")]);
 const binary=runtime?.default;
 const browser=session?.browser??await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROME_PATH,args:binary?binary.args:[],timeout});
 if(session)session.browser=browser;
 try{
 const page=session?.page??await browser.newPage({viewport:{width:760,height:1200},reducedMotion:"reduce",serviceWorkers:"block",acceptDownloads:false});
 page.setDefaultTimeout(Math.max(500,Math.min(5000,timeout-(Date.now()-start))));
 const origin="https://studio.invalid";
 const css=binary?await readFile(require.resolve("@fontsource/noto-sans-sc/400.css"),"utf8"):"";
 if(!session?.page)await page.route("**/*",async route=>{
  const url=route.request().url();
  if(url===origin+"/")return route.fulfill({contentType:"text/html",body:widgetHtml,headers:{"Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src 'self'; img-src data: blob:; connect-src 'none'"}});
  const file=url.slice(origin.length);
  if(binary&&url.startsWith(origin+"/")&&/^\/files\/noto-sans-sc-[a-z0-9-]+\.woff2?$/.test(file)){
   try{return await route.fulfill({contentType:"font/woff2",body:await readFile(require.resolve("@fontsource/noto-sans-sc"+file))})}catch{}
  }
  return route.abort();
 });
 if(session)session.page=page;
 await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
 if(css)await page.addStyleTag({content:css+'body,body *:not(script){font-family:"Noto Sans SC",sans-serif!important}'});
 await page.evaluate(work=>window.dispatchEvent(new CustomEvent("openai:set_globals",{detail:{globals:{toolOutput:{structuredContent:{presentation:work}}}}})),work);
 await page.locator(".canvas-viewport > svg [data-element]").first().waitFor({state:"attached"});
 if(request.values)for(const [i,v] of work.explorer.variables.entries()){
  if(Object.hasOwn(request.values,v.id))await page.locator(".explorer-controls input[type=range]").nth(i).fill(String(request.values[v.id]));
 }
 let time=request.time;
 if(request.step!==undefined){
  const t=work.story.timeline??(work.story.semantic?compileSemantic(work.story.semantic,work.document,work.story.rate):null);
  if(t)time=Math.max(t.cues[request.step],(t.cues[request.step+1]??t.duration)-.02);
  else for(let i=0;i<request.step;i++)await page.getByRole("button",{name:({zh:"下一步",en:"Next",de:"Weiter",fr:"Suivant"})[work.document.language],exact:true}).click();
 }
 if(time!==undefined)await page.getByRole("slider",{name:({zh:"播放进度",en:"Timeline position",de:"Zeitposition",fr:"Position temporelle"})[work.document.language]}).fill(String(time));
 await page.evaluate(async()=>{document.body.getBoundingClientRect();await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
 if(await page.locator('[data-visible="1"][data-math-state]:not([data-math-state=ready]),.embedded-engine').count())throw Error("Optional engine requires host inspection");
 const observedState=assertObservedState({...request,...(time===undefined?{}:{time})},await readState(page));
 const visualIssues=await page.evaluate(()=>{
  const issues=[],canvas=document.querySelector(".canvas-viewport>svg").getBoundingClientRect();
  for(const el of document.querySelectorAll('.canvas-viewport [data-visible="1"] text')){
   const id=el.closest("[data-element]").dataset.element,box=el.getBoundingClientRect();
   if(!box.width||!box.height||el.closest("details:not([open])"))continue;
   if(el.hasAttribute("data-text-truncated"))issues.push({id,problem:"truncated"});
   if(box.left<canvas.left-2||box.right>canvas.right+2||box.top<canvas.top-2||box.bottom>canvas.bottom+2)issues.push({id,problem:"outside frame"});
  }
  return issues.slice(0,10);
 });
 const h=Math.ceil(await page.locator("#app").evaluate(el=>el.getBoundingClientRect().bottom));
 if(!h||h>3100)throw Error("Outside preview budget");
 const count=await page.locator('[data-visible="1"] text[data-arrivals]').allTextContents();
 const bytes=await page.screenshot({clip:{x:0,y:0,width:760,height:h},fullPage:true,animations:"disabled"});
 const pixelAudit=await page.evaluate(pixelProbe,bytes.toString("base64")).catch(()=>null);
 return {observedState,pixelAudit,visualIssues,format:"png",mimeType:"image/png",sha256:createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length,data:bytes.toString("base64"),arrivalReadout:count.length?Number(count[0].match(/(\d+)\s*$/)?.[1]):undefined};
 }finally{if(!session)await browser.close()}
}
studioPreview.autoPreview=true;
studioPreview.autoCurate=true;
// One isolated browser per tool invocation. Navigate to a fresh document for
// each sample, reusing font and browser startup only inside this request.
studioPreview.session=()=>{
 const session={};
 const render=Object.assign((req,opts)=>studioPreview(req,{...opts,session}),{autoPreview:true,autoCurate:true});
 return {render,close:async()=>{await session.browser?.close().catch(()=>{})}};
};

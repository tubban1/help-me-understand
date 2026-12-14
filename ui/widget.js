import {diagnosticsEnabled} from "./chrome.js";
import brandLogo from "../public/brand/logo-256.webp";
import {validatePortableWork} from "../lib/portable.mjs";
import {worksPanel} from "./works-panel.js";
import {createScenarioStore} from "../lib/presentation.mjs";
import rough from "roughjs";

import {browserDesign,themeVariables} from "../lib/themes.mjs";
import {scaleLinear,scaleBand,line,extent} from "d3";
import {App} from "@modelcontextprotocol/ext-apps";
import {validateBrief} from "../lib/brief.mjs";
import {candidateSetSchema} from "../lib/director.mjs";
import {prepare,project,exampleExplorer,mixedDemo} from "../lib/presentation.mjs";
import {compositionDemo,validateComposition} from "../lib/composition.mjs";
import {chooseLayout,researchPanel} from "./quality-feedback.js";
import {createCompositionView} from "./composition.js";
import {studioDemo} from "../lib/scenes.mjs";
import {diagram,sketchStory,lazyEngine,accessibleGraph,exactData} from "./scene.js";
const demo=validateBrief(studioDemo);
const appEl=document.getElementById("app");
const NS="http://www.w3.org/2000/svg";
let current=demo,composition=new URLSearchParams(location.search).get("gallery")==="engines"?null:new URLSearchParams(location.search).get("demo")==="story"?compositionDemo:prepare("brief",{director:{title:"Illustrative comparison",summary:"Example values, not measured observations.",dataset:{id:"demo",type:"series",label:"Illustrative categories",unit:"units",status:"illustrative",rows:[{id:"a",label:"A",value:18},{id:"b",label:"B",value:31},{id:"c",label:"C",value:24}]}}}).document,bridge=null,presentation=null,style="sketch",isDemo=true,playback=[],generation=0,activeView=null,feedbackCapability=null,layoutReport=null,workState={session:null};
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function brandMark(){const image=el("img","brand-mark");image.src=brandLogo;image.alt="";image.width=30;image.height=30;return image}
function svgEl(tag,attrs={},text){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!=null)e.textContent=text;return e}
function button(label,fn,cls){let b=el("button",cls,label);b.type="button";b.addEventListener("click",fn);return b}
function add(parent,...children){parent.append(...children.filter(Boolean));return parent}
function cited(ids){if(!ids?.length)return null;const a=el("span","refs",ids.map(id=>"["+id+"]").join(" "));a.title=ids.map(id=>current.sources.find(s=>s.id===id)?.label??id).join("; ");return a}
function makeSvg(w,h,label){return svgEl("svg",{viewBox:"0 0 "+w+" "+h,role:"img","aria-label":label,xmlns:NS})}
const palette={neutral:"#697d91",positive:"#37836b",warning:"#bb832b",negative:"#b95659"};
function mark(svg,type,args,tone="neutral",seed=1){
  const color=palette[tone]??palette.neutral;
  if(style==="sketch"){
    const rc=rough.svg(svg);const opts={seed,roughness:1.1,bowing:.7,stroke:color,strokeWidth:1.8,fill:color,fillStyle:"hachure",fillWeight:1,hachureGap:5};
    const g=type==="rect"?rc.rectangle(...args,opts):type==="line"?rc.line(...args,{...opts,fill:undefined}):rc.circle(...args,opts);svg.append(g);return g;
  }
  let g;if(type==="rect")g=svgEl("rect",{x:args[0],y:args[1],width:args[2],height:args[3],rx:3,fill:color,opacity:.86});
  else if(type==="line")g=svgEl("line",{x1:args[0],y1:args[1],x2:args[2],y2:args[3],stroke:color,"stroke-width":2});
  else g=svgEl("circle",{cx:args[0],cy:args[1],r:args[2]/2,fill:color});
  svg.append(g);return g;
}
function chart(block){
 const W=650,H=285,m={l:58,r:22,t:23,b:70};let s=makeSvg(W,H,block.title);
 let values=block.points.map(p=>p.value);const [lo,hi]=extent(values);
 const y=scaleLinear().domain([Math.min(0,lo),Math.max(0,hi)||1]).nice().range([H-m.b,m.t]);
 const x=scaleBand().domain(block.points.map((_,i)=>i)).range([m.l,W-m.r]).padding(.3);
 for(let t of y.ticks(5)){s.append(svgEl("line",{x1:m.l,x2:W-m.r,y1:y(t),y2:y(t),stroke:"#8594a6","stroke-opacity":.22}));s.append(svgEl("text",{x:m.l-9,y:y(t)+4,"text-anchor":"end",class:"axis"},String(t)));}
 const xy=block.points.map((p,i)=>[x(i)+x.bandwidth()/2,y(p.value)]);
 if(block.chart==="line")s.append(svgEl("path",{d:line()(xy),fill:"none",stroke:palette.positive,"stroke-width":2.5,"stroke-linejoin":"round"}));
 block.points.forEach((p,i)=>{
 const cx=xy[i][0],cy=xy[i][1];let g;
 if(block.chart==="bar")g=mark(s,"rect",[x(i),Math.min(y(0),cy),x.bandwidth(),Math.max(1,Math.abs(y(0)-cy))],p.value<0?"negative":"positive",i+3);
 else g=mark(s,"circle",[cx,cy,10],"positive",i+3);
 g.append(svgEl("title",{},p.label+": "+p.value+(block.unit?" "+block.unit:"")));
 let label=svgEl("text",{x:cx,y:H-m.b+19,"text-anchor":"end",transform:"rotate(-35 "+cx+" "+(H-m.b+19)+")",class:"axis"},p.label.length>12?p.label.slice(0,11)+"…":p.label);s.append(label);
 if(block.points.length<=10)s.append(svgEl("text",{x:cx,y:cy+(p.value<0?14:-8),"text-anchor":"middle",class:"value"},p.value));
 });
 if(block.unit)s.append(svgEl("text",{x:m.l,y:13,class:"axis"},block.unit));
 const panel=el("div","chart-panel");panel.append(s);
 const details=el("details","data-table");details.append(el("summary",null,"View exact data"));const table=el("table");for(const p of block.points){const row=el("tr");add(row,el("th",null,p.label),el("td",null,p.value+(block.unit?" "+block.unit:"")),add(el("td"),cited(p.refs)));table.append(row)}details.append(table);panel.append(details);panel.append(button("Export SVG",()=>saveSvg(s,block.title),"quiet"));return panel;
}
function saveSvg(svg,title){const data=new XMLSerializer().serializeToString(svg);const blob=new Blob([data],{type:"image/svg+xml"});const url=URL.createObjectURL(blob);const a=el("a");a.href=url;a.download=title.replace(/[^\p{L}\p{N}_-]/gu,"-").slice(0,70)+".svg";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function rowItem(item,i,type){let li=el("li","entry "+item.tone);const icon=el("span","index",type==="flow"||type==="timeline"||type==="story"?String(i+1):"•");const body=add(el("div","entry-body"),el("strong",null,item.label),cited(item.refs));if(item.detail)body.append(el("p",null,item.detail));return add(li,icon,body)}
function story(block){let out=el("div","story");const list=el("ol","steps");const rows=block.items.map((item,i)=>rowItem(item,i,"story"));rows.forEach(r=>list.append(r));let index=0,timer=null;
 const status=el("span","counter");const next=button("Next",()=>show(index+1));const back=button("Back",()=>show(index-1),"quiet");let play=button("Play",()=>{if(timer){clearInterval(timer);timer=null;play.textContent="Play";return}if(index===rows.length-1)show(0);play.textContent="Pause";timer=setInterval(()=>{if(index>=rows.length-1){clearInterval(timer);timer=null;play.textContent="Play"}else show(index+1)},1100)});const all=button("Show all",()=>{if(timer){clearInterval(timer);timer=null;play.textContent="Play"}show(rows.length-1)},"quiet");
 function show(n){index=Math.max(0,Math.min(rows.length-1,n));rows.forEach((r,i)=>{r.hidden=i>index;r.classList.toggle("active",i===index)});status.textContent=(index+1)+" / "+rows.length;back.disabled=index===0;next.disabled=index===rows.length-1}
 const controls=add(el("div","controls"),back,next,play,all,status);show(0);playback.push(()=>{if(timer)clearInterval(timer)});return add(out,controls,list)}
function blockView(b){const sec=el("section","block block-"+b.type);add(sec,add(el("h2"),document.createTextNode(b.title),cited(b.refs)));
 if(b.type==="metrics"){let grid=el("div","metrics");b.items.forEach(i=>{let card=add(el("div","metric "+i.tone),el("span","label",i.label),el("div","metric-value",i.value),cited(i.refs));if(i.detail)card.append(el("p",null,i.detail));grid.append(card)});sec.append(grid)}
 else if(b.type==="chart")sec.append(chart(b));
 else if(b.type==="story")sec.append(sketchStory(b,style,playback));
 else if(b.type==="diagram")sec.append(diagram(b,style,playback));
 else if(b.type==="flow"||b.type==="timeline"){let graph={title:b.title,type:"diagram",layout:"free",nodes:b.items.map((i,j)=>({id:String(j),label:i.label,detail:i.detail,tone:i.tone,refs:i.refs,shape:j===0||j===b.items.length-1?"circle":"box",x:10+80*(j%3)/Math.min(2,b.items.length-1),y:b.items.length<=3?50:10+80*Math.floor(j/3)/Math.max(1,Math.ceil(b.items.length/3)-1)})),edges:b.items.slice(1).map((_,i)=>({from:String(i),to:String(i+1),refs:[]}))};sec.append(diagram(graph,style,playback));}
 else if(b.type==="board"||b.type==="space"){sec.append(lazyEngine(b.type==="board"?"konva":"three",b,playback),accessibleGraph(b));}
 else if(b.type==="units"||b.type==="series"){sec.append(lazyEngine(b.type==="units"?"p5":"echarts",b,playback),exactData(b));}
 else {const list=el("ol","entries "+b.type);b.items.forEach((i,j)=>list.append(rowItem(i,j,b.type)));sec.append(list)}
 return sec}
function modeNavigation(){const nav=el("nav","demo-navigation");nav.setAttribute("aria-label","Demo modes");const choices=[["Brief",()=>prepare("brief",{director:{title:"Illustrative comparison",summary:"Example values, not measured observations.",dataset:{id:"demo",type:"series",label:"Illustrative categories",unit:"units",status:"illustrative",rows:[{id:"a",label:"A",value:18},{id:"b",label:"B",value:31},{id:"c",label:"C",value:24}]}}})],["Story",()=>prepare("story",{document:compositionDemo,story:{voice:"silent"}})],["Explorer",()=>prepare("explorer",exampleExplorer)],["Mixed canvas",()=>prepare("brief",{document:mixedDemo})],["Engine gallery",()=>null]];for(const [name,make] of choices)nav.append(button(name,()=>{presentation=make();composition=presentation?.document??null;render()},"quiet"));return nav}
function render(){playback.forEach(fn=>fn());playback=[];activeView=null;generation++;appEl.replaceChildren();appEl.dataset.style=style;
 if(composition){renderComposition();return;}delete appEl.dataset.theme;for(const k of Object.keys(themeVariables(browserDesign("sketch"))))appEl.style.removeProperty(k);
 const header=el("header");add(header,add(el("div","brand"),brandMark(),el("span",null,"HELP ME UNDERSTAND")),el("div","switcher"));
 const hero=add(el("div","hero"),isDemo?el("div","eyebrow","ILLUSTRATIVE DEMO"):null,el("h1",null,current.title),el("p","summary",current.summary));if(current.audience)hero.append(el("div","audience","For "+current.audience));
 if(isDemo)header.append(modeNavigation());add(appEl,header,hero);const editorial=el("div","editorial");current.blocks.forEach(b=>editorial.append(blockView(b)));appEl.append(editorial);
 if(current.sources.length){const d=el("details","sources");d.append(el("summary",null,"Sources & evidence ("+current.sources.length+")"));for(const s of current.sources){let b=add(el("div","source"),el("strong",null,"["+s.id+"] "+s.label));if(s.excerpt)b.append(el("p",null,s.excerpt));d.append(b)}appEl.append(d)}
 appEl.append(el("footer",null,"Help Me Understand · Information rendered from caller-supplied data"));}
function setDesign(){appEl.dataset.theme="authored";delete appEl.dataset.style;for(const [k,v] of Object.entries(themeVariables(browserDesign("clean"))))appEl.style.setProperty(k,v);}
function renderComposition(){
 const d=composition;setDesign();const header=el("header","studio-header");const switcher=el("div","switcher");
 if(isDemo)switcher.append(modeNavigation());
 header.append(add(el("div","brand"),brandMark(),el("span",null,"HELP ME UNDERSTAND")),switcher);
 const hero=el("div","hero studio-hero");if(isDemo)hero.append(el("div","eyebrow","ILLUSTRATIVE DEMO"));hero.append(el("h1",null,d.title),el("p","summary",d.summary));if(isDemo)appEl.append(header,hero);
 if(presentation?.mode==="explorer"){renderExplorer(d,presentation.explorer); }else{
 if(presentation?.candidateSet){const nav=el("nav","candidate-choices");nav.setAttribute("aria-label","Creative alternatives");nav.append(el("p","muted","Compare real artworks · initial selection is structural, not an aesthetic verdict."));for(const c of presentation.candidateSet){const b=button(c.concept,()=>{const next=prepare("brief",{document:c.document});presentation.document=next.document;presentation.quality=next.quality;presentation.activeCandidate=c.id;presentation.portrait=c.portrait??undefined;composition=next.document;layoutReport=null;render();requestAnimationFrame(()=>document.querySelector('.candidate-choices [aria-pressed="true"]')?.focus());},c.id===presentation.activeCandidate?"selected":"quiet");b.setAttribute("aria-pressed",String(c.id===presentation.activeCandidate));nav.append(b)}appEl.append(nav);}
 const view=createCompositionView(d,{isDemo,bridge,mode:presentation?.mode??(d.steps.length?"story":"brief"),story:presentation?.story??null,portrait:presentation?.portrait??null,onChange:doc=>{composition=doc;if(presentation)presentation.document=doc}});appEl.append(view.element);activeView=view;playback.push(view.dispose);
 }
 if(!isDemo){hero.classList.add("sr-content");appEl.append(hero);}
 if(d.sources.length){const sources=el("details","sources");sources.append(el("summary",null,d.language==="zh"?"全部来源":"All sources ("+d.sources.length+")"));for(const s of d.sources){let e=add(el("div","source"),el("strong",null,"["+s.id+"] "+s.label));if(s.excerpt)e.append(el("p",null,s.excerpt));sources.append(e)}activeView.editorExtras.append(sources)}
 const renderGeneration=generation;const getBundle=()=>{
 const mode=presentation?.mode??(d.steps.length?"story":"brief"),layouts=activeView.getLayouts(),payload=activeView.getPayload();
 return validatePortableWork({format:"world2-work-1",mode,document:layouts.document,...(layouts.portrait?{portrait:layouts.portrait}:{}),...(mode==="story"?{story:presentation?.story??{voice:"silent"}}:{}),...(mode==="explorer"?{explorer:payload.explorer}:{})});
 };
 const portable=el("details","sources"),zh=d.language==="zh",statusEl=el("p","canvas-status");portable.append(el("summary",null,zh?"可编辑作品文件":"Editable work file"),el("p",null,zh?"导出的文件包含未加密作品内容，不含云端访问密钥。仅分享给你信任的人。":"This file contains unencrypted artwork, not cloud access keys. Share only with people you trust."));
 const save=button(zh?"导出可编辑作品":"Export editable work",()=>{try{const blob=new Blob([JSON.stringify(getBundle(),null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download="world2-work.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);statusEl.textContent=""}catch(e){statusEl.textContent=e.message}},"quiet");
 const open=el("input");open.type="file";open.accept=".json,application/json";open.setAttribute("aria-label",zh?"打开可编辑作品":"Open editable work");open.onchange=async()=>{try{const f=open.files?.[0];if(!f)return;if(f.size>400000)throw Error("File too large");const bundle=validatePortableWork(JSON.parse(await f.text()));if(renderGeneration!==generation)return;receive({structuredContent:{presentation:bundle}})}catch(e){statusEl.textContent=e.message}finally{open.value=""}};const openLabel=el("label",null,zh?"打开可编辑作品 ":"Open editable work ");openLabel.append(open);save.dataset.portableExport="true";activeView.editorExports.append(save);portable.append(openLabel,statusEl);activeView.editorExtras.append(portable);
 activeView.editorExtras.append(worksPanel({language:d.language,capability:isDemo?null:feedbackCapability,state:workState,isCurrent:()=>generation===renderGeneration,getBundle,onRestore:bundle=>{receive({structuredContent:{presentation:bundle}},true)}}));
 if(presentation?.directorReport){const report=presentation.directorReport,q=el("details","director-report");q.append(el("summary",null,"Creative director · "+(presentation.activeCandidate??report.selected)));for(const c of report.candidates)q.append(el("p",null,c.concept+" · structural score "+c.score+" (fit "+c.fit+", preference "+c.preference+", warnings "+c.warnings+")"));q.append(el("p",null,report.limits));if(diagnosticsEnabled())appEl.append(q)}
 if(!isDemo)activeView.editorExtras.append(researchPanel({doc:d,capability:feedbackCapability,report:layoutReport,getView:()=>activeView,bridge}));
 header.title="Help Me Understand · v0.30.7";
 }
 function renderExplorer(d,m){
 const controls=el("section","explorer-controls");const store=createScenarioStore(m),labels=new Map();let view=null,holder=el("div","explorer-view"),results=el("div","explorer-results"),frame=null;
 for(const v of m.variables){let label=el("label","explorer-input"),line=el("span","explorer-label"),value=el("strong",null,String(v.initial)),input=el("input");line.append(el("span",null,v.label),value);input.type="range";input.min=v.min;input.max=v.max;input.step=v.step;input.value=v.initial;input.setAttribute("aria-label",v.label);input.dataset.scenarioInputId=v.id;label.append(line,input);controls.append(label);labels.set(v.id,{value,input});input.oninput=()=>{store.set(v.id,Number(input.value))}}
 const reset=button(d.language==="zh"?"重置参数":"Reset inputs",()=>{store.reset()},"quiet");controls.append(reset);
 const unsubscribe=store.subscribe(event=>{for(const v of m.variables){const l=labels.get(v.id);l.input.value=event.values[v.id]??v.initial;l.value.textContent=(event.values[v.id]??"—")+(v.unit?" "+v.unit:"")}if(frame===null)frame=requestAnimationFrame(()=>{frame=null;refresh()})});
 function refresh(){const {values,revision}=store.snapshot(),p=project({...d,style:composition.style},m,values);results.replaceChildren();for(const f of m.formulas){const n=p.values[f.id];let r=el("div","explorer-result");r.append(el("span",null,f.label),el("strong",null,n===null?"—":Number(n.toFixed(f.decimals)).toLocaleString(d.language)+(f.unit?" "+f.unit:"")));results.append(r)}const portrait=presentation?.portrait?project({...presentation.portrait,style:composition.style},m,values).document:null;if(view?.updateScenario(p.document,portrait)){view.element.dataset.scenarioRevision=String(revision);return;}const oldExtras=view?.editorExtras,oldPortable=view?.editorExports?.querySelector("[data-portable-export]"),wasEditing=view?.editor?.open;if(view)view.dispose();view=createCompositionView(p.document,{isDemo,bridge,mode:"explorer",portrait:presentation?.portrait?project({...presentation.portrait,style:composition.style},m,values).document:null,onChange:()=>{},exportPayload:doc=>({document:doc,explorer:{...m,variables:m.variables.map(v=>({...v,initial:store.snapshot().values[v.id]}))}})});view.element.dataset.scenarioRevision=String(revision);if(oldExtras)view.editorExtras.append(...oldExtras.childNodes);if(oldPortable)view.editorExports.append(oldPortable);if(wasEditing)view.editor.open=true;holder.replaceChildren(view.element);activeView=view}
 appEl.append(controls,results,holder);if(m.assumptions.length){let assumptions=el("details","sources");assumptions.append(el("summary",null,d.language==="zh"?"假设与模型":"Assumptions & model"));m.assumptions.forEach(x=>assumptions.append(el("p",null,x)));appEl.append(assumptions)}refresh();playback.push(()=>{unsubscribe();if(frame!==null)cancelAnimationFrame(frame);view?.dispose()});
 }
 function receive(result,restore=false){try{if(!restore)workState={session:null};const data=result?.structuredContent??result;const p=data?.presentation;if(!p)return;presentation=prepare(p.mode,{document:p.document,story:p.story,explorer:p.explorer});if(["bounded-data-heuristic","agent-concept-heuristic","magnitude-atlas-routing","decision-orbit-routing"].includes(p.directorReport?.method)){presentation.directorReport=p.directorReport;const parsed=candidateSetSchema.safeParse(p.candidateSet);if(p.mode==="brief"&&parsed.success&&parsed.data.some(c=>c.id===p.directorReport.selected)){presentation.candidateSet=parsed.data.map(c=>({...c,document:prepare("brief",{document:c.document}).document,...(c.portrait?{portrait:prepare("brief",{document:c.portrait}).document}:{})}));presentation.activeCandidate=p.directorReport.selected;}}const selected=chooseLayout(presentation.document,p.layoutReview,appEl);composition=selected.document;presentation.document=composition;if(p.portrait){try{presentation.portrait=prepare(p.mode,{document:p.portrait,story:p.story,explorer:p.explorer}).document}catch{}}layoutReport=selected.report;const cap=result?._meta?.["world2/feedback"]?.capability;feedbackCapability=typeof cap==="string"&&/^[a-f0-9]{64}$/.test(cap)?cap:null;isDemo=false;render();if(!restore&&result?._meta?.["world2/reviewRequest"]==="host"){const view=activeView;requestAnimationFrame(()=>{if(view===activeView)view?.requestHostReview(true)})}}catch(e){appEl.replaceChildren(el("p","error","Invalid visual document: "+e.message));}}
if(window.parent!==window){appEl.replaceChildren(el("p","loading","Preparing your visual explanation…"));bridge=new App({name:"Help Me Understand",version:"0.30.7"});bridge.ontoolresult=receive;bridge.connect().catch(()=>{if(isDemo)appEl.replaceChildren(el("p","error","Unable to connect to the MCP App host."));});}else render();
if(window.openai?.toolOutput)receive(window.openai.toolOutput);
window.addEventListener("openai:set_globals",e=>{if(e.detail?.globals?.toolOutput)receive(e.detail.globals.toolOutput)});

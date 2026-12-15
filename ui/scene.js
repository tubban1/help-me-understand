import {serviceOrigin} from "./service-origin.js";
import {statisticalSeries} from "../lib/statistics.mjs";
import rough from "roughjs";
import {forceSimulation,forceLink,forceManyBody,forceCenter,forceCollide,randomLcg} from "d3";
import {gsap} from "gsap";
export const ns="http://www.w3.org/2000/svg";
export const colors={neutral:"#71849a",positive:"#31816c",warning:"#ba7b28",negative:"#ba535c"};
export const make=(tag,attrs={},text)=>{let e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(text!==undefined)e.textContent=text;return e};
export const html=(tag,cls,text)=>{let e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
export function btn(label,fn){let b=html("button","quiet",label);b.type="button";b.addEventListener("click",fn);return b}
export function layout(b,w=720,h=330){
 let nodes=b.nodes.map(n=>({...n})),edges=b.edges.map(e=>({source:e.from,target:e.to}));
 if(b.layout==="free"||b.type==="space")nodes.forEach(n=>{n.x=92+n.x/100*(w-184);n.y=58+n.y/100*(h-116)});
 else{
 let sim=forceSimulation(nodes).randomSource(randomLcg(.31)).force("link",forceLink(edges).id(n=>n.id).distance(170).strength(.65)).force("charge",forceManyBody().strength(-480)).force("center",forceCenter(w/2,h/2)).force("collide",forceCollide(76)).stop();sim.tick(240);
 let xs=nodes.map(n=>n.x),ys=nodes.map(n=>n.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 nodes.forEach(n=>{n.x=90+(maxX===minX?.5:(n.x-minX)/(maxX-minX))*(w-180);n.y=58+(maxY===minY?.5:(n.y-minY)/(maxY-minY))*(h-116)});
 }
 return nodes;
}
function lineBreak(text,max=15){let a=Array.from(text),lines=[];while(a.length){let cut=Math.min(max,a.length);if(cut<a.length){let i=a.slice(0,cut).lastIndexOf(" ");if(i>6)cut=i}lines.push(a.splice(0,cut).join("").trim());while(a[0]===" ")a.shift()}return lines.slice(0,3)}
export function accessibleGraph(b){
 let d=html("details","scene-details");d.append(html("summary",null,"Nodes, relationships & evidence"));let ul=html("ul","scene-data");
 for(const n of b.nodes){let li=html("li",null,n.label+(n.detail?" — "+n.detail:"")+(n.refs?.length?" ["+n.refs.join(", ")+"]":""));ul.append(li)}
 for(const e of b.edges)ul.append(html("li",null,(b.nodes.find(n=>n.id===e.from)?.label??e.from)+" → "+(b.nodes.find(n=>n.id===e.to)?.label??e.to)+(e.label?" · "+e.label:"")+(e.refs?.length?" ["+e.refs.join(", ")+"]":"")));
 d.append(ul);return d;
}
export function diagram(b,style,cleanup,opts={}){
 let h=Math.max(320,Math.min(650,220+b.nodes.length*23)),w=720,nodes=layout(b,w,h),by=new Map(nodes.map(n=>[n.id,n]));
 let root=html("div","visual-diagram"),svg=make("svg",{viewBox:"0 0 "+w+" "+h,role:"group","aria-label":b.title}),rc=rough.svg(svg),groups=[];
 const stroke=(tone)=>colors[tone]??colors.neutral;
 function pathLine(x1,y1,x2,y2,i){let g=style==="sketch"?rc.line(x1,y1,x2,y2,{seed:100+i,stroke:"#82958e",strokeWidth:1.6,roughness:1.05,bowing:.5}):make("line",{x1,y1,x2,y2,stroke:"#82958e","stroke-width":1.6});return g}
 b.edges.forEach((e,i)=>{let a=by.get(e.from),c=by.get(e.to),dx=c.x-a.x,dy=c.y-a.y,L=Math.max(1,Math.hypot(dx,dy)),ux=dx/L,uy=dy/L;const rad=n=>n.shape==="circle"?47:Math.min(62/Math.max(.001,Math.abs(ux)),34/Math.max(.001,Math.abs(uy)));let f=Math.min(rad(a),L*.32),t=Math.min(rad(c),L*.32),x1=a.x+ux*f,y1=a.y+uy*f,x2=c.x-ux*t,y2=c.y-uy*t;let g=make("g",{"data-target":e.to,class:"scene-edge"});g.append(pathLine(x1,y1,x2,y2,i));g.append(make("path",{d:"M "+(x2-ux*10-uy*5)+" "+(y2-uy*10+ux*5)+" L "+x2+" "+y2+" L "+(x2-ux*10+uy*5)+" "+(y2-uy*10-ux*5),fill:"none",stroke:"#82958e","stroke-width":1.8,"stroke-linecap":"round"}));if(e.label)g.append(make("text",{x:(x1+x2)/2+uy*12,y:(y1+y2)/2-ux*12-3,"text-anchor":"middle",class:"edge-label"},e.label));svg.append(g)});
 const detail=html("div","scene-focus","Select a node to inspect its meaning and evidence.");
 nodes.forEach((n,i)=>{let g=make("g",{transform:"translate("+n.x+" "+n.y+")",tabindex:0,role:"button","aria-label":n.label,"data-node":n.id,class:"scene-node"});let fill=stroke(n.tone),o={seed:i+7,stroke:fill,strokeWidth:2.1,fill,fillStyle:"hachure",fillWeight:.55,hachureGap:8,roughness:1.15};let shape;
 if(style==="sketch")shape=n.shape==="circle"?rc.circle(0,0,94,o):n.shape==="diamond"?rc.polygon([[0,-39],[64,0],[0,39],[-64,0]],o):rc.rectangle(-64,-34,128,68,o);
 else shape=n.shape==="circle"?make("circle",{cx:0,cy:0,r:47,fill,opacity:.19,stroke:fill,"stroke-width":2}):n.shape==="diamond"?make("polygon",{points:"0,-39 64,0 0,39 -64,0",fill,opacity:.24,stroke:fill}):make("rect",{x:-64,y:-34,width:128,height:68,rx:10,fill,"fill-opacity":.14,stroke:fill,"stroke-width":2});
 g.append(make("rect",{x:-66,y:-48,width:132,height:96,fill:"transparent","pointer-events":"all"}),shape);let lines=lineBreak(n.label,n.shape==="circle"?11:15);lines.forEach((l,j)=>g.append(make("text",{x:0,y:(j-(lines.length-1)/2)*14+4,"text-anchor":"middle",class:"node-label"},l)));
 g.append(make("title",{},n.label+(n.detail?" — "+n.detail:"")));const select=()=>{detail.replaceChildren(html("strong",null,n.label),html("span",null,n.detail??""),html("span","refs",n.refs?.length?"["+n.refs.join("] [")+"]":""));svg.querySelectorAll(".scene-node").forEach(g=>g.classList.toggle("chosen",g===g2));};const g2=g;g.addEventListener("click",select);g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select()}});svg.append(g);groups.push(g)});
 root.append(svg,detail,accessibleGraph(b));if(opts.animate!==false&&!matchMedia("(prefers-reduced-motion: reduce)").matches){let tl=gsap.timeline();const paths=[...svg.querySelectorAll("path")].filter(p=>typeof p.getTotalLength==="function");for(const p of paths){let length=p.getTotalLength();if(length>0){p.style.strokeDasharray=String(length);p.style.strokeDashoffset=String(length);tl.to(p,{strokeDashoffset:0,duration:.42,ease:"power1.out"},Math.min(.9,tl.duration()))}}tl.fromTo(groups,{opacity:.1},{opacity:1,duration:.35,stagger:.07},0);cleanup.push(()=>tl.kill())}
 return root;
}
export function sketchStory(b,style,cleanup){
 let root=html("div","visual-story"),controls=html("div","controls"),view=html("div","story-view"),note=html("div","story-note"),status=html("span","counter"),step=0,play=null,drawClean=[];
 const back=btn("← Back",()=>show(step-1)),next=btn("Next →",()=>show(step+1)),playBtn=btn("Play",()=>{if(play){stop();return}if(step===b.items.length-1)show(0);playBtn.textContent="Pause";play=setInterval(()=>{if(step===b.items.length-1)stop();else show(step+1)},1800)}),all=btn("Show all",()=>{stop();show(b.items.length-1)});
 function stop(){if(play)clearInterval(play);play=null;playBtn.textContent="Play"}
 function show(n){drawClean.forEach(f=>f());drawClean=[];step=Math.min(b.items.length-1,Math.max(0,n));view.replaceChildren();let slice=b.items.slice(0,step+1);let graph={title:b.title,type:"diagram",layout:"free",nodes:slice.map((i,j)=>({id:String(j),label:i.label,detail:i.detail,tone:i.tone,refs:i.refs,shape:j===step?"circle":"box",x:slice.length===1?50:10+80*(j%3)/Math.min(2,slice.length-1),y:slice.length<=3?50:14+72*Math.floor(j/3)/Math.ceil(slice.length/3-1)})),edges:slice.slice(1).map((_,j)=>({from:String(j),to:String(j+1),refs:[]}))};view.append(diagram(graph,style,drawClean));note.replaceChildren(html("strong",null,slice[step].label),html("p",null,slice[step].detail??""),html("span","refs",slice[step].refs?.length?"["+slice[step].refs.join("] [")+"]":""));status.textContent=(step+1)+" / "+b.items.length;back.disabled=step===0;next.disabled=step===b.items.length-1}
 controls.append(back,next,playBtn,all,status);root.append(view,note,controls);show(0);cleanup.push(()=>{stop();drawClean.forEach(f=>f())});return root;
}
const engines=new Map();
export function lazyEngine(name,block,cleanup,theme="sketch"){
 let box=html("div","engine-shell"),mount=html("div","engine-mount");let msg=html("div","engine-status","Loading "+name+"…");box.append(mount,msg);box.dataset.engine=name;box.dataset.renderState="loading";
 let active=true,dispose=null,current=block;box.__updateScene=next=>{current=next;mount.__updateScene?.(next)};
 const load=()=>{
 if(window.World2VisualEngines?.[name])return Promise.resolve(window.World2VisualEngines[name]);
 if(!engines.has(name))engines.set(name,new Promise((resolve,reject)=>{let s=document.createElement("script");s.src=serviceOrigin()+"/assets/v0328/"+name+".js";s.onload=()=>window.World2VisualEngines?.[name]?resolve(window.World2VisualEngines[name]):reject(Error("Engine registration missing"));s.onerror=()=>reject(Error("Engine could not load"));document.head.append(s)}).catch(e=>{engines.delete(name);throw e}));
 return engines.get(name)};
 // Let the host commit the DOM before canvas/WebGL measurements.
 requestAnimationFrame(()=>load().then(fn=>{if(!active)return;mount.dataset.theme=typeof theme==="object"?"authored":theme;dispose=fn(mount,current,theme);box.dataset.renderState="ready";msg.remove();box.dispatchEvent(new Event("visual-engine-ready",{bubbles:true}))}).catch(err=>{if(!active)return;box.dataset.renderState="error";box.dataset.renderError=String(err?.message??err).slice(0,180);msg.textContent="Interactive renderer unavailable in this host. The source data below is still readable.";mount.remove()}));
 cleanup.push(()=>{active=false;if(typeof dispose==="function")dispose()});return box;
}
export function exactData(b){let d=html("details","scene-details");d.append(html("summary",null,"Exact data & evidence"));let table=html("table","scene-data");let rows=b.type==="series"?b.categories.map((c,i)=>[c+(b.chart==="scatter"?" · x="+(b.xValues[i]??"missing")+(b.xUnit?" "+b.xUnit:""):""),...statisticalSeries(b).map(s=>s.label+": "+(s.values[i]??"missing")+(s.transform&&s.transform.op!=="none"?" → "+(s.displayValues[i]??"missing")+" ("+s.transform.op+")":"")+(s.intervals?.[i]?" ["+s.intervals[i].low+", "+s.intervals[i].high+"]":"")+(b.unit?" "+b.unit:"")+(s.refs?.length?" ["+s.refs.join(", ")+"]":""))]):b.items.map(i=>[i.label,(i.count===null?"missing":String(i.count))+" "+b.unit+(i.refs?.length?" ["+i.refs.join(", ")+"]":"")]);for(const row of rows){let tr=html("tr");row.forEach((v,i)=>tr.append(html(i===0?"th":"td",null,v)));table.append(tr)}d.append(table);return d;}

import {inspectMotionLinks} from "./scene-links.mjs";
import {arrivalOverlap,arrivalCount} from "./beat-travel.mjs";
import {scenarioBounds} from "./scenario-bounds.mjs";
// Counterfactuals describe the supplied model only, never an observed causal effect.
export function inspectExplanation(p,evaluate){
 const findings=[];
 let arrival;
 const add=(code,detail)=>findings.push({code,detail});
 const m=p.document.explanation;
 if(!m)return {findings};
 const scenes=m.illustrations;
 const headline=m.facts.find(f=>f.id===m.takeaway);
 if((headline?.quote??m.sources.find(s=>s.id===headline?.source)?.excerpt??"").length>110)
  add("dense-headline","Choose a concise verbatim lead fact; retain caveats separately.");
 if(p.mode==="story"&&m.beats){
  if(!scenes.length)add("text-only","For a mechanism, show the changing objects in successive beats. Text progression alone is not motion.");
  const shown=p.document.steps.map(s=>p.document.elements.find(e=>e.kind==="sceneGroup"&&s.show.includes(e.id)));
  if(m.travel&&shown[0]?.parts.every(p=>p.kind==="rect"||p.kind==="vector")&&shown[0].parts.length<=5&&!scenes[0]?.callouts.length)
   add("object-recognition","Check returned frames without reading captions. Can you distinguish the moving object and its destination? If ambiguous, revise silhouettes, contact surfaces and identifying details using follow, then render again.");
  inspectMotionLinks(shown[0],m.travel,add);
  if(m.countArrivals&&shown[0]){
   const part=shown[0].parts.find(v=>v.id===m.countArrivals);
   const route=m.travel[m.countArrivals];
   if(part){
    const counts=shown.map((_,i)=>arrivalCount(part,route,i,Infinity));
    p.document.steps.forEach(({note},i)=>{
     // Explicit transitions can also refer to another quantity. Ask for
     // review; never infer new timings or silently move a fact.
     const match=/(?:^|[^0-9.])(\d+)\s*(?:→|->|变成|变为|to)\s*(\d+)(?![0-9.])/i.exec(note);
     if(match&&Number(match[1])===counts[i]&&Number(match[2])>counts[i]&&counts.slice(i+1).includes(Number(match[2])))
      findings.push({code:"transition-timing",stepIndex:i,detail:"Step "+(i+1)+" mentions "+match[1]+" → "+match[2]+" but finishes at "+counts[i]+". The count reaches "+match[2]+" at step "+(counts.indexOf(Number(match[2]))+1)+". Verify the trigger against the source."});
    });
    arrival={part:part.id,expectedEndOfStep:counts,scope:"Model only. Compare against visible numerals in each sampled frame before describing the result."};
   }
  }
  const hit=arrivalOverlap(shown.at(-1),m);
  if(hit)add("arrival-overlap",hit.cover+" overlaps "+hit.percent+"% of "+hit.object+"'s final box in front. Inspect the last frame. If unintended, adjust layer order or endpoint and render again.");
  for(let i=1;i<shown.length;i++){
   const a=shown[i-1],b=shown[i];
   if(!a||!b||m.travel)continue;
   const shared=a.parts.filter(x=>b.parts.some(y=>y.id===x.id));
   if(!shared.length)add("identity",`Steps ${i}–${i+1} share no part IDs. Check continuity or make a deliberate cut.`);
   else if(JSON.stringify(a.parts)===JSON.stringify(b.parts))add("unchanged",`Steps ${i}–${i+1} have identical geometry and styling. Check the intended change.`);
  }
 }
 if(p.mode==="brief"&&p.document.elements.every(e=>e.kind==="text")){
  const numeric=m.facts.filter(f=>/\d/.test(f.quote??m.sources.find(s=>s.id===f.source)?.excerpt??""));
  add("text-only",numeric.length>=2?
   "Only text is visible. For comparable figures retry with metrics grouped by identical unit. Use each exact quote starting at its first relevant number or label. Check attribution and caveats. Never add derived values as source metrics.":
   "Only text is visible. If structure matters, express an evidenced relationship or illustrate the subject. Do not invent links or add decorative marks.");
 }
 if(p.mode==="brief"&&scenes.some(a=>a.parts.length>=6&&!a.callouts.length))
  add("mapping","Check whether readers can identify each relevant object without guessing color meanings.");
 if(p.mode!=="explorer")return {findings,...(arrival?{arrival}:{})};
 const model=p.explorer,initial=evaluate(model),results=m.scenario.results;
 const read=values=>Object.fromEntries(results.map(id=>[id,values[id]]));
 const changes=model.variables.map(v=>{
  const at=value=>read(evaluate(model,{[v.id]:value}));
  return {input:v.id,unit:v.unit,initial:v.initial,min:v.min,atMin:at(v.min),max:v.max,atMax:at(v.max)};
 });
 if(scenes.length)add("static-art","The conceptual illustration is static. Do not describe it as showing live quantities.");
 if(!p.document.elements.some(e=>e.kind==="chart"))add("numeric-only","No live chart. Check equation names against exact source terms; avoid implying a visual simulation.");
 const bounds=scenarioBounds(model,results,evaluate);
 if(bounds.complete&&Object.values(bounds.results).some(row=>row.undefined))
  add("undefined-output","Some declared settings have no finite result. Explain this boundary; do not substitute zero.");
 return {findings,experiment:{bounds,scope:"One input at a time; all others at initial. Model outputs only. Null means undefined.",initial:read(initial),
  units:Object.fromEntries(results.map(id=>[id,model.formulas.find(f=>f.id===id).unit])),changes}};
}

// Only expose a complete small finite grid. Fall back to the original slice for
// sparse, undefined, overly precise or unsupported cases. Never interpolate.
export function outcomeGrid(model,values,e,evaluate){
 if(!model||model.variables.length!==2||e.w<600||e.h<300)return;
 const x=model.variables.find(v=>v.id===e.response.input),y=model.variables.find(v=>v!==x);
 if(!x||!y||x.label.length+(x.unit??"").length>29||y.label.length+(y.unit??"").length>24)return;
 const formula=model.formulas.find(f=>f.id===e.response.result);
 if(!formula||![formula.a.id,formula.b.id].includes(y.id)||![formula.a.id,formula.b.id].includes(x.id))return;
 const grid=(v,max)=>{
  const last=Math.round((v.max-v.min)/v.step);
  if(last<1||last>=max||Math.abs(last*v.step+v.min-v.max)>1e-8)return;
  const ticks=Array.from({length:last+1},(_,i)=>i===last?v.max:v.min+i*v.step);
  return ticks.every(n=>String(n).length<=6)?ticks:undefined;
 };
 const xs=grid(x,7),ys=grid(y,6)?.reverse();
 if(!xs||!ys||!xs.includes(values[x.id])||!ys.includes(values[y.id]))return;
 const rows=ys.map(b=>xs.map(a=>evaluate(model,{[x.id]:a,[y.id]:b})[formula.id]));
 const all=rows.flat();
 if(!all.every(n=>Number.isFinite(n)&&String(n).length<=5&&n>=0))return;
 const min=Math.min(...all),max=Math.max(...all);
 if(min===max)return;
 return {xs,ys,rows,x,y,min,max,selectedX:values[x.id],selectedY:values[y.id]};
}

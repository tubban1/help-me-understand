// One evaluator, sampled on the actual valid input grid. No interpolated or
// authored output numbers. Current marker is always one of the sampled states.
export function responseSamples(model,selection,values,evaluate){
 const v=model.variables.find(x=>x.id===selection.input),f=model.formulas.find(x=>x.id===selection.result);
 if(!v||!f)throw Error("Response curve requires a real input and result");
 const current=Object.hasOwn(values??{},v.id)?values[v.id]:v.initial;
 const last=Math.round((v.max-v.min)/v.step);
 if(!Number.isSafeInteger(last)||last<1||Math.abs(last*v.step-(v.max-v.min))>1e-7*Math.max(1,Math.abs(v.max-v.min)))throw Error("Response curve requires a finite on-grid range");
 if(!Number.isFinite(current)||current<v.min-1e-8||current>v.max+1e-8||Math.abs((current-v.min)/v.step-Math.round((current-v.min)/v.step))>1e-6)throw Error("Response chart current input must be on its declared grid");
 const index=Math.round((current-v.min)/v.step),count=Math.min(10,last+1);
 const indices=[...new Set([...Array.from({length:count},(_,i)=>Math.round(i*last/(count-1))),index])].sort((a,b)=>a-b);
 const data=indices.map(i=>{const x=i===index?current:i===0?v.min:i===last?v.max:v.min+i*v.step;
  const value=evaluate(model,{...values,[v.id]:x})[f.id];
  return {label:String(x),xValue:x,value,tone:i===index?"green":"blue"};
 });
 return {data,response:{input:v.id,result:f.id,inputLabel:v.label,resultLabel:f.label,inputUnit:v.unit??"",selected:current}};
}

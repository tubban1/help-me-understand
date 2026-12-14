// Only use an explicit complementary quantity. An arbitrary difference is
// insufficient evidence that two values partition a meaningful whole.
export function quantityBalance(m){
 for(const rest of m.formulas){
  if(rest.op!=="subtract"||rest.a.kind!=="value"||rest.b.kind!=="variable"||!(rest.a.value>0))continue;
  if(!/剩余|剩下|余量|空余|可用容量|余容|remaining|unused|unfilled|leftover|restant|verbleibend|übrig/iu.test(rest.label))continue;
  const part=[...m.variables,...m.formulas].find(v=>v.id===rest.b.id);
  if(!part?.unit||part.unit!==rest.unit||part.unit==="%"||part.unit.includes("/")||part.label===rest.label)continue;
  if(![part,rest].every(v=>m.bindings.some(b=>b.value===v.id)||m.variables.includes(v)))continue;
  return {part,rest,total:rest.a.value,unit:part.unit};
 }
}
export function balanceState(plan,values){
 const x=values[plan.part.id],r=values[plan.rest.id],t=plan.total;
 if(!Number.isFinite(x)||!Number.isFinite(r)||x<0||x>t||r<0||r>t||Math.abs(x+r-t)>1e-10*t)return;
 return {x,r,t,fraction:x/t};
}

// The division must be lossless over the entire input grid. Derived quantities
// can be fractional even when the source sliders have integer steps.
export function balanceForm({part,total,unit}){
 if(part.min!==0||part.max!==total||!(part.step>0))return "section";
 const n=total/part.step;
 if(!Number.isSafeInteger(n)||n<2||n>192||!Number.isInteger(part.initial/part.step))return "section";
 if(part.step===1&&n<=72&&/^(张|枚|件|页|格|本|席|颗|粒|朵|个|次|只|幅|帧|shots?|frames?|pages?|seats?|pieces?|items?|Stück|Plätze|places?|photos?)$/iu.test(unit))return "matrix";
 if(n>=12&&/^(?:[kmgtep]i?b|bytes?|字节|积分|points?|credits?|tokens?|学分|名额|slots?)$/iu.test(unit))return "segments";
 return "section";
}

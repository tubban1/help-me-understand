// View coordinates are untrusted. Never override the model or its reset point.
export function readView(s,vars){
 if(!s||s.length>400)return;
 const fields=s.split(",");
 if(fields.length!==vars.length)return;
 const values=fields.map(Number);
 if(vars.every(({min,max,step},i)=>{
  const x=values[i],k=(x-min)/step;
  return String(x)===fields[i]&&Number.isFinite(x)&&x>=min&&x<=max&&Math.abs(k-Math.round(k))<1e-7;
 }))return values;
}

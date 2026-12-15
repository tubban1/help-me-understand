// Exhaustive only on small declared discrete grids. Endpoints alone do not
// capture interior maxima or singularities. Never extrapolate to real data.
export function scenarioBounds(model,results,evaluate){
 const axes=[];
 let states=1;
 for(const v of model.variables){
  const n=Math.round((v.max-v.min)/v.step);
  const start=Math.round((v.initial-v.min)/v.step);
  if(!Number.isSafeInteger(n)||n<1||states*(n+1)>256||
   Math.abs((v.max-v.min)/v.step-n)>1e-7||Math.abs((v.initial-v.min)/v.step-start)>1e-7)
   return {complete:false,reason:"Grid too large or not discrete. Endpoint probes are not bounds."};
  const ticks=Array.from({length:n+1},(_,i)=>i===start?v.initial:i===n?v.max:v.min+i*v.step);
  if(ticks.some((x,i)=>!Number.isFinite(x)||x<v.min||x>v.max||(i&&x<=ticks[i-1])))
   return {complete:false,reason:"Grid precision insufficient."};
  axes.push({id:v.id,ticks,start});states*=ticks.length;
 }
 const stats=Object.fromEntries(results.map(id=>[id,{min:null,max:null,undefined:0,oneInputMin:null,oneInputMax:null}]));
 const values=Object.create(null);
 let oneInputStates=0;
 function visit(index,changed){
  if(index<axes.length){
   const {id,ticks,start}=axes[index];
   ticks.forEach((v,i)=>{values[id]=v;visit(index+1,changed+Number(i!==start))});
   return;
  }
  if(changed<=1)oneInputStates++;
  const out=evaluate(model,values);
  for(const id of results){
   const item=stats[id],v=out[id];
   if(!Number.isFinite(v)){item.undefined++;continue}
   if(item.min===null||v<item.min){item.min=v;item.atMin={...values}}
   if(item.max===null||v>item.max){item.max=v;item.atMax={...values}}
   if(changed<=1){
    if(item.oneInputMin===null||v<item.oneInputMin)item.oneInputMin=v;
    if(item.oneInputMax===null||v>item.oneInputMax)item.oneInputMax=v;
   }
  }
 }
 visit(0,0);
 return {complete:true,states,oneInputStates,results:stats,scope:"Finite outputs on the declared grid only. oneInput includes baseline. Interior values need not all be attainable."};
}

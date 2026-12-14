import {markStage} from "./mark-stage.js";
import {silhouette} from "../lib/unit-silhouette.mjs";
// Every visible cell is exactly one step, with a stable ordering and origin.
export function quantityMarks(add,svg,plan,form,id,doc){
 const points=silhouette(doc.art?.unitMark);
 const count=plan.total/plan.part.step;
 const radial=form==="segments";
 const {marks,paint,space,ink,accent}=radial?{marks:[],paint:"#a3f9c9",space:"#344753",ink:"#a3f9c9",accent:"#e9ffe8"}:markStage(add,svg,id,points,doc,count);
 const percentage=add(svg,"text",{x:180,y:radial?182:345,"font-family":"Georgia,serif","font-weight":500,"font-size":radial?37:22,"text-anchor":"middle",fill:ink});
 const legend=add(svg,"text",{x:180,y:radial?211:26,"text-anchor":"middle","font-size":15,fill:accent});
 legend.textContent=(plan.part.step===1?count:count+" × "+plan.part.step)+" "+plan.unit;
 if(radial){
  const ring=add(svg,"g",{fill:"none",stroke:"#a7d9cc"});
  for(const radius of [92,97,149])add(ring,"circle",{cx:180,cy:175,r:radius,opacity:.28,"stroke-width":.75});
  for(let i=0;i<12;i++)add(ring,"path",{d:"M180 16v6",transform:"rotate("+i*30+" 180 175)"});
 }
 for(let i=0;radial&&i<count;i++){
  const mark=add(svg,"g",{"data-quantum":i,fill:space});
  if(radial){
   const a=360/count;
   const point=(r,t)=>[180+r*Math.sin(t*Math.PI/180),175-r*Math.cos(t*Math.PI/180)].join(" ");
   const left=i*a+a*.09,right=(i+1)*a-a*.09;
   const arc=(r,s)=>"M"+point(r,left)+"A"+r+","+r+" 0 0 1 "+point(r,right)+"L"+point(s,right)+"A"+s+","+s+" 0 0 0 "+point(s,left)+"Z";
   add(mark,"path",{d:arc(144,102)});
   add(mark,"path",{d:arc(141,118),fill:"#091514",opacity:.19});
  }
  marks.push(mark);
 }
 return (state,formatted)=>{
  const active=Math.round(state.x/plan.part.step);
  if(Math.abs(active*plan.part.step-state.x)>1e-9*Math.max(1,state.x))return false;
  marks.forEach((g,i)=>{
   g.setAttribute("fill",i>=active?space:radial&&i===active-1?accent:paint);
   g.setAttribute("data-filled",String(i<active));
  });
  percentage.textContent=formatted;return true;
 };
}

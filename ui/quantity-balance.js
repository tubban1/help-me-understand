import {quantityMarks} from "./quantity-marks.js";
import {balanceState,balanceForm} from "../lib/quantity-balance.mjs";
let sequence=0;
// Constant-width section. The horizontal cut encodes quantity, never vessel depth.
export function balanceView(plan,doc){
 const section=document.createElement("section"),id="capacity-"+(++sequence);
 section.className="quantity-balance";
 const add=(parent,tag,attrs={})=>{
  const n=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  parent.append(n);return n;
 };
 const label=(text,cls)=>{const el=document.createElement("div");el.className=cls;el.textContent=text;return el};
 const block=label("","balance-copy");
 const title=label(doc.title,"balance-title");section.append(title);
 const split=doc.title.match(/^(.{4,60}?[？?])\s*(.{5,})$/u);
 if(split){title.textContent=split[1];title.append(label(split[2],"balance-subtitle"));}
 const svg=add(section,"svg",{viewBox:"0 0 360 350","aria-hidden":"true"}),defs=add(svg,"defs");
 const form=balanceForm(plan);
 section.dataset.form=form;
 const marks=form!=="section"&&quantityMarks(add,svg,plan,form,id,doc);
 let move;
 if(!marks){
 const grad=(key,cols,x2,y2)=>{
  const g=add(defs,"linearGradient",{id:id+key,x2,y2});
  cols.forEach(([offset,color])=>add(g,"stop",{offset,"stop-color":color}));
  return "url(#"+id+key+")";
 };
 const ink=grad("ink",[[0,"#98f2d9"],[.36,"#329cba"],[.8,"#18559a"],[1,"#183259"]],".23",1);
 const glaze=grad("glass",[[0,"#ffffff"],[.07,"#14516d"],[.17,"#ffffff"],[.31,"#8dfff1"],[.58,"#004165"],[.91,"#142538"],[1,"#ffffff"]],1,0);
 const x=68,y=34,w=209,h=280;
 const vessel={x,y,width:w,height:h};
 add(svg,"rect",{...vessel,fill:"#173342",stroke:"#aac8c5","stroke-width":1.2});
 const clip=add(defs,"clipPath",{id:id+"cut"}),level=add(clip,"rect",vessel);
 const fluid=add(svg,"g",{"clip-path":"url(#"+id+"cut)"});
 const wash=add(fluid,"rect",{...vessel,fill:ink});
 for(let j=0;j<122;j++){
  const v=34+2.55*j,a=22*Math.sin(j*.071),b=18*Math.cos(j*.094);
  add(fluid,"path",{d:"M68 "+v+" C130 "+(v+a)+" 199 "+(v+b)+" 277 "+v,stroke:"#edffff","stroke-width":.8,opacity:.24,fill:"none"});
 }
 add(svg,"rect",{...vessel,fill:glaze,opacity:.13});
 for(let j=0;j<=20;j++){
  const Y=y+j*h/20;
  add(svg,"path",{d:"M"+(j%5?57:45)+" "+Y+"H62",stroke:"#a9c7d2",opacity:j%5?.55:1});
  if(j%5===0)add(svg,"text",{x:38,y:Y+5,"text-anchor":"end","font-size":14,fill:"#d9ede9"}).textContent=100-j*5+"%";
 }
 const cut=add(svg,"g");
 add(cut,"path",{d:"M68 0H292",stroke:"#f6df9e","stroke-width":2});
 add(cut,"circle",{cx:292,cy:0,r:4,fill:"#f6df9e"});
 const pct=add(cut,"text",{x:299,y:5,fill:"#f6df9e","font-size":15,"font-weight":650});
 move=(state,formatted)=>{
  const top=y+(1-state.fraction)*h;
  level.setAttribute("y",top);level.setAttribute("height",state.fraction*h);
  wash.setAttribute("y",top);wash.setAttribute("height",state.fraction*h);
  cut.setAttribute("transform","translate(0 "+top+")");
  pct.textContent=formatted;return true;
 };
 }
 const val=label("","balance-value"),left=label("","balance-left");
 block.append(label(plan.part.label,"balance-label"),val,label(plan.rest.label,"balance-label"),left);
 const total=label("","balance-total");block.append(total);section.append(block);
 const fmt=n=>n.toLocaleString(doc.language,{maximumFractionDigits:6});
 function update(values){
  const state=balanceState(plan,values);
  section.hidden=!state;
  if(!state)return;
  const {x:amount,r,t,fraction}=state;
  const percent=(fraction*100).toLocaleString(doc.language,{maximumFractionDigits:1})+"%";
  section.hidden=!(marks||move)(state,percent);
  val.textContent=fmt(amount)+" "+plan.unit;left.textContent=fmt(r)+" "+plan.unit;
  total.textContent=fmt(amount)+" + "+fmt(r)+" = "+fmt(t)+" "+plan.unit;
 }
 return {section,update};
}

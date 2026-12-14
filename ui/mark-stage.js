import {markField} from "../lib/mark-field.mjs";
import {mixColor,contrast} from "../lib/creative.mjs";
import {uiText} from "../lib/locale.mjs";
export function markStage(add,svg,id,points,doc,n){
 const art=doc.art??{},arc=art.arrangement==="arc",spiral=art.arrangement==="spiral";
 const paper=art.paper??"#f6f2e9",ink=art.ink??"#152e37";
 const dark=contrast(paper,"#fff")>contrast(paper,"#000");
 const accent=art.palette?.amber??(dark?"#ffcd82":"#9b441b");
 const on=art.palette?.green??ink,off=mixColor(paper,ink,.34);
 const panel=svg.parentNode;
 panel.dataset.field=arc?"arc":spiral?"spiral":"grid";
 for(const [k,v] of Object.entries({paper,ink,on,accent,glow:mixColor(paper,accent,.13)}))panel.style.setProperty("--field-"+k,v);
 const defs=svg.querySelector("defs");
 const gradient=(name,a,b)=>{
  const g=add(defs,"linearGradient",{id:id+name,x1:"0%",y1:"0%",x2:"15%",y2:"100%"});
  add(g,"stop",{offset:0,"stop-color":a});add(g,"stop",{offset:1,"stop-color":b});
  return "url(#"+id+name+")";
 };
 const paint=gradient("filled",mixColor(on,accent,.24),on);
 const space=gradient("empty",mixColor(paper,ink,.19),off);
 if(arc){
  const light=gradient("light",mixColor(paper,accent,.26),paper);
  add(svg,"path",{d:"M44 42 Q180 94 316 42 L354 217 Q180 268 6 217Z",fill:light,opacity:.72});
  for(const [t,w,o] of [[0,4,1],[9,1,.44],[15,.6,.28]])add(svg,"path",{d:"M44 42 Q180 94 316 42",transform:"translate(0 "+t+")",stroke:accent,"stroke-width":w,opacity:o,fill:"none"});
 }else if(spiral){
  for(const r of [124,129])add(svg,"circle",{cx:180,cy:176,r,fill:"none",stroke:accent,opacity:.4,"stroke-dasharray":r===131?"1 5":"none"});
 }
 const layout=markField(n,art.arrangement);
 const shape=points?["polygon",{points}]:spiral?["ellipse",{cx:20,cy:20,rx:13,ry:18}]:["rect",{x:2,y:2,width:36,height:36,rx:3}];
 const marks=layout.map(({x,y,angle,size},i)=>{
  const cell=add(svg,"g",{transform:"translate("+x+" "+y+") rotate("+angle+") scale("+size/40+") translate(-20 -20)","data-quantum":i,"data-unit-art":shape[0]});
  const draw=attrs=>add(cell,shape[0],{...shape[1],...attrs});
  draw({transform:"translate(0 2)",fill:ink,opacity:.12});
  draw({stroke:ink,"stroke-width":.6,"stroke-opacity":.46});
  if(!points&&!spiral)add(cell,"circle",{cx:20,cy:20,r:5,fill:paper});
  return cell;
 });
 const note=add(svg,"text",{x:180,y:321,"text-anchor":"middle","font-size":12,fill:ink,opacity:.85});
 note.textContent=uiText(doc.language,"Schematic positions","排列仅为示意","Schematische Anordnung","Disposition indicative");
 return {marks,paint,space,ink,accent};
}

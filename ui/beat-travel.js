import {beatPosition,arrivalCount} from "../lib/beat-travel.mjs";

export function positionScene(doc,nodes,step,elapsed){
 // Reconstruct from the current cue on every seek, including reverse seeks.
 for(let i=0;i<(doc.explanation?.beats?.length??0);i++){
  const marker=nodes.get("beat_marker_"+i);
  if(marker?.dataset.beatIndex===undefined)continue;
  const state=i<step?"past":"pending";
  if(marker.dataset.state===state)continue;
  marker.dataset.state=state;
  const ring=marker.querySelector("circle");
  ring.setAttribute("stroke-dasharray",i<step?"none":"4 5");
  ring.setAttribute("fill",i<step?ring.getAttribute("stroke"):"none");
  ring.setAttribute("fill-opacity","0.10");
 }
 const travel=doc.explanation?.travel;
 if(!travel)return;
 const scene=doc.elements.find(e=>e.id==="beat_art_0");
 if(!scene)return;
 const group=nodes.get(scene.id);
 for(const node of group.querySelectorAll("[data-scene-part]")){
  const id=node.dataset.scenePart;
  if(!Object.hasOwn(travel,id))continue;
  const part=scene.parts.find(p=>p.id===id);
  const [x,y]=beatPosition(part,travel[id],step,elapsed);
  if(id===doc.explanation.countArrivals){
   const label=nodes.get("arrival_count")?.querySelector("text");
   const value=String(arrivalCount(part,travel[id],step,elapsed));
   if(label&&label.dataset.arrivals!==value){
    const line=label.querySelector("tspan:last-child")??label;
    line.textContent=line.textContent.replace(/\d+\s*$/,value);
    label.dataset.arrivals=value;
    nodes.get("arrival_count").setAttribute("aria-label",label.textContent);
   }
  }
  node.setAttribute("transform","translate("+x*scene.w/100+" "+y*scene.h/100+")");
 }
}

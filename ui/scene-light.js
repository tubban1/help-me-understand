import {mixColor} from "../lib/creative.mjs";
// Local gradients stay attached to moving geometry. Preserve authored paint,
// outline-only paths, clipped details and all quantitative chart marks.
export function sceneLight(part,light){
 if(!light||!/^#[0-9a-f]{6}$/i.test(part.color)||part.clipTo||part.paint||part.stroke||part.w<4||part.h<4)return;
 const background=part.role==="environment",warm=light==="warm";
 const lightColor=warm?"#ffd799":"#d1faff",shadow=warm?"#43152a":"#0d2241";
 const tone=(offset,color,t)=>({at:offset,color:mixColor(part.color,color,t),opacity:1});
 return {type:"linear",from:[warm?15:85,0],to:[warm?85:15,100],stops:[
  tone(0,lightColor,background?.22:.34),tone(.38,lightColor,.02),
  tone(.79,shadow,background?.06:.14),tone(1,shadow,background?.13:.27)]};
}

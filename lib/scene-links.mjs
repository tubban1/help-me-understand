// Wire-only constraints. Resolve before canonical geometry and travel validation.
// All derived coordinates are stored in the portable document, not in the player.
import {lowerTravel} from "./beat-travel.mjs";

export function resolveSceneLinks(input){
 const {restOn,follow,...raw}=input;
 if(!restOn&&!follow)return raw;
 if(raw.illustrations?.length!==1)throw Error("Scene links need one illustration");
 const scene=structuredClone(raw.illustrations[0]);
 const parts=new Map(scene.parts.map(p=>[p.id,p]));
 const part=id=>{
  const p=parts.get(id);
  if(!p)throw Error("Unknown scene part in restOn/follow: "+id);
  return p;
 };
 const travel=new Map(Object.entries(lowerTravel(raw)??{}));
 const followers=new Map(Object.entries(follow??{}));
 const surfaces=new Map(Object.entries(restOn??{}));
 const offset=new Map();
 for(const [id,base] of surfaces){
  const p=part(id),s=part(base);
  if(id===base||s.kind!=="rect"||surfaces.has(base)||travel.has(base)||followers.has(base)||followers.has(id))
   throw Error("restOn needs an independent object and a fixed rectangular support");
  const [left,top,width]=s.box;
  const y=top-p.box[3];
  const align=x=>{
   if(y<0||x<left-1e-8||x+p.box[2]>left+width+1e-8)
    throw Error("restOn "+id+" must fit across "+base+" at every stop");
   return [x,y];
  };
  offset.set(id,y-p.box[1]);
  p.box[1]=align(p.box[0])[1];
  if(travel.has(id))travel.set(id,travel.get(id).map(([x])=>align(x)));
 }
 for(const [id,parent] of followers){
  const child=part(id),body=part(parent);
  if(followers.has(parent)||travel.has(id)||!travel.has(parent))
   throw Error("follow needs a direct travel parent and no separate child route");
  child.box[1]+=offset.get(parent)??0;
  const dx=child.box[0]-body.box[0],dy=child.box[1]-body.box[1];
  travel.set(id,travel.get(parent).map(([x,y])=>[x+dx,y+dy]));
 }
 return {...raw,illustrations:[scene],...(raw.travel?{travel:Object.fromEntries(travel)}:{})};
}

// Conservative preflight. An inset could be scenery revealed by motion, so never
// silently attach an unmarked detail or infer support from a nearby baseline.
export function inspectMotionLinks(scene,travel,add){
 if(!scene||!travel)return;
 const fixed=p=>!Object.hasOwn(travel,p.id);
 for(const [i,body] of scene.parts.entries()){
  if(fixed(body))continue;
  const stops=travel[body.id];
  const inset=scene.parts.slice(i+1).filter(p=>fixed(p)&&!p.clipTo&&
   p.x>=body.x&&p.y>=body.y&&p.x+p.w<=body.x+body.w&&p.y+p.h<=body.y+body.h&&
   stops.some(([x,y])=>p.x+p.w<=x||p.x>=x+body.w||p.y+p.h<=y||p.y>=y+body.h));
  if(inset.length)add("detached-detail","A stationary detail is left behind by "+body.id+". If attached, re-render with top-level follow:"+JSON.stringify(Object.fromEntries(inset.map(p=>[p.id,body.id])))+". Check the last frame.");
  if(body.kind!=="rect"||!stops.every(([,y])=>y===body.y))continue;
  const xs=[body.x,...stops.map(([x])=>x)];
  const bottom=body.y+body.h;
  const below=scene.parts.filter(p=>fixed(p)&&p.kind==="rect"&&p.x<=Math.min(...xs)&&p.x+p.w>=Math.max(...xs)+body.w&&p.y>=bottom-1e-8);
  const surface=below.sort((a,b)=>a.y-b.y)[0];
  if(!surface||surface.y-bottom<=1e-8||surface.y-bottom>4)continue;
  add("contact-gap",body.id+" is above "+surface.id+". If supported, re-render with restOn:"+JSON.stringify({[body.id]:surface.id})+".");
 }
}

// An authored route is a schematic, not a prediction or a physics simulation.
// Start at the first box origin. Each later beat supplies one destination.
import {z} from "zod";
const routeSchema=max=>z.record(z.string().regex(/^[A-Za-z0-9_-]{1,48}$/),
 z.array(z.array(z.number().min(0).max(100)).length(2)).min(1).max(max)).optional();
export const travelSchema=routeSchema(5);
export const travelWireSchema=routeSchema(6);

// Accept a complete sequence only if the extra origin is already explicit
// in the initial illustration. Never discard an ambiguous first destination.
export function lowerTravel(raw){
 if(!raw.travel||!raw.beats||raw.illustrations?.length!==1)return raw.travel;
 return Object.fromEntries(Object.entries(raw.travel).map(([id,points])=>{
  if(points.length!==raw.beats.length)return [id,points];
  const box=raw.illustrations[0].parts.find(p=>p.id===id)?.box;
  if(!box||points[0][0]!==box[0]||points[0][1]!==box[1])
   throw Error("Explain: travel "+id+" must reference its initial box exactly or omit the start and give "+(raw.beats.length-1)+" destinations");
  return [id,points.slice(1)];
 }));
}

export function travelScene(m,mode){
 if(!m.travel)return null;
 const scene=m.illustrations[0],entries=Object.entries(m.travel);
 if(mode!=="story"||!m.beats||m.illustrations.length!==1||!entries.length)
  throw Error("Explain: travel needs Story beats, one illustration and at least one moving part");
 const first=m.facts.find(f=>f.id===m.beats[0]);
 const excerpt=first?.quote??m.sources.find(s=>s.id===first?.source)?.excerpt;
 if(first?.source!==scene.source||!excerpt?.includes(scene.subject))
  throw Error("Explain: travel scene subject must be from the first beat");
 for(const [id,targets] of entries){
  const p=scene.parts.find(x=>x.id===id);
  if(!p||targets.length!==m.beats.length-1)
   throw Error("Explain: travel "+id+" must reference a part with one [x,y] per beat after the first");
  if(m.countArrivals===id&&targets.every(([x,y])=>x===p.x&&y===p.y))throw Error("Explain: countArrivals needs actual motion");
  if(targets.some(([x,y])=>x+p.w>100||y+p.h>100))
   throw Error("Explain: travel "+id+" would leave scene bounds");
  if(scene.parts.some(x=>x.clipTo===id)||p.clipTo||scene.callouts.some(c=>c.part===id)||scene.placements.some(c=>c.a===id||c.b===id))
   throw Error("Explain: travel "+id+" cannot use static clipping, callouts or placement assertions");
 }
 if(!entries.some(([id,targets])=>{
  const p=scene.parts.find(x=>x.id===id);
  return targets.some(([x,y])=>x!==p.x||y!==p.y);
 }))throw Error("Explain: travel must move at least one part");
 return scene;
}

// Stateless seeking keeps playback, pause, reverse scrubbing and export in sync.
export const travelDuration=.9;
export function beatPosition(part,targets,step,elapsed){
 const start=[part.x,part.y];
 if(!step)return start;
 const from=targets[step-2]??start,to=targets[step-1];
 const t=Math.max(0,Math.min(1,elapsed/travelDuration)),k=t*t*(3-2*t);
 return from.map((v,i)=>v+(to[i]-v)*k);
}

// Count completed transitions into the final waypoint. A hold, a pass-through
// or starting there is not an arrival. Rebuild from time even on reverse seeks.
export function arrivalCount(part,targets,step,elapsed){
 const [x,y]=targets.at(-1);
 let there=part.x===x&&part.y===y,count=0;
 const completed=step===0?0:step-Number(elapsed+1e-9<travelDuration);
 for(const [a,b] of targets.slice(0,completed)){
  const now=a===x&&b===y;
  if(now&&!there)count++;
  there=now;
 }
 return count;
}

// Advisory only: schematic depth or a deliberate disappearance can be valid.
// Ignore rounded, clipped and translucent covers. Do not infer pixel visibility.
export function arrivalOverlap(scene,m){
 if(!scene||!m.countArrivals)return;
 const i=scene.parts.findIndex(p=>p.id===m.countArrivals);
 if(i<0)return;
 const p=scene.parts[i],[x,y]=m.travel[p.id].at(-1);
 for(const front of scene.parts.slice(i+1)){
  if(front.kind!=="rect"||front.radius||front.clipTo||front.opacity!==1||!/^#[\da-f]{6}$/i.test(front.color))continue;
  const [a,b]=Object.hasOwn(m.travel,front.id)?m.travel[front.id].at(-1):[front.x,front.y];
  const width=Math.max(0,Math.min(x+p.w,a+front.w)-Math.max(x,a));
  const height=Math.max(0,Math.min(y+p.h,b+front.h)-Math.max(y,b));
  const share=width*height/(p.w*p.h);
  if(share>=.7)return {object:p.id,cover:front.id,percent:Math.round(100*share)};
 }
}

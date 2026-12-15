import {z} from "zod";
import {eventSchema,validatePrimitive,routePoints,pointOnRoute,morphCommands,targetCamera,defaultOrbit,lerp} from "./motion-primitives.mjs";
export const directionSchema=z.enum(["editorial","whiteboard","cinematic"]);
const styles={editorial:{duration:.48,stagger:.11,ease:"easeOut"},whiteboard:{duration:.72,stagger:.14,ease:"smooth"},cinematic:{duration:.85,stagger:.16,ease:"easeInOut"}};
export function canTrace(e){return e.kind==="function"||e.kind==="path"&&!e.closed&&!e.dashed&&e.fill==="none"||e.kind==="vector"&&e.fill==="none"&&e.clip==="none"}
export function directStory(doc,direction,{synchronizeMoves=false}={}){
 const p=styles[direction];if(!p)throw Error("Unknown direction");
 const events=[],position=(s,e)=>s?.moves.find(m=>m.id===e.id)??e;
 let prior=new Set();
 for(let step=0;step<doc.steps.length;step++){
  const s=doc.steps[step],at=(s.note?.trim()?s.note:s.title).slice(0,120);
  const changes=s.show.flatMap(id=>{const e=doc.elements.find(e=>e.id===id);if(!prior.has(id)){if(synchronizeMoves&&step===0)return [];const action=direction==="whiteboard"&&canTrace(e)?"trace":e.kind!=="engine"&&direction!=="editorial"?"wipe":"reveal";return [{id,action,...(action==="reveal"&&e.kind!=="engine"&&direction==="editorial"?{effect:"rise"}:{})}]}const a=position(doc.steps[step-1],e),b=position(s,e);return a.x!==b.x||a.y!==b.y?[{id,action:"move",x:b.x,y:b.y,fromPrevious:true}]:[]});
  if(synchronizeMoves){
   // Explicit scene displacements are not optional flourishes. Schedule every
   // persistent moving mark with the same easing and start, or reject budget.
   const moves=changes.filter(m=>m.action==="move");
   if(events.length+moves.length>40)throw Error("Scene motion exceeds 40-event budget; reduce moving marks or steps");
   for(const m of moves)events.push({step,at,...m,duration:p.duration,delay:0,ease:p.ease});
   for(const [i,m] of changes.filter(m=>m.action!=="move").slice(0,6).entries()){if(events.length>=40)break;events.push({step,at,...m,duration:p.duration,delay:i*p.stagger,ease:p.ease});}
  }else for(const [i,m] of changes.slice(0,6).entries()){if(events.length>=40)break;events.push({step,at,...m,duration:p.duration,delay:i*p.stagger,ease:p.ease})}
  if(direction==="cinematic"&&s.focus.some(id=>s.show.includes(id))&&events.length<40){events.push({step,at,id:s.focus.find(id=>s.show.includes(id)),action:"spotlight",delay:changes.length?1.7:0,duration:1,ease:"smooth"})}
  prior=new Set(s.show);
 }
 if(!events.length&&!synchronizeMoves)throw Error("Story direction requires at least one visible element");return {events};
}
export const semanticSchema=z.object({timings:z.array(z.number().finite().min(0).max(180)).min(2).max(64).optional(),events:z.array(eventSchema).max(40)}).strict();
export function compileSemantic(raw,doc,rate=1){
 const {events,timings}=semanticSchema.parse(raw),cues=[],durationByStep=[],resolved=[];let duration=0;
 for(const s of doc.steps){const text=s.note?.trim()?s.note:s.title;const count=(text.match(/[\u3400-\u9fff]|[\p{L}\p{N}]+/gu)||[]).length;const d=Math.max(3,Math.min(24,count/(doc.language==="zh"?3.6:2.4)/rate+.8));cues.push(duration);durationByStep.push(d);duration+=d;}
 const positions=new Map(),last=new Map();
 for(const event of events){if(event.action==="transform"&&doc.steps.some(s=>s.poses?.some(p=>p.id===event.id)))throw Error("State poses cannot be combined with semantic transform on the same object: "+event.id);}

 for(const e of events){const s=doc.steps[e.step],element=doc.elements.find(n=>n.id===e.id);if(!s||!element||!s.show.includes(e.id))throw Error("Semantic cue references missing or hidden element: "+e.id);const note=s.note?.trim()?s.note:s.title,from=last.get(e.step)??0,index=note.toLocaleLowerCase().indexOf(e.at.toLocaleLowerCase(),from);if(index<0)throw Error("Cue phrase missing or out of order: "+e.at);last.set(e.step,index);const time=cues[e.step]+durationByStep[e.step]*index/Math.max(1,note.length);if(e.fromPrevious&&(e.action!=="move"||e.step===0||!doc.steps[e.step-1].show.includes(e.id)||events.filter(r=>r.step===e.step&&r.id===e.id&&r.action==="move").length!==1))throw Error("Previous-step origin requires one move of a previously visible element");if(e.effect&&e.action!=="reveal")throw Error("Effect applies to reveal only");if(e.effect==="rise"&&element.kind==="engine")throw Error("Rise is supported on native SVG elements only");if(e.action==="trace"&&!canTrace(element))throw Error("Trace requires an unfilled native vector, open path or function");if(e.action==="wipe"&&element.kind==="engine")throw Error("Wipe requires a native SVG element");if(e.action==="move"&&(!Number.isFinite(e.x)||!Number.isFinite(e.y)||e.x+element.w>doc.canvas.width||e.y+element.h>doc.canvas.height))throw Error("Semantic move outside canvas");if(e.action!=="move"&&(e.x!==undefined||e.y!==undefined))throw Error("Coordinates only allowed for move");validatePrimitive(e,element,doc,events);const isEntrance=["reveal","wipe","trace"].includes(e.action),key=e.step+":"+e.id+":"+(isEntrance?"entrance":e.action);if(positions.has(key)&&isEntrance)throw Error("Duplicate entrance");positions.set(key,true);resolved.push({...e,time,character:index,...(e.action==="follow"?{route:routePoints(doc,e.step,doc.elements.find(n=>n.id===e.path))}:{})});}
 const segments=[];
 for(let step=0;step<doc.steps.length;step++){const text=doc.steps[step].note?.trim()?doc.steps[step].note:doc.steps[step].title;const indexes=[...new Set([0,...resolved.filter(e=>e.step===step).map(e=>e.character),text.length])].sort((a,b)=>a-b);for(let i=1;i<indexes.length;i++){const a=indexes[i-1],b=indexes[i],part=text.slice(a,b);if(!part.trim())continue;segments.push({step,start:cues[step]+durationByStep[step]*a/text.length,end:cues[step]+durationByStep[step]*b/text.length,text:part.trim()});}}
 if(timings){if(timings.length!==segments.length+1||timings[0]!==0||timings.some((t,i)=>i&&t-timings[i-1]<.1))throw Error("Explicit timings require one increasing boundary per narration segment plus the final end (start 0)");const old=segments.map(s=>({...s}));const map=t=>{const i=old.findIndex(s=>t>=s.start-1e-8&&t<s.end-1e-8);if(i<0)return t>=duration?timings.at(-1):timings[0];const a=old[i];return timings[i]+(timings[i+1]-timings[i])*(t-a.start)/(a.end-a.start)};for(const e of resolved)e.time=map(e.time);for(let i=0;i<cues.length;i++){const j=old.findIndex(s=>s.step===i);cues[i]=timings[j]}for(let i=0;i<segments.length;i++){segments[i].start=timings[i];segments[i].end=timings[i+1]}duration=timings.at(-1);}
 for(const e of resolved){e.time+=e.delay??0;const end=cues[e.step+1]??duration;const defaultDuration=["follow","transform","morph","replace","camera","orbit"].includes(e.action)?1:e.action==="move"?.45:e.action==="emphasize"?.8:e.action==="spotlight"?1.2:.35;const specified=e.duration!==undefined||e.delay!==undefined;e.duration=e.duration??defaultDuration;if((specified||["follow","transform","morph","replace","camera","orbit"].includes(e.action))&&e.time+e.duration>end+.000001)throw Error("Motion exceeds step duration: "+e.id);e.ease=e.ease??"linear";}
 resolved.sort((a,b)=>a.time-b.time);
 return {duration,cues,events:resolved,segments,timingSource:timings?"explicit":"estimated"};
}
function eased(p,ease){p=Math.max(0,Math.min(1,p));if(ease==="smooth")return p*p*(3-2*p);if(ease==="easeOut")return 1-(1-p)**3;if(ease==="easeInOut")return p<.5?4*p*p*p:1-(-2*p+2)**3/2;return p}
export function semanticState(compiled,doc,step,time){
 const local=compiled.events.filter(e=>e.step===step),state=new Map();
 for(const e of doc.elements){const pos=doc.steps[step].moves.find(m=>m.id===e.id)??e;state.set(e.id,{x:pos.x,y:pos.y,opacity:1,emphasize:false,wipe:1,trace:1,accent:0,rotation:0,scale:1,commands:null,orbit:null})}
 for(const e of local)if(e.fromPrevious){const el=doc.elements.find(n=>n.id===e.id),pos=doc.steps[step-1].moves.find(m=>m.id===e.id)??el;Object.assign(state.get(e.id),{x:pos.x,y:pos.y})}
 // A pose is an absolute state, not an incremental transform. Persist across
 // each step, interpolate only when the object was visible in the preceding step.
 const duration=Math.min(.85,(compiled.cues[step+1]??compiled.duration)-compiled.cues[step]),q=eased((time-compiled.cues[step])/Math.max(.001,duration),"smooth");
 for(const el of doc.elements){const current=doc.steps[step].poses?.find(p=>p.id===el.id),previous=doc.steps[step-1]?.poses?.find(p=>p.id===el.id);
  if(!current&&!previous)continue;
  const from=doc.steps[step-1]?.show.includes(el.id)?previous??{rotation:0,scale:1}:current??{rotation:0,scale:1},to=current??{rotation:0,scale:1};
  const v=state.get(el.id);v.rotation=lerp(from.rotation,to.rotation,q);v.scale=lerp(from.scale,to.scale,q);
 }
 let spotlight=null;
 for(const e of local){const v=state.get(e.id),el=doc.elements.find(n=>n.id===e.id),p=eased((time-e.time)/e.duration,e.ease),active=time>=e.time&&time<e.time+e.duration;
  if(e.action==="reveal"){v.opacity=p;if(e.effect==="rise")v.y+=Math.min(16,doc.canvas.height-v.y-el.h)*(1-p)}
  else if(e.action==="wipe"){v.wipe=p;v.opacity=p>0?1:0}
  else if(e.action==="trace"){v.trace=p;v.opacity=p>0?1:0}
  else if(e.action==="hide"){if(time>=e.time)v.opacity*=1-p}
  else if(e.action==="emphasize"){if(active){v.emphasize=true;v.accent=Math.sin(Math.PI*p)}}
  else if(e.action==="spotlight"){if(active){const strength=Math.min(1,p*5,(1-p)*5);if(strength>0)spotlight={id:e.id,strength};v.emphasize=true;v.accent=Math.max(v.accent,strength)}}
  else if(e.action==="follow"){const path=doc.elements.find(n=>n.id===e.path),[x,y]=pointOnRoute(e.route??routePoints(doc,step,path),p);v.x=x-el.w/2;v.y=y-el.h/2}
  else if(e.action==="transform"){v.rotation=lerp(0,e.rotation??0,p);v.scale=lerp(1,e.scale??1,p)}
  else if(e.action==="morph"){v.commands=morphCommands(el.commands,e.commands,p)}
  else if(e.action==="replace"){v.opacity=1-p;state.get(e.target).opacity=p}
  else if(e.action==="move"&&time>=e.time){v.x+=(e.x-v.x)*p;v.y+=(e.y-v.y)*p}
 }
 for(const el of doc.elements.filter(e=>e.kind==="engine"&&e.scene.type==="space")){const events=compiled.events.filter(e=>e.action==="orbit"&&e.id===el.id);if(!events.length)continue;let from={...defaultOrbit};for(const e of events){if(time<e.time)break;const p=eased((time-e.time)/e.duration,e.ease);from=Object.fromEntries(Object.keys(from).map(k=>[k,lerp(from[k],e[k],p)]));if(p<1)break}state.get(el.id).orbit=from;}
 if(spotlight)for(const [id,v] of state)if(id!==spotlight.id)v.opacity*=1-.6*spotlight.strength;
 return state;
}

export function segmentAt(compiled,time){const index=compiled.segments.findIndex(s=>time>=s.start-1e-8&&time<s.end-1e-8);if(index>=0)return index;return Math.max(0,compiled.segments.findLastIndex(s=>time>=s.start));}

export function semanticCamera(compiled,doc,time){
 const events=compiled.events.filter(e=>e.action==="camera");if(!events.length)return null;let from=[0,0,doc.canvas.width,doc.canvas.height];
 for(const e of events){if(time<e.time)break;const p=eased((time-e.time)/e.duration,e.ease),target=targetCamera(doc,e.step,doc.elements.find(n=>n.id===e.id),e.zoom);from=from.map((n,i)=>lerp(n,target[i],p));if(p<1)break}
 return from;
}

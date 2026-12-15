import {crossing} from "./contour-review.mjs";
import {typography} from "./themes.mjs";
// Advisory geometry/density checks, not a subjective beauty score.
const chars=s=>Array.from(s??"").reduce((n,c)=>n+(/[\u2e80-\uffff]/u.test(c)?2:1),0);
function textLabel(e){return e.kind==="text"?e.text:e.kind==="shape"?e.label:null}
export function inspectComposition(d,{limit=12}={}){
 const warnings=[],seen=new Set();const add=(code,ids,message)=>{let key=code+ids.join("|");if(!seen.has(key)){seen.add(key);warnings.push({code,ids,message})}};
 const layouts=d.steps.length?d.steps.map(s=>d.elements.filter(e=>s.show.includes(e.id)).map(e=>({...e,...(s.moves.find(m=>m.id===e.id)??{})}))):[d.elements];
 for (const group of d.elements.filter(e=>e.kind==="sceneGroup")) {
   const issues=[];
   for (const part of group.parts) {
     if (part.kind!=="vector" || part.color==="none") continue;
     const pair=crossing(part.commands);
     if (pair) issues.push(part.id+" commands["+pair[0]+"] / commands["+pair[1]+"]");
   }
   if (issues.length) add("contour_crossing",[group.id],"Possible crossing in "+group.id+": "+issues.slice(0,3).join(", ")+". Check curve endpoints (to) and controls in preview. Keep intentional crossings.");
 }
 let peak=0,peakChars=0;
 for(const visible of layouts){
 const texts=visible.filter(e=>textLabel(e)),major=visible.filter(e=>(["chart","engine","units","math","function","dataArt"].includes(e.kind)||e.kind==="repeat"&&e.role==="count"));
 peak=Math.max(peak,texts.length);peakChars=Math.max(peakChars,texts.reduce((n,e)=>n+chars(textLabel(e)),0));
 for(const e of texts){let font=e.kind==="text"?(e.role?typography[e.role]:e.size):Math.min(25,e.h*.28),capacity=Math.max(1,Math.floor(e.w/(font*.55)))*Math.max(1,Math.floor(e.h/(font*1.18)));
 if(chars(textLabel(e))>capacity*1.15)add("text_fit",[e.id],"Text may need more room: "+e.id);
 if(font/d.canvas.width<.021)add("small_text",[e.id],"Small label at normal reading width: "+e.id);}
 // Compact nodes are often authored as canonical vectors (including artboard
 // ellipses). Warn on partial label overlap, not intentional full containment.
 const contains=(a,b)=>a.x<=b.x+1&&a.y<=b.y+1&&a.x+a.w>=b.x+b.w-1&&a.y+a.h>=b.y+b.h-1;
 for(const l of texts.filter(e=>e.kind==="text"))for(const n of visible.filter(e=>["vector","shape","symbol"].includes(e.kind)&&e.w<=d.canvas.width*.25&&e.h<=d.canvas.height*.25)){
  const area=Math.max(0,Math.min(l.x+l.w,n.x+n.w)-Math.max(l.x,n.x))*Math.max(0,Math.min(l.y+l.h,n.y+n.h)-Math.max(l.y,n.y));
  if(area>Math.min(l.w*l.h,n.w*n.h)*.18&&!contains(n,l)&&!contains(l,n))add("node_label_overlap",[l.id,n.id],"Separate label "+l.id+" from node "+n.id+"; check rendered glyphs. Compact mark bounds overlap the label box.");
 }
 const boxes=[...texts,...major];for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){let a=boxes[i],b=boxes[j],area=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));if(area>Math.min(a.w*a.h,b.w*b.h)*.18)add("overlap",[a.id,b.id],"Check overlapping content: "+a.id+" / "+b.id);}
 }
 for(const visible of layouts){const labels=visible.filter(e=>textLabel(e)||e.kind==="math"||e.kind==="function");
 for(const e of visible.filter(e=>e.kind==="path"&&e.arrow)){const pts=e.points.map(([x,y])=>[e.x+x*e.w/100,e.y+y*e.h/100]);for(const l of labels){if(l.id===e.id)continue;const inner={x:l.x+4,y:l.y+4,w:l.w-8,h:l.h-8};if(inner.w<=0||inner.h<=0)continue;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dy=b[1]-a[1];let lo=0,hi=1;for(const [p,q] of [[-dx,a[0]-inner.x],[dx,inner.x+inner.w-a[0]],[-dy,a[1]-inner.y],[dy,inner.y+inner.h-a[1]]]){if(p===0){if(q<0){lo=1;hi=0;break}}else if(p<0)lo=Math.max(lo,q/p);else hi=Math.min(hi,q/p)}if(hi-lo>.12&&lo>.02&&hi<.98)add("arrow_label_collision",[e.id,l.id],"Route arrow "+e.id+" around label "+l.id+"; move the path or label.");}}}
 }
 if(peak>16||peakChars>650)add("density",[],"High visible text density; move secondary explanation into details or story steps.");
 for(const visible of layouts){const duplicate=visible.filter(e=>e.kind==="text"&&e.text.trim()===d.title.trim());if(duplicate.length>1)add("duplicate_title",duplicate.map(e=>e.id),"The same title appears more than once in this visible state.");}
 return {peakVisibleLabels:peak,peakWeightedCharacters:peakChars,warnings:warnings.slice(0,limit)};
}

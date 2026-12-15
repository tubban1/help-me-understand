// Presentation-only layout: do not mutate the authored document or evidence.
// Keep deliberate labels inside their nodes; move only an overlapping,
// independently authored plain text label when a nearby clear position exists.
const right=b=>b.x+b.width,bottom=b=>b.y+b.height;
const overlaps=(a,b,p=0)=>a.x<right(b)+p&&right(a)>b.x-p&&a.y<bottom(b)+p&&bottom(a)>b.y-p;
const contains=(a,b)=>a.x<=b.x&&a.y<=b.y&&right(a)>=right(b)&&bottom(a)>=bottom(b);
const shift=(b,x,y)=>({...b,x:b.x+x,y:b.y+y});
const box=e=>({x:e.x,y:e.y,width:e.w,height:e.h});
function glyphBox(g,e){
 const all=[...g.querySelectorAll(":scope > text")];
 if(!all.length)return null;
 try{
  const bounds=all.map(t=>t.getBBox()).filter(b=>b.width>0&&b.height>0);
  if(!bounds.length)return null;
  const x=Math.min(...bounds.map(b=>b.x)),y=Math.min(...bounds.map(b=>b.y));
  return {x:e.x+x,y:e.y+y,width:Math.max(...bounds.map(right))-x,height:Math.max(...bounds.map(bottom))-y};
 }catch{return null;}
}
export function layoutStaticLabels(doc,nodes){
 const {width,height}=doc.canvas;
 const compact=doc.elements.filter(e=>["vector","shape","symbol"].includes(e.kind)&&e.w>=8&&e.h>=8&&e.w<=width*.18&&e.h<=height*.18&&Math.min(e.w,e.h)/Math.max(e.w,e.h)>=.32).map(box);
 const labels=doc.elements.filter(e=>e.kind==="text"&&!e.lettering?.background&&!e.lettering?.motion).flatMap(e=>{
  const g=nodes.get(e.id);if(!g)return [];
  const b=glyphBox(g,e);return b?[{e,g,b}]:[];
 });
 const canvas={x:0,y:0,width,height},gap=5;
 for(const row of labels){
  const {g,e,b}=row;
  const conflicts=compact.filter(n=>overlaps(b,n)&&!contains(n,b));
  const others=labels.filter(l=>l!==row).map(l=>l.placed??l.b);
  let dx=0,dy=0;
  if(conflicts.length){
   const candidates=conflicts.flatMap(n=>[[0,n.y-bottom(b)-gap],[0,bottom(n)-b.y+gap],[n.x-right(b)-gap,0],[right(n)-b.x+gap,0]]);
   candidates.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
   const found=candidates.find(([x,y])=>{
    const moved=shift(b,x,y);
    return Math.hypot(x,y)<=Math.min(96,Math.max(e.h*2,32))&&contains(canvas,moved)&&
      !compact.some(n=>overlaps(moved,n,gap)&&!contains(n,moved))&&
      !others.some(n=>overlaps(moved,n,gap)&&!overlaps(b,n));
   });
   if(found)[dx,dy]=found;
  }
  row.placed=shift(b,dx,dy);
  // Use a nested translation, separate from GSAP's authored outer position.
  // The text's local bbox remains the same across repeated resize observations.
  for(const t of g.querySelectorAll(":scope > text")){
   if(!t.hasAttribute("data-reading-original-transform"))t.setAttribute("data-reading-original-transform",t.getAttribute("transform")??"");
   const original=t.getAttribute("data-reading-original-transform");
   const tr=(dx||dy?"translate("+dx+" "+dy+") ":"")+original;
   if(tr.trim())t.setAttribute("transform",tr.trim());else t.removeAttribute("transform");
  }
  if(dx||dy)g.setAttribute("data-label-offset",dx+","+dy);else g.removeAttribute("data-label-offset");
  if(conflicts.length&&!dx&&!dy)g.setAttribute("data-label-collision","unresolved");else g.removeAttribute("data-label-collision");
 }
}

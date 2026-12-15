// Move an intact band of evidence above the headline. Keep provenance at the
// top, preserve relative coordinates of callouts, and never split an object.
export function figureFirst(doc,story){
 const es=doc.elements,top=es.find(e=>e.id==="takeaway")?.y;
 const hero=es.find(e=>["chart","sceneGroup","engine"].includes(e.kind)&&e.y>top);
 if(!hero||doc.steps.some(s=>s.moves?.length)||story?.semantic?.events?.some(e=>e.y!=null))return false;
 const start=hero.y;
 let end=Math.max(...es.filter(e=>e.kind===hero.kind&&e.y===start).map(e=>e.y+e.h));
 if(hero.kind==="chart")for(const e of es)if(e.kind==="chart"&&e.y===end+16)end=e.y+e.h;
 const cuts=[top,start,end];
 if(es.some(e=>cuts.some(y=>e.y<y&&e.y+e.h>y)))return false;
 const gap=Math.min(16,start-top-Math.max(...es.filter(e=>e.y>=top&&e.y<start).map(e=>e.y+e.h-top)));
 if(gap<6)return false;
 for(const e of es){
  if(e.y>=start&&e.y<end)e.y-=start-top;
  else if(e.y>=top&&e.y<start)e.y+=end-start+gap;
 }
 return true;
}

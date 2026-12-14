// Authoring convention only. Never reinterpret an existing portable document.
// Explicit follow (even {}) wins. Only bind a uniquely named foreground inset
// that would otherwise be left completely behind by its parent's translation.
export function attachNamedDetails(raw){
 const scene=raw.illustrations?.[0];
 if(raw.follow!==undefined||!raw.travel||!raw.beats||raw.illustrations?.length!==1)return raw;
 const blocked=new Set([...(scene.callouts??[]).map(c=>c.part),
  ...(scene.placements??[]).flatMap(p=>[p.a,p.b]),...Object.keys(raw.restOn??{}),
  ...scene.parts.map(p=>p.clipTo)]);
 const pairs=[];
 for(const [i,child] of scene.parts.entries()){
  if(child.role==="environment"||child.kind==="actor"||child.clipTo||blocked.has(child.id)||Object.hasOwn(raw.travel,child.id))continue;
  const [x,y,w,h]=child.box;
  const parents=scene.parts.slice(0,i).filter(p=>{
   if(!Object.hasOwn(raw.travel,p.id)||p.kind!=="rect")return false;
   const suffix=child.id.slice(p.id.length);
   if(!child.id.startsWith(p.id)||!/^([-_][a-zA-Z0-9]|[A-Z])/.test(suffix))return false;
   const [a,b,width,height]=p.box;
   if(x<a||y<b||x+w>a+width||y+h>b+height)return false;
   return raw.travel[p.id].some(([u,v])=>x+w<=u||x>=u+width||y+h<=v||y>=v+height);
  });
  if(parents.length===1)pairs.push([child.id,parents[0].id]);
 }
 return pairs.length?{...raw,follow:Object.fromEntries(pairs)}:raw;
}

// Only propose a hold for a single independent route, one beat late.
// A number in the source might refer to another quantity. Never auto-apply.
export function proposeArrivalHold(raw,checks){
 const hits=checks.findings.filter(f=>f.code==="transition-timing");
 if(hits.length!==1||!checks.arrival||Object.keys(raw.travel??{}).length!==1)return;
 const {part,expectedEndOfStep:counts}=checks.arrival;
 const i=hits[0].stepIndex,route=raw.travel[part];
 if(!route||i<1||i!==counts.length-2||counts[i]!==0||counts[i+1]!==1)return;
 const travel={[part]:route.with(-2,route.at(-1))};
 return {travel,expectedEndOfStep:counts.with(i,1),
  instruction:"Only if the quoted change counts this arrival and the last beat is a hold, retry explain replacing travel only. Keep all source text, facts, beat order and links. Compare the two last readouts, verify contact and check new findings. Otherwise redesign the sequence."};
}

import {previewPrepared} from "./review-workflow.mjs";
import {semanticDigest} from "./creative-director.mjs";

export function sampleStates(p){
 if(p.mode==="brief")return [{}];
 if(p.mode==="explorer"){
  const variables=p.explorer.variables;
  return ["initial","min","max"].map(key=>({values:Object.fromEntries(variables.map(v=>[v.id,v[key]]))}))
   .filter((f,i,a)=>a.findIndex(x=>JSON.stringify(x)===JSON.stringify(f))===i);
 }
 const steps=p.document.steps;
 const scenes=new Set(p.document.elements.filter(e=>e.kind==="sceneGroup").map(e=>e.id));
 const illustrated=steps.map((s,i)=>s.show.some(id=>scenes.has(id))?i:null).filter(i=>i!==null);
 const ids=illustrated.length>=3?illustrated:steps.map((_,i)=>i);
 return (ids.length<=3?ids:[ids[0],ids[Math.floor(ids.length/2)],ids.at(-1)]).map(step=>({step}));
}

export async function explanationFeedback(p,requested,renderer){
 if(requested!==undefined){
  const {expectedSemanticSha256,...frame}=requested,semanticSha256=semanticDigest(p);
  if(expectedSemanticSha256&&expectedSemanticSha256!==semanticSha256)throw Error("Review content lock mismatch: preserve sources, facts, metrics, scenario, beat order and all other nonvisual fields");
  if(p.mode==="story"&&frame.step===undefined)throw Error("Review Story requires explicit step");
  if(p.mode==="explorer"&&(!frame.values||p.explorer.variables.some(v=>!Object.hasOwn(frame.values,v.id))))throw Error("Review Explorer requires every input value");
  const {receipt,image}=await previewPrepared(p,frame,renderer);
  return {review:{...receipt,semanticSha256,contentLock:expectedSemanticSha256?"matched":"baseline"},images:image?[image]:[]};
 }
 // No unrequested external calls. Only use an explicitly enabled local reviewer.
 if(!renderer?.autoPreview)return {images:[]};
 const frames=[],images=[],states=sampleStates(p);
 const deadline=Date.now()+16000;
 let remaining=1800000,reason;
 // Spend the preview budget on the outcome and the starting state first.
 const order=p.document.explanation?.travel&&states.length>1?[states.at(-1),states[0],...states.slice(1,-1)]:states;
 for(const state of order){
  const timeout=deadline-Date.now();
  if(timeout<1000){reason="time budget";break}
  try{
   const {receipt,image}=await previewPrepared(p,state,(req,opts)=>renderer(req,{...opts,timeout}));
   if(receipt.bytes>remaining){reason="image budget";break}
   remaining-=receipt.bytes;
   frames.push(receipt);images.push(image);
  }catch{reason="preview failed";break} // never discard a valid work or expose internal errors
 }
 if(order!==states){
  const sorted=frames.map((frame,i)=>({frame,image:images[i]})).sort((a,b)=>a.frame.frame.step-b.frame.frame.step);
  sorted.forEach(({frame,image},i)=>{frames[i]=frame;images[i]=image});
 }
 return {review:{status:reason?(images.length?"partial":"unavailable"):"sampled",reason,scope:"sampled-states",frames,
  ...(p.document.explanation?{semanticSha256:semanticDigest(p)}:{}),instruction:images.length?
  "Inspect these frames before delivery. Verify label meaning, reading order, connections across steps and changes against values. Repair visible defects and compare again. Samples do not certify other states.":
  "No pixels returned. Do not claim a visual review."},images};
}

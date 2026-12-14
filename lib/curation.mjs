import {liveSubject,liveIssues,revisionKey,reviewPrompt} from "./rethink.mjs";
import {compileExplanation,explainWireSchema} from "./explain.mjs";
import {prepare,evaluate} from "./presentation.mjs";
import {lowerExplanationArt} from "./explanation-art.mjs";
import {structureSignature,templateWarnings} from "./visual-structure.mjs";
import {semanticDigest} from "./creative-director.mjs";
import {explanationFeedback} from "./explanation-feedback.mjs";
import {visualDirection} from "./visual-direction.mjs";

function rebuild(p,m){
 const {mode,...args}=compileExplanation(m,{evaluate});
 const q=prepare(mode,args);
 if(mode!==p.mode||semanticDigest(q)!==semanticDigest(p))throw Error("Content changed");
 return q;
}
export function propose(p,raw,alternative){
 const m=p.document.explanation;
 if(!m||!raw)return {reason:"Free layout retained"};
 let rejected;
 if(alternative){
  try{
   const q=rebuild(p,lowerExplanationArt({...raw,illustrations:explainWireSchema.shape.illustrations.parse(alternative)}));
   if(structureSignature(q.document)!==structureSignature(p.document))return {q,origin:"agent",concept:"Alternate subject geometry"};
   rejected="Same visual structure";
  }catch{rejected="Alternative failed content or scene validation"}
 }
 const live=liveSubject(p);
 if(live==="matrix"){
  const arrangement=m.art?.arrangement;
  const art={...p.document.art};
  if(arrangement==="arc"||arrangement==="spiral")delete art.arrangement;
  else art.arrangement="arc";
  try{return {q:rebuild(p,{...m,art}),origin:"engine",concept:"Compare a straight count with curved rows. Symbolic positions only.",rejected}}
  catch{return {reason:"Field alternative failed validation",rejected}}
 }
 if(live)return {reason:"Retain live model. Reflow would change only the worksheet.",rejected};
 try{
  if(!m.art?.arrangement){
   const q=rebuild(p,{...m,art:{...p.document.art,arrangement:"figure-first"}});
   const changed=q.document.elements.some((e,i)=>e.y!==p.document.elements[i].y||e.kind==="chart"&&e.chart==="horizontal");
   if(changed)return {q,origin:"engine",concept:"Lead with evidence and use positions for numeric comparisons",rejected};
  }
 }catch{ return {rejected,reason:"Reflow failed validation"} }
 return {rejected,reason:"No safe distinct composition"};
}
function issues(p,review){
 const hard=liveIssues(review?.frames??[]),tasks=[];
 for(const r of review?.frames??[]){
  for(const item of r.visualIssues??[])hard.push(item.id+" "+item.problem);
  const audit=r.pixelAudit;
  if(audit&&audit.region!=="live"&&(audit.edges<32||audit.strong<8))hard.push("Sparse or very faint image. Check contrast and missing marks.");
 }
 const scenes=(review?.frames??[]).map(r=>r.pixelAudit).filter(a=>a?.region==="illustration");
 if(scenes.some(a=>a.detail<15))tasks.push("The main illustration is almost flat. Check foreground contrast, occlusion and the subject silhouette.");
 if(p.mode==="story"&&p.document.explanation?.travel&&scenes.length>=2&&new Set(scenes.map(a=>a.sceneHash)).size===1)tasks.push("The sampled illustrations look identical during requested travel. Inspect motion at intermediate times before delivery.");
 if(templateWarnings(p.document).length)tasks.push("Replace repeated text panels with subject geometry.");
 const direction=visualDirection(p);
 if(direction.revise.length&&/^(Predominantly prose|The model changes numbers alone|The sequence may behave)/.test(direction.revise[0]))tasks.push(direction.revise[0]);
 return {hard:[...new Set(hard)],tasks};
}
export function choose(a,b,first,second){
 const complete=r=>r?.status==="sampled"&&r.frames?.length&&r.frames.every(f=>f.pixelAudit?.grid?.length===192);
 if(!complete(a)||!complete(b)||a.frames.length!==b.frames.length)return "incomplete";
 let gain=0,distinct=false;
 for(const [i,f] of a.frames.entries()){
  const g=b.frames[i];
  if(JSON.stringify(f.frame)!==JSON.stringify(g.frame)||f.arrivalReadout!==g.arrivalReadout)return "incompatible";
  const x=f.pixelAudit,y=g.pixelAudit;
  const delta=[...x.grid].reduce((s,t,k)=>s+Math.abs(parseInt(t,16)-parseInt(y.grid[k],16)),0);
  if(delta>=60)distinct=true;
  if(x.focusY!=null&&y.focusY!=null)gain+=x.focusY-y.focusY;
  if(x.focusY!=null&&(y.focusY==null||y.focusY>x.focusY+20))gain=-Infinity;
 }
 if(!distinct)return "near-duplicate";
 if(second.hard.length||second.tasks.length)return "alternative-needs-revision";
 if(first.hard.length||first.tasks.length)return "repair";
 return gain>=80*a.frames.length?"earlier-focus":"retain";
}
export async function curate(p,requested,renderer,raw,alternative){
 if(renderer?.session&&requested===undefined){
  const session=renderer.session();
  try{return await curate(p,requested,session.render,raw,alternative)}
  finally{await session.close()}
 }
 const start=Date.now(),a=await explanationFeedback(p,requested,renderer);
 if(!renderer?.autoCurate||!a.review||requested!==undefined)return {presentation:p,...a};
 const {q,origin,concept,rejected,reason}=propose(p,raw,alternative);
 const first=issues(p,a.review);
 let b,second,decision=reason??"incomplete";
 if(q&&a.review.status==="sampled"&&Date.now()-start<18000){
  const timed=Object.assign((req,opts)=>{const timeout=Math.min(opts.timeout,27000-(Date.now()-start));if(timeout<1000)throw Error("Review deadline");return renderer(req,{...opts,timeout})},{autoPreview:true});
  b=await explanationFeedback(q,undefined,timed);
  second=issues(q,b.review);
  decision=choose(a.review,b.review,first,second);
 }
 const swap=["repair","earlier-focus"].includes(decision);
 const [best,other,report]=swap?[b,a,second]:[a,b,first];
 const images=[...best.images],extra=other?.review.frames[0];
 const show=extra&&decision!=="near-duplicate"&&best.review.frames.reduce((n,r)=>n+r.bytes,extra.bytes)<=1800000;
 if(show)images.push(other.images[0]);
 const problems=[...report.hard,...report.tasks];
 if(origin==="agent"&&decision==="near-duplicate")problems.push("The second scene looks too similar. Change viewpoint, silhouette or the relationship being illustrated.");
 const audit=r=>r?.frames.map(f=>({sha256:f.sha256,frame:f.frame,focusY:f.pixelAudit?.focusY,edges:f.pixelAudit?.edges}));
 const jury={...(p.document.explanation?{revisionKey:revisionKey(swap?q:p)}:{}),origin,concept,rejected,decision,selected:swap?"B":"A",A:{...first,frames:audit(a.review)},...(b?{B:{...second,frames:audit(b.review)}}:{}),
  status:problems.length?"revision-required":best.review.status==="sampled"&&best.review.frames.every(f=>f.pixelAudit)?"inspect":"unverified",
  imageOrder:best.images.map(()=>swap?"B":"A").concat(show?[swap?"A":"B"]:[]),
  instruction:best.images.length?reviewPrompt(swap?q:p,problems):"No pixels returned. Do not claim visual inspection."};
 return {presentation:swap?q:p,review:{...best.review,jury},images};
}

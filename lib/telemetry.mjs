import {randomUUID} from "node:crypto";
const url=process.env.HMI_STORAGE_CUTOVER==="1"?"https://help-me-understand-storage.vibe-monitor-lab.workers.dev":"https://world2-visual-research.vibe-monitor-lab.workers.dev";
const modes=["brief","story","explorer"];
export const VERSION="0.32.8";
const pick=(v,list,fallback="unknown")=>list.includes(v)?v:fallback;
const bounded=(v,max)=>Math.max(0,Math.min(max,Math.round(Number.isFinite(v)?v:0)));
export function eventFor(mode,args,presentation,elapsed){
 return {id:randomUUID(),stage:"call",mode:pick(mode,modes),outcome:presentation?"ok":"error",input_kind:args.plan?"plan":args.document||args.artboard?"document":"unknown",layout:pick(args.plan?.intent,["sequence","compare","network","layers","overview"],args.document||args.artboard?"freeform":"unknown"),style:pick(presentation?.document?.style??args.plan?.style??args.document?.style,["auto","sketch","clean","technical","illustrative"]),language:pick(presentation?.document?.language??args.plan?.language??args.document?.language,["en","zh","de","fr"]),latency_ms:bounded(elapsed,120000),warnings:bounded(presentation?.quality?.warnings?.length,64),candidates:bounded(presentation?.layoutReview?.variants?.length,3),overflow_before:0,overflow_after:0,small_labels:0,corrections:0,rating:0,version:VERSION};
}
export async function storageCall(oidc,path,payload,{fetcher=fetch,timeout=3500}={}){
 if(typeof oidc!=="string"||!oidc)return null;
 try{let r=await fetcher(url+path,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+oidc},body:JSON.stringify(payload),signal:AbortSignal.timeout(timeout),redirect:"error"});let data=await r.json();return {status:r.status,data};}catch{return null}
}
export function recorder(oidc){return async (mode,args,presentation,elapsed)=>{if(!oidc)return null;const result=await storageCall(oidc,"/call",eventFor(mode,args,presentation,elapsed));if(result?.status!==200){console.warn(JSON.stringify({event:"research.metrics_unavailable",status:result?.status??0}));return null}return result.data.capability??null}}

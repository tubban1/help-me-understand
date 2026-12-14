import {createHash} from "node:crypto";
import {mkdir, writeFile, readFile, lstat} from "node:fs/promises";
import {join, resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {assertObservedState} from "../../lib/delivery.mjs";

export const SCHEMA = "vccf.evidence/0.1";
const hash = data => createHash("sha256").update(data).digest("hex");
const safe = name => typeof name === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(name) && name !== "manifest.json";
const json = v => Buffer.from(JSON.stringify(v,null,2)+"\n");
const safeError = e => ({type:e?.name ?? "Error", message:String(e?.message ?? e).slice(0,300)});

export async function captureFixture({out, runId, sut, args, call, samples, render, tool}) {
 if (!safe(runId) || !["create_brief","create_story","create_explorer"].includes(tool)) throw Error("invalid fixture ID/tool");
 if (!sut || !/^[a-f0-9]{40}$/.test(sut.commit)) throw Error("pin exact tested git commit");
 if (!Array.isArray(samples) || samples.length===0 || samples.length>100) throw Error("bounded sample plan required");
 const names = samples.map(s=>s.id);
 if (names.some(id=>!safe(id)) || new Set(names).size!==names.length) throw Error("invalid or duplicate sample ID");
 const dir = resolve(out,runId);
 await mkdir(dir,{recursive:false,mode:0o700});
 const files=[], observations={samples:[],wallMs:null,dom:null,actualInteractionTrace:null,actualPlaybackTrace:null,verifiedStateValues:null,errors:[]};
 const manifest={schema:SCHEMA,runId,source:"fixture",status:"ERROR",sut:{...sut,model:null},budget:{tokens:null,cost:null,currency:null,toolCalls:0,localRenderCalls:0,retries:0,wallMs:null},observations,files};
 const start=performance.now();
 async function put(name,data) {
   if(!safe(name))throw Error("unsafe artifact name");
   const b=Buffer.isBuffer(data)?data:json(data);
   await writeFile(join(dir,name),b,{flag:"wx",mode:0o600});
   files.push({path:name,sha256:hash(b),bytes:b.length});
 }
 try {
   await put("request.json",{tool,args,samples});
   manifest.budget.toolCalls++;
   const result=await call(tool,args);
   await put("response.json",result);
   if(result?.isError || !result?.structuredContent?.presentation) throw Error("MCP creation did not return presentation");
   const p=result.structuredContent.presentation;
   if(p.mode!==tool.slice(7))throw Error("unexpected mode");
   const work={format:"world2-work-1",mode:p.mode,document:p.document,...(p.portrait?{portrait:p.portrait}:{}),...(p.story?{story:p.story}:{}),...(p.explorer?{explorer:p.explorer}:{})};
   await put("work.json",work);
   for(const sample of samples){
     const t=performance.now();
     try {
       const {id,...state}=sample;
       manifest.budget.localRenderCalls++;
       const r=await render({work,format:"png",...state});
       const b=Buffer.from(r.data,"base64");
       if(r.format!=="png" || b.length!==r.bytes || hash(b)!==r.sha256 || b.subarray(0,8).toString("hex")!=="89504e470d0a1a0a")throw Error("PNG integrity failure");
       const observedState=assertObservedState(state,r.observedState);
       await put(id+".png",b);
       observations.samples.push({id,requestedState:state,observedState,status:"RECORDED",elapsedMs:Math.round(performance.now()-t)});
     } catch(e) {observations.errors.push({stage:"render",id:sample.id,...safeError(e)});observations.samples.push({id:sample.id,status:"ERROR",elapsedMs:Math.round(performance.now()-t)});}
   }
   manifest.status=observations.errors.length?"ERROR":"RECORDED";
 } catch(e){observations.errors.push({stage:"creation",...safeError(e)});}
 observations.wallMs=manifest.budget.wallMs=Math.round(performance.now()-start);
 await writeFile(join(dir,"manifest.json"),json(manifest),{flag:"wx",mode:0o600});
 return manifest;
}
export async function verifyBundle(dir){
 const m=JSON.parse(await readFile(join(dir,"manifest.json"),"utf8"));
 if(m.schema!==SCHEMA || !safe(m.runId) || m.source!=="fixture" || !["RECORDED","ERROR","BLOCKED"].includes(m.status) || !Array.isArray(m.files) || !m.sut || !m.budget || !m.observations)throw Error("invalid manifest");
 const seen=new Set();
 for(const f of m.files){
   if(!safe(f.path) || seen.has(f.path))throw Error("invalid or duplicate path");
   seen.add(f.path);
   const p=join(dir,f.path);
   if(!(await lstat(p)).isFile())throw Error("non-regular evidence file");
   const b=await readFile(p);
   if(b.length!==f.bytes || hash(b)!==f.sha256)throw Error("integrity mismatch: "+f.path);
 }
 if(m.status==="RECORDED"){
   if(!["request.json","response.json","work.json"].every(x=>seen.has(x)))throw Error("incomplete recorded bundle");
   if(!m.observations.samples?.length || m.observations.samples.some(s=>s.status!=="RECORDED"||!seen.has(s.id+".png")||!s.observedState))throw Error("missing recorded frame or observed state");
   for(const s of m.observations.samples)assertObservedState(s.requestedState,s.observedState);
 }
 return {runId:m.runId,status:m.status,files:seen.size};
}

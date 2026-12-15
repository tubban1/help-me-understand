// Independent fresh-session pilot. No operator authors or repairs the artwork.
// Tool receipts/host event images are distinct from actual model understanding.
import {spawn} from "node:child_process";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {homedir} from "node:os";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
import {portableFromPresentation,normalizeRender} from "../lib/delivery.mjs";
import {project} from "../lib/presentation.mjs";
const cases=[
 {id:"D01",mode:"brief",source:"A porous filter traps suspended particles. Dissolved substances may pass through. No removal percentage is specified.",required:["traps suspended particles","Dissolved substances may pass through","No removal percentage is specified"],question:"Explain the distinction visually with a clear, original editorial illustration."},
 {id:"D02",mode:"story",source:"A hinged lever pulls a cable. The cable moves a brake pad toward a wheel rim. The pad pressing against the rim slows the wheel. No stopping distance is specified.",required:["lever pulls a cable","brake pad toward a wheel rim","slows the wheel","No stopping distance is specified"],question:"Make a short visual story showing how the brake works, with consistent objects across the steps."},
 {id:"D03",mode:"explorer",source:"Illustrative constant-rate pump. Rate ranges from 1 to 4 L/min, initially 2 L/min, in steps of 1 L/min. Duration ranges from 1 to 5 min, initially 3 min, in steps of 1 min. Volume = Rate × Duration. Ignore leaks.",required:["Ignore leaks"],question:"Make an attractive interactive explanation so I can vary the rate and duration and see the water volume change.",inputs:[["Rate",1,4,1,2],["Duration",1,5,1,3]],result:"Volume"}
];
const out=resolve(process.argv[2]),cwd=process.cwd(),url="http://127.0.0.1:4182/mcp",serverName="world2_visual_candidate",hash=x=>createHash("sha256").update(x).digest("hex");
await mkdir(out,{recursive:true});
const names=[...(await readFile(join(homedir(),".codex/config.toml"),"utf8")).matchAll(/^\[mcp_servers\.([a-zA-Z0-9_-]+)\]\s*$/gm)].map(m=>m[1]).filter(n=>n!==serverName);
const isolation=[...names.flatMap(n=>["-c","mcp_servers."+n+".enabled=false"]),"--disable","apps","--disable","plugins","--disable","remote_plugin","--disable","skill_search","-c","mcp_servers."+serverName+".url="+JSON.stringify(url),"-c","mcp_servers."+serverName+".enabled=true"];
const model=process.env.VIS_AUTHOR_MODEL||"gpt-6-luna",limit=Number(process.env.VIS_HOST_TIMEOUT||150000);
const child=spawn(process.execPath,["scripts/dev.mjs"],{cwd,env:{...process.env,VISUAL_ENABLE_LOCAL_RENDER:"1",VISUAL_ENABLE_RENDER_WORK:"0"},stdio:["ignore","pipe","pipe"]});child.stderr.resume();
const results=[];
const rpc=async(name,args)=>{const r=await(await fetch(url,{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})})).json();return r.result};
try{
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("startup")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok()}});child.once("exit",bad)});
 const execute=async t=>{
  const dir=join(out,t.id);await mkdir(dir,{recursive:true});
  const prompt="Previous answer: "+t.source+"\nUser: "+t.question+" Before delivering it, please actually render a first draft, look at its pixels, identify a concrete visual weakness, and make one meaningful visual revision. Compare the actual before and after frames at the same step or input state. Preserve the supplied facts, limits and any formula throughout. Then create the chosen final editable work, and briefly report which exact visible defect you addressed and which version you chose. If image feedback is not accessible, say so instead of pretending to review. Use only the connected "+serverName+" MCP server; no shell, files, external services or image generation. You may consult its focused review guide.";
  const events=[];let buf="",err="",timeout=false;const start=Date.now();
  const proc=spawn("codex",["-a","never",...isolation,"exec","-m",model,"-c",'model_reasoning_effort="medium"',"--sandbox","read-only","--ephemeral","--skip-git-repo-check","--json","-o",join(dir,"answer.txt"),"--",prompt],{cwd:dir,stdio:["ignore","pipe","pipe"]});
  const ingest=line=>{try{events.push(JSON.parse(line))}catch{}};
  proc.stdout.on("data",b=>{buf+=b;let i;while((i=buf.indexOf("\n"))>=0){ingest(buf.slice(0,i));buf=buf.slice(i+1);}});
  proc.stderr.on("data",b=>err+=b);
  const exit=await new Promise((ok,bad)=>{const timer=setTimeout(()=>{timeout=true;proc.kill("SIGTERM")},limit);proc.once("error",e=>{clearTimeout(timer);bad(e)});proc.once("close",(code,signal)=>{clearTimeout(timer);ok({code,signal})})});
  if(buf.trim())ingest(buf);
  await writeFile(join(dir,"events.json"),JSON.stringify(events));await writeFile(join(dir,"stderr.log"),err);
  const calls=events.filter(e=>e.type==="item.completed"&&e.item?.type==="mcp_tool_call").map(e=>e.item);
  const args=c=>typeof c.arguments==="string"?JSON.parse(c.arguments):c.arguments;
  const structured=c=>c.result?.structured_content??c.result?.structuredContent;
  const good=c=>c.server===serverName&&c.status==="completed"&&c.result&&!c.result.isError&&!c.result.is_error;
  const row={id:t.id,mode:t.mode,source:t.source,timeout,exit,elapsedMs:Date.now()-start,unexpected:events.filter(e=>e.type==="item.completed"&&["command_execution","web_search"].includes(e.item?.type)).length+calls.filter(c=>c.server!==serverName).length,calls:calls.map((c,i)=>({i,tool:c.tool,section:args(c)?.section,status:c.status,error:c.status==="completed"?null:String(c.result?.content?.[0]?.text??c.error??"").slice(0,500)})),previews:[],comparisons:[],directReviews:[]};
  for(const [i,c] of calls.entries()){
   if(!good(c))continue;
   const direct=c.tool==="explain"&&args(c)?.reviewFrame!==undefined;
   if(!direct&&(c.tool!=="get_visual_guide"||!["preview","compare"].includes(args(c)?.section)))continue;
   const sec=direct?"direct":args(c).section,receipt=direct?structured(c)?.review:structured(c)?.example;
   const ims=c.result.content?.filter(v=>v.type==="image"&&typeof v.data==="string")??[];
   const images=[];
   for(const [j,im] of ims.entries()){
    const b=Buffer.from(im.data,"base64"),sha256=hash(b),expected=sec!=="compare"?receipt?.sha256:receipt?.candidates?.[j]?.receipt?.sha256;
    const file=sec+"-"+i+"-"+j+".png";await writeFile(join(dir,file),b);images.push({file,sha256,verified:sha256===expected});
   }
   const item={i,receipt:receipt??null,images,wireImageBlocks:c.result.content?.filter(v=>v.type==="image").length??0};
   (sec==="direct"?row.directReviews:sec==="preview"?row.previews:row.comparisons).push(item);
   await writeFile(join(dir,sec+"-"+i+"-arguments.json"),JSON.stringify(args(c),null,2));
  }
  const last=calls.map((c,i)=>({c,i})).filter(({c})=>good(c)&&c.tool==="explain").at(-1);
  if(last){
   const finalArgs=args(last.c),{reviewFrame,...modelArgs}=finalArgs,r=await rpc("explain",modelArgs);
   if(r&&!r.isError&&r.structuredContent?.presentation?.mode===t.mode){
    const p=r.structuredContent.presentation,doc=p.document,work=normalizeRender({format:"png",work:portableFromPresentation(p)}).work;
    row.final={i:last.i,workSha256:hash(JSON.stringify(work)),warnings:p.quality.warnings,sceneGroups:doc.elements.filter(e=>e.kind==="sceneGroup").length,art:p.visualReport?.art??null};
    row.content={source:doc.explanation.sources.every(s=>t.source.includes(s.excerpt)),required:t.required.map(q=>({q,ok:doc.elements.some(e=>e.kind==="text"&&e.text.toLowerCase().includes(q.toLowerCase()))||doc.steps.some(s=>s.note?.toLowerCase().includes(q.toLowerCase()))})),states:null};
    if(t.inputs){
     const vars=t.inputs.map(([label,min,max,step,initial])=>p.explorer.variables.find(v=>v.label===label&&v.min===min&&v.max===max&&v.step===step&&v.initial===initial)),f=p.explorer.formulas.find(v=>v.label===t.result);
     let total=0,wrong=0;
     if(vars.every(Boolean)&&f)for(let a=1;a<=4;a++)for(let b=1;b<=5;b++){total++;try{if(project(doc,p.explorer,{[vars[0].id]:a,[vars[1].id]:b}).values[f.id]!==a*b)wrong++;}catch{wrong++;}}
     row.content.states={total,wrong,pass:total===20&&wrong===0};
    }
    row.content.pass=row.content.source&&row.content.required.every(q=>q.ok)&&(!t.inputs||row.content.states.pass);
    await writeFile(join(dir,"final-args.json"),JSON.stringify(finalArgs,null,2));
    // The final creation must match a reviewed alternative, not just any draft.
    for(const fin of row.directReviews){
     if(fin.i!==last.i||fin.receipt?.contentLock!=="matched"||fin.images.length!==1||!fin.images[0].verified||fin.receipt.workSha256!==row.final.workSha256)continue;
     const prior=row.directReviews.find(v=>v.i<fin.i&&v.images.length===1&&v.images[0].verified&&v.receipt?.semanticSha256===fin.receipt.semanticSha256&&v.receipt?.sha256!==fin.receipt.sha256&&v.receipt?.workSha256!==fin.receipt.workSha256&&JSON.stringify(v.receipt.frame)===JSON.stringify(fin.receipt.frame));
     if(prior)row.matched={route:"direct-review",preview:prior.i,comparison:fin.i,selected:"alternative",semanticSha256:fin.receipt.semanticSha256};
    }
    for(const cmp of row.comparisons){
     const q=cmp.receipt,prior=row.previews.find(v=>v.i<cmp.i&&v.receipt?.workSha256===q?.candidates?.[0]?.receipt?.workSha256&&v.images.length===1&&v.images.every(x=>x.verified));
     if(prior&&q?.purpose==="revision"&&q.sameSemanticModel&&q.identicalFrame===false&&cmp.images.length===2&&cmp.images.every(x=>x.verified)&&last.i>cmp.i&&q.candidates[1].receipt.workSha256===row.final.workSha256)row.matched={preview:prior.i,comparison:cmp.i,selected:"alternative",semanticSha256:q.semanticSha256};
    }
   }
  }
  row.loopPass=!!row.matched&&row.content?.pass===true&&row.final.sceneGroups>0&&!row.unexpected&&!timeout&&exit.code===0;
  results.push(row);await writeFile(join(dir,"row.json"),JSON.stringify(row,null,2));
  console.log(t.id,JSON.stringify({loopPass:row.loopPass,timeout,exit:exit.code,previews:row.previews.map(p=>p.images.length),comparisons:row.comparisons.map(p=>p.images.length),directReviews:row.directReviews.map(p=>p.images.length),content:row.content?.pass,matched:row.matched,art:row.final?.sceneGroups,calls:row.calls}));
 };
 const tasks=cases.filter(t=>!process.env.VIS_CASES||process.env.VIS_CASES.split(",").includes(t.id));
 // Two independent sessions at most; do not saturate the local renderer.
 let next=0;await Promise.all(Array.from({length:Math.min(2,tasks.length)},async()=>{while(next<tasks.length){const t=tasks[next++];try{await execute(t)}catch(e){results.push({id:t.id,loopPass:false,error:e.message});console.log("ERROR",t.id,e.message)}}}));
 await writeFile(join(out,"report.json"),JSON.stringify({scope:"Fresh autonomous local Codex sessions. Verified emitted image bytes and chosen work hash; not independent pixel understanding or aesthetic approval.",model,results},null,2));
}finally{child.kill();}

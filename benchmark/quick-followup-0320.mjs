import {spawn,execFileSync} from "node:child_process";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {homedir} from "node:os";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {renderWork} from "../scripts/headless-render.mjs";
const out=resolve(process.argv[2]),cwd=process.cwd(),url="http://127.0.0.1:4182/mcp",serverName="world2_visual_candidate";
await mkdir(out,{recursive:true});
const names=[...(await readFile(join(homedir(),".codex/config.toml"),"utf8")).matchAll(/^\[mcp_servers\.([a-zA-Z0-9_-]+)\]\s*$/gm)].map(m=>m[1]).filter(n=>n!==serverName);
const isolation=[...names.flatMap(n=>["-c","mcp_servers."+n+".enabled=false"]),"--disable","apps","--disable","plugins","--disable","remote_plugin","--disable","skill_search","-c","mcp_servers."+serverName+".url="+JSON.stringify(url),"-c","mcp_servers."+serverName+".enabled=true"];
const cfg=JSON.parse(execFileSync("codex",[...isolation,"mcp","list","--json"],{encoding:"utf8"}));assert.ok(Array.isArray(cfg)&&cfg.some(x=>x.name===serverName&&x.enabled),"Candidate MCP not enabled");
const tasks=[
 {id:"quick-brief",mode:"brief",request:"Previous assistant answer: This is a fictional service report, not actual company performance. Of 20 service requests, 12 were resolved, 5 await customer information, and 3 remain open for technical investigation. Waiting for customer information is not a technical failure. The numbers describe status at one point only, not the duration of the work. No resolution-time data was collected, so response speed cannot be inferred. A manager should distinguish cases waiting on information from technical investigations before deciding what to do next.\nUser follow-up: 帮我把上面的内容快速可视化，让我一眼看懂。"},
 {id:"quick-story",mode:"story",request:"Previous assistant answer: This is an illustrative model of a garden, not measured observations. Rain enters permeable soil. Soil stores some water. Soil can supply plants with water. Rain can also flow into a drain if the soil cannot absorb it. The proportions depend on rainfall and soil conditions. No quantitative measurements are supplied. This describes possible paths rather than a fixed partition or a numerical prediction.\nUser follow-up: 用动态讲解的方式让我看懂上面的过程，最好可以听旁白。"},
 {id:"quick-explorer",mode:"explorer",request:"Previous assistant answer: Consider a simplified fictional water balance. Starting water is 30 L. Addition can range from 0 to 40 L in 1 L increments, initially 10 L. Withdrawal can range from 0 to 20 L in 1 L increments, initially 5 L. Available water = starting water + addition. Remaining water = available water − withdrawal. No leakage is assumed. Capacity is not specified. At the starting settings the remaining amount is 35 L; with no addition and 20 L withdrawal it is 10 L; with 40 L addition and no withdrawal it is 70 L. These are illustrative scenarios, not tank observations.\nUser follow-up: 把上面的内容变成我能自己操作、改变参数并立即看到结果的解释。"}
];
const version=JSON.parse(await readFile("package.json","utf8")).version;
const model=process.env.VIS_AUTHOR_MODEL||"gpt-6-luna",limit=Number(process.env.VIS_HOST_TIMEOUT||95000);
const child=spawn(process.execPath,["scripts/dev.mjs"],{cwd,env:{...process.env,VISUAL_ENABLE_LOCAL_RENDER:"1",VISUAL_ENABLE_RENDER_WORK:"0",CHROME_PATH:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"},stdio:["ignore","pipe","pipe"]});child.stderr.resume();
try{
 await new Promise((ok,bad)=>{const timer=setTimeout(()=>bad(Error("candidate startup timeout")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(timer);ok()}});child.once("exit",bad)});
 const rpc=async(name,args)=>{const r=await(await fetch(url,{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})})).json();return r.result};
 const results=[];
 await Promise.all(tasks.map(async t=>{
 const dir=join(out,t.id);await mkdir(dir,{recursive:true});
 const events=[],errors=[];let buf="",timeout=false;
 const ingest=line=>{try{const e=JSON.parse(line);events.push(e);if(firstSuccessMs===null&&e.type==="item.completed"&&e.item?.type==="mcp_tool_call"&&["explain","create_brief","create_story","create_explorer"].includes(e.item.tool)&&e.item.status==="completed"&&e.item.result&&!e.item.result.isError&&!e.item.result.is_error){let bad=false;try{const c=JSON.parse(e.item.result.content[0].text);bad=!!c.isError}catch{}if(!bad)firstSuccessMs=Math.round(performance.now()-started)}}catch{}};
 const prompt=t.request+"\nUse only the connected "+serverName+" MCP server to create the requested visual. Choose the appropriate tool yourself. Do not use shell, files, HTML, image generation or other services. Preserve the source facts and limitations. Report honestly if creation fails.";
 const started=performance.now();let firstSuccessMs=null;
 const proc=spawn("codex",["-a","never",...isolation,"exec","-m",model,"-c",'model_reasoning_effort="low"',"--sandbox","read-only","--ephemeral","--skip-git-repo-check","--json","-o",join(dir,"answer.txt"),"--",prompt],{cwd:dir,stdio:["ignore","pipe","pipe"]});
 proc.stdout.on("data",b=>{buf+=b;let i;while((i=buf.indexOf("\n"))>=0){ingest(buf.slice(0,i));buf=buf.slice(i+1);}});proc.stderr.on("data",b=>errors.push(String(b)));
 const exit=await new Promise((ok,bad)=>{const timer=setTimeout(()=>{timeout=true;proc.kill("SIGTERM")},limit);proc.once("error",e=>{clearTimeout(timer);bad(e)});proc.once("close",(code,signal)=>{clearTimeout(timer);ok({code,signal})})});if(buf.trim())ingest(buf);
 await writeFile(join(dir,"events.json"),JSON.stringify(events,null,2));await writeFile(join(dir,"stderr.log"),errors.join(""));
 const calls=events.filter(e=>e.type==="item.completed"&&e.item?.type==="mcp_tool_call").map(e=>e.item);
 const unexpected=events.filter(e=>e.type==="item.completed"&&["command_execution","web_search"].includes(e.item?.type)).length+calls.filter(c=>c.server!==serverName).length;
 const successful=calls.filter(c=>c.server===serverName&&["explain","create_"+t.mode].includes(c.tool)&&c.status==="completed"&&c.result&&!c.result.isError&&!c.result.is_error);
 let accepted=null;
 for(const c of successful){try{const args=typeof c.arguments==="string"?JSON.parse(c.arguments):c.arguments;const result=await rpc(c.tool,args);if(result&&!result.isError&&result._meta?.["world2/rendererVersion"]===version&&result.structuredContent?.presentation?.mode===t.mode)accepted={args,result};}catch{}}
 const row={id:t.id,mode:t.mode,request:t.request,firstSuccessMs,elapsedMs:Math.round(performance.now()-started),exit,timeout,unexpected,calls:calls.map(c=>({server:c.server,tool:c.tool,status:c.status,isError:c.result?.isError??c.result?.is_error??false,section:c.arguments?.section,error:c.error??null})),ok:!!accepted&&!unexpected&&exit.code===0};
 if(row.ok){const p=accepted.result.structuredContent.presentation;await writeFile(join(dir,"args.json"),JSON.stringify(accepted.args,null,2));row.warnings=p.quality.warnings;row.elements=p.document.elements.length;row.contentReport=p.contentReport??null;row.explanationModel=!!p.document.explanation;row.ok=row.ok&&row.explanationModel;const work={format:"world2-work-1",mode:p.mode,document:p.document,...(p.story?{story:p.story}:{}),...(p.explorer?{explorer:p.explorer}:{})};
 const frames=p.mode==="brief"?[["main",{}]]:p.mode==="story"?[["start",{time:0}],["end",{time:1000}]]:[["initial",{}],["min",{values:Object.fromEntries(p.explorer.variables.map(v=>[v.id,v.min]))}],["max",{values:Object.fromEntries(p.explorer.variables.map(v=>[v.id,v.max]))}]];
 if(p.mode==="explorer"&&p.document.explanation?.scenario?.checks){frames.splice(0,frames.length,...p.document.explanation.scenario.checks.slice(0,4).map((c,i)=>["case-"+i,{values:c.inputs}]))};if(p.mode==="story"){const {compileSemantic}=await import("../lib/semantic-story.mjs");const timeline=p.story.timeline??(p.story.semantic?compileSemantic(p.story.semantic,p.document,p.story.rate):null);if(timeline){frames[1][1].time=timeline.duration;frames.splice(1,0,["middle",{time:timeline.duration/2}])}else frames.splice(0,frames.length,["start",{step:0}],["end",{step:p.document.steps.length-1}]);}
 row.frames=[];for(const [tag,opts] of frames){try{const image=await renderWork({work,format:"png",...opts},{executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});const b=Buffer.from(image.data,"base64");await writeFile(join(dir,tag+".png"),b);row.frames.push({tag,sha256:createHash("sha256").update(b).digest("hex")})}catch(e){row.frames.push({tag,error:e.message})}}
 }
 results.push(row);await writeFile(join(dir,"row.json"),JSON.stringify(row,null,2));console.log(t.id,JSON.stringify({ok:row.ok,timeout,unexpected,calls:row.calls.length,frames:row.frames?.length??0,exit}));
 }));
 await writeFile(join(out,"report.json"),JSON.stringify({version,scope:"Fresh Codex sessions with preceding answer and natural follow-up. No tool-name guidance, isolated candidate MCP, no shell or substitute. Not public host or human study.",results},null,2));
}finally{child.kill();}

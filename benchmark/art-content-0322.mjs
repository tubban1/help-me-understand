import {cases} from "./art-content-cases-0322.mjs";
import {project} from "../lib/presentation.mjs";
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
const tasks=cases.filter(t=>!process.env.VIS_CASES||process.env.VIS_CASES.split(",").includes(t.id)).map(t=>({...t,request:"Previous assistant answer: "+t.source+"\nUser follow-up: "+t.followup}));
const version=JSON.parse(await readFile("package.json","utf8")).version;
const model=process.env.VIS_AUTHOR_MODEL||"gpt-6-luna",limit=Number(process.env.VIS_HOST_TIMEOUT||95000);
const child=spawn(process.execPath,["scripts/dev.mjs"],{cwd,env:{...process.env,VISUAL_ENABLE_LOCAL_RENDER:"1",VISUAL_ENABLE_RENDER_WORK:"0",CHROME_PATH:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"},stdio:["ignore","pipe","pipe"]});child.stderr.resume();
try{
 await new Promise((ok,bad)=>{const timer=setTimeout(()=>bad(Error("candidate startup timeout")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(timer);ok()}});child.once("exit",bad)});
 const rpc=async(name,args)=>{const r=await(await fetch(url,{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})})).json();return r.result};
 const results=[];
 const execute=async t=>{
 const dir=join(out,t.id);await mkdir(dir,{recursive:true});
 const events=[],errors=[];let buf="",timeout=false;
 const ingest=line=>{try{const e=JSON.parse(line);events.push(e);if(firstSuccessMs===null&&e.type==="item.completed"&&e.item?.type==="mcp_tool_call"&&["explain","create_brief","create_story","create_explorer"].includes(e.item.tool)&&e.item.status==="completed"&&e.item.result&&!e.item.result.isError&&!e.item.result.is_error){let bad=false;try{const c=JSON.parse(e.item.result.content[0].text);bad=!!c.isError}catch{}if(!bad)firstSuccessMs=Math.round(performance.now()-started)}}catch{}};
 const prompt=t.request+"\nUse only the connected "+serverName+" MCP server to create the requested visual. Choose the appropriate tool yourself. Do not use shell, files, HTML, image generation or other services. Preserve the source facts and limitations. Report honestly if creation fails.";
 const started=performance.now();let firstSuccessMs=null;
 const proc=spawn("codex",["-a","never",...isolation,"exec","-m",model,"-c",'model_reasoning_effort="medium"',"--sandbox","read-only","--ephemeral","--skip-git-repo-check","--json","-o",join(dir,"answer.txt"),"--",prompt],{cwd:dir,stdio:["ignore","pipe","pipe"]});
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
 if(p.mode==="explorer"&&p.document.explanation?.scenario?.checks){frames.splice(0,frames.length,...p.document.explanation.scenario.checks.slice(0,4).map((c,i)=>["case-"+i,{values:c.inputs}]))};if(p.mode==="story"){const {compileSemantic}=await import("../lib/semantic-story.mjs");const timeline=p.story.timeline??(p.story.semantic?compileSemantic(p.story.semantic,p.document,p.story.rate):null);if(timeline){frames.splice(0,frames.length,...timeline.cues.map((time,i)=>["scene-"+i,{time:Math.min(timeline.duration,time+Math.min(1.5,((timeline.cues[i+1]??timeline.duration)-time)*.75))}]))}else frames.splice(0,frames.length,["start",{step:0}],["end",{step:p.document.steps.length-1}]);}
 row.oracle={sourceExcerpts:p.document.explanation?.sources.every(v=>t.source.includes(v.excerpt))??false,required:t.required.map(phrase=>({phrase,found:p.document.elements.some(e=>e.kind==="text"&&e.text.toLowerCase().includes(phrase.toLowerCase()))||p.document.steps.some(s=>s.note?.toLowerCase().includes(phrase.toLowerCase()))}))};
 if(t.metrics?.length){const vals=p.document.elements.flatMap(e=>e.kind==="chart"?e.data.map(x=>x.value):e.kind==="text"?[...e.text.matchAll(/\d+/g)].map(m=>Number(m[0])):[]);row.oracle.metrics=t.metrics.map(value=>({value,found:vals.includes(value)}));}
 if(t.relations)row.oracle.relations=t.relations.map(phrase=>({phrase,found:p.document.steps.some(s=>s.note?.toLowerCase().includes(phrase.toLowerCase()))}));
 if(t.inputs){const m=p.explorer,vs=t.inputs.map(([label,min,max,step,initial])=>m.variables.find(v=>v.label.toLowerCase()===label.toLowerCase()&&v.min===min&&v.max===max&&v.step===step&&v.initial===initial)),f=m.formulas.find(f=>f.label.toLowerCase()===t.result.toLowerCase());row.oracle.model=!!(vs.every(Boolean)&&f);
 if(row.oracle.model){let n=0,bad=0;for(let a=vs[0].min;a<=vs[0].max;a+=vs[0].step)for(let b=vs[1].min;b<=vs[1].max;b+=vs[1].step){n++;try{const q=project(p.document,m,{[vs[0].id]:a,[vs[1].id]:b});if(Math.abs(q.values[f.id]-t.oracle(a,b))>1e-8||q.values[f.id]===null)bad++;}catch{bad++}}row.oracle.states=n;row.oracle.wrong=bad;}
 row.equationReport=p.equationReport??null;}
 row.visualReport=p.visualReport??null;
 row.artEvidence={sceneGroups:p.document.elements.filter(e=>e.kind==="sceneGroup").length,vectorParts:p.document.elements.filter(e=>e.kind==="sceneGroup").reduce((n,e)=>n+e.parts.filter(q=>q.kind==="vector").length,0),authoredPalette:!!p.document.explanation?.art,response:p.document.elements.some(e=>e.chart==="response"),storyBeats:p.document.explanation?.beats?.length??0};row.visualStructure=p.document.elements.filter(e=>["chart","engine","path","vector","units","repeat","sceneGroup","dataArt","function"].includes(e.kind)).map(e=>({id:e.id,kind:e.kind,chart:e.chart,arrow:e.arrow}));
 row.oracle.pass=row.oracle.sourceExcerpts&&row.oracle.required.every(v=>v.found)&&(row.oracle.metrics??[]).every(v=>v.found)&&(row.oracle.relations??[]).every(v=>v.found)&&(!t.inputs||row.oracle.model&&row.oracle.wrong===0);
 row.frames=[];for(const [tag,opts] of (p.mode==="story"?frames:frames.slice(0,2))){try{const image=await renderWork({work,format:"png",...opts},{executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});const b=Buffer.from(image.data,"base64");await writeFile(join(dir,tag+".png"),b);row.frames.push({tag,sha256:createHash("sha256").update(b).digest("hex")})}catch(e){row.frames.push({tag,error:e.message})}}
 }
 results.push(row);await writeFile(join(dir,"row.json"),JSON.stringify(row,null,2));console.log(t.id,JSON.stringify({ok:row.ok,timeout,unexpected,calls:row.calls.length,art:row.artEvidence,oracle:row.oracle?.pass??false,ms:row.firstSuccessMs,frames:row.frames?.length??0,exit}));
 };
 let next=0;const workers=Array.from({length:Math.min(3,tasks.length)},async()=>{while(next<tasks.length){const t=tasks[next++];try{await execute(t)}catch(e){const row={id:t.id,mode:t.mode,ok:false,error:e.message};results.push(row);console.log("HARNESS_ERROR",t.id,e.message)}}});await Promise.all(workers);
 await writeFile(join(out,"report.json"),JSON.stringify({version,scope:"Six art-and-content tasks (five new source passages, one targeted branching retest), fresh isolated Codex sessions, original art requested by natural language; separate structural art indicators and content oracle, not aesthetic or human-comprehension proof.",results},null,2));
}finally{child.kill();}

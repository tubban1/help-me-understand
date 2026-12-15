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
 {id:"new-brief",mode:"brief",request:"Turn the following fictional operational report into a visual brief for a nontechnical manager. There were 20 service requests. 12 were resolved, 5 await customer information, and 3 remain open for technical investigation. Waiting for information is not a technical failure. The report contains no resolution-time data. Show the important distinction and exact counts; do not infer response speed."},
 {id:"new-story",mode:"story",request:"Make a short visual explanation for a learner using only this illustrative process: rain falling onto a permeable garden can infiltrate soil; water not absorbed may run toward a drain. The amount depends on soil and rainfall. Do not invent percentages. Reveal the two distinct paths and make clear that neither quantity is given."},
 {id:"new-explorer",mode:"explorer",request:"Create an interactive visual explanation using this illustrative model: a tank starts with 30 litres of water; a user can adjust addition from 0 to 40 litres and withdrawal from 0 to 20 litres in whole litres. Start with addition 10 and withdrawal 5. Remaining water = 30 + addition - withdrawal. Assume no leaks, and do not invent capacity. Show current inputs and remaining amount, with useful actual visual feedback."}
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
 const ingest=line=>{try{events.push(JSON.parse(line))}catch{}};
 const prompt=t.request+"\nUse ONLY the explicitly connected "+serverName+" MCP server. Discover its current authoring-kit, preflight the original draft and call its matching create tool. If a call fails, use the actual diagnostic to correct the same work. No image generation, no local SVG/HTML, no shell or file actions, no other MCPs. Report truthfully whether the MCP created the work. Do not provide a substitute. Use creative/content to preserve essential source facts and link them to the visible composition; include the content contract inside the root. Do not substitute a wall of text. Keep the number of marks and calls reasonable.";
 const proc=spawn("codex",["-a","never",...isolation,"exec","-m",model,"-c",'model_reasoning_effort="low"',"--sandbox","read-only","--ephemeral","--skip-git-repo-check","--json","-o",join(dir,"answer.txt"),"--",prompt],{cwd:dir,stdio:["ignore","pipe","pipe"]});
 proc.stdout.on("data",b=>{buf+=b;let i;while((i=buf.indexOf("\n"))>=0){ingest(buf.slice(0,i));buf=buf.slice(i+1);}});proc.stderr.on("data",b=>errors.push(String(b)));
 const exit=await new Promise((ok,bad)=>{const timer=setTimeout(()=>{timeout=true;proc.kill("SIGTERM")},limit);proc.once("error",e=>{clearTimeout(timer);bad(e)});proc.once("close",(code,signal)=>{clearTimeout(timer);ok({code,signal})})});if(buf.trim())ingest(buf);
 await writeFile(join(dir,"events.json"),JSON.stringify(events,null,2));await writeFile(join(dir,"stderr.log"),errors.join(""));
 const calls=events.filter(e=>e.type==="item.completed"&&e.item?.type==="mcp_tool_call").map(e=>e.item);
 const unexpected=events.filter(e=>e.type==="item.completed"&&["command_execution","web_search"].includes(e.item?.type)).length+calls.filter(c=>c.server!==serverName).length;
 const successful=calls.filter(c=>c.server===serverName&&c.tool==="create_"+t.mode&&c.status==="completed"&&c.result&&!c.result.isError&&!c.result.is_error);
 let accepted=null;
 for(const c of successful){try{const args=typeof c.arguments==="string"?JSON.parse(c.arguments):c.arguments;const result=await rpc(c.tool,args);if(result&&!result.isError&&result._meta?.["world2/rendererVersion"]===version)accepted={args,result};}catch{}}
 const row={id:t.id,mode:t.mode,request:t.request,exit,timeout,unexpected,calls:calls.map(c=>({server:c.server,tool:c.tool,status:c.status,isError:c.result?.isError??c.result?.is_error??false,section:c.arguments?.section,error:c.error??null})),ok:!!accepted&&!unexpected&&exit.code===0};
 if(row.ok){const p=accepted.result.structuredContent.presentation;await writeFile(join(dir,"args.json"),JSON.stringify(accepted.args,null,2));row.warnings=p.quality.warnings;row.elements=p.document.elements.length;row.contentReport=p.contentReport??null;row.contentContract=!!p.document.content;row.ok=row.ok&&row.contentContract;const work={format:"world2-work-1",mode:p.mode,document:p.document,...(p.story?{story:p.story}:{}),...(p.explorer?{explorer:p.explorer}:{})};
 const frames=p.mode==="brief"?[["main",{}]]:p.mode==="story"?[["start",{time:0}],["end",{time:1000}]]:[["initial",{}],["min",{values:Object.fromEntries(p.explorer.variables.map(v=>[v.id,v.min]))}],["max",{values:Object.fromEntries(p.explorer.variables.map(v=>[v.id,v.max]))}]];
 if(p.mode==="explorer"&&p.document.content?.cases){frames.splice(0,frames.length,...p.document.content.cases.slice(0,4).map((c,i)=>["case-"+i,{values:c.inputs}]))};if(p.mode==="story"){const {compileSemantic}=await import("../lib/semantic-story.mjs");const timeline=p.story.timeline??(p.story.semantic?compileSemantic(p.story.semantic,p.document,p.story.rate):null);if(timeline){frames[1][1].time=timeline.duration;frames.splice(1,0,["middle",{time:timeline.duration/2}])}else frames.pop();}
 row.frames=[];for(const [tag,opts] of frames){try{const image=await renderWork({work,format:"png",...opts},{executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});const b=Buffer.from(image.data,"base64");await writeFile(join(dir,tag+".png"),b);row.frames.push({tag,sha256:createHash("sha256").update(b).digest("hex")})}catch(e){row.frames.push({tag,error:e.message})}}
 }
 results.push(row);await writeFile(join(dir,"row.json"),JSON.stringify(row,null,2));console.log(t.id,JSON.stringify({ok:row.ok,timeout,unexpected,calls:row.calls.length,frames:row.frames?.length??0,exit}));
 }));
 await writeFile(join(out,"report.json"),JSON.stringify({version,scope:"Fresh independent Codex CLI sessions; three unseen content tasks with explicit content-contract instruction; not public ChatGPT host or comprehension study.",results},null,2));
}finally{child.kill();}

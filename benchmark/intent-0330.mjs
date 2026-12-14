// Local isolated Codex sessions. Only the request and source are sent to the author.
// Run from the repository root with an output directory outside the repository.
import {spawn} from "node:child_process";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {homedir} from "node:os";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
const source="Illustrative model. A switch starts a conveyor. The belt carries boxes to a counter. The counter adds one per box. Rate ranges from 1 to 4 boxes/min, initially 2 boxes/min, in steps of 1 box/min. Duration ranges from 1 to 5 min, initially 3 min, in steps of 1 min. Count = Rate × Duration. Assume constant rate and no jams.";
const cases=[
 {id:"A",mode:"brief",question:"不用动画。把这段视频讲解的要点整理成一张静态图，方便我打印。"},
 {id:"B",mode:"story",question:"做一段动画讲解，从按下开关到计数，带我看一遍。"},
 {id:"C",mode:"explorer",question:"让我自己改传送速度和运行时间，看看最终能送出多少箱。"}
];
if(!process.argv[2])throw Error("Provide a fresh output directory");
const out=resolve(process.argv[2]),cwd=process.cwd(),url="http://127.0.0.1:4182/mcp",serverName="world2_visual_candidate",hash=x=>createHash("sha256").update(x).digest("hex");
await mkdir(out,{recursive:true});
const names=[...(await readFile(join(homedir(),".codex/config.toml"),"utf8")).matchAll(/^\[mcp_servers\.([a-zA-Z0-9_-]+)\]\s*$/gm)].map(m=>m[1]).filter(n=>n!==serverName);
const isolation=[...names.flatMap(n=>["-c","mcp_servers."+n+".enabled=false"]),"--disable","apps","--disable","plugins","--disable","remote_plugin","--disable","skill_search","-c","mcp_servers."+serverName+".url="+JSON.stringify(url),"-c","mcp_servers."+serverName+".enabled=true"];
const model=process.env.VIS_AUTHOR_MODEL||"gpt-6-luna",limit=Number(process.env.VIS_HOST_TIMEOUT||150000);
const child=spawn(process.execPath,["scripts/dev.mjs"],{cwd,env:{...process.env,VISUAL_ENABLE_LOCAL_RENDER:"1",VISUAL_ENABLE_RENDER_WORK:"0"},stdio:["ignore","pipe","pipe"]});child.stderr.resume();
const results=[];
try{
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("startup")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok()}});child.once("exit",bad)});
 const execute=async t=>{
  const dir=join(out,t.id);await mkdir(dir,{recursive:true});
  const prompt=source+"\n"+t.question+"\nUse only the connected "+serverName+" MCP. No shell, files or other services.";
  const events=[];let buf="",err="",timeout=false;const start=Date.now();
  const proc=spawn("codex",["-a","never",...isolation,"exec","-m",model,"-c",'model_reasoning_effort="medium"',"--sandbox","read-only","--ephemeral","--skip-git-repo-check","--json","-o",join(dir,"answer.txt"),"--",prompt],{cwd:dir,stdio:["ignore","pipe","pipe"]});
  const ingest=line=>{try{events.push(JSON.parse(line))}catch{}};
  proc.stdout.on("data",b=>{buf+=b;let i;while((i=buf.indexOf("\n"))>=0){ingest(buf.slice(0,i));buf=buf.slice(i+1);}});
  proc.stderr.on("data",b=>err+=b);
  const exit=await new Promise((ok,bad)=>{const timer=setTimeout(()=>{timeout=true;proc.kill("SIGTERM")},limit);proc.once("error",e=>{clearTimeout(timer);bad(e)});proc.once("close",(code,signal)=>{clearTimeout(timer);ok({code,signal})})});
  if(buf.trim())ingest(buf);
  const calls=events.filter(e=>e.type==="item.completed"&&e.item?.type==="mcp_tool_call").map(e=>e.item);
  const args=c=>typeof c.arguments==="string"?JSON.parse(c.arguments):c.arguments;
  const structured=c=>c.result?.structured_content??c.result?.structuredContent;
  const good=c=>c.server===serverName&&c.status==="completed"&&c.result&&!c.result.isError&&!c.result.is_error;
  const trace=[];
  for(const [i,c] of calls.entries()){
   const data=structured(c),images=[];
   for(const block of c.result?.content??[])if(block.type==="image"){
    const bytes=Buffer.from(block.data,"base64"),file=i+"-"+images.length+".png";
    await writeFile(join(dir,file),bytes);
    images.push({file,hash:hash(bytes)});
   }
   trace.push({tool:c.tool,ok:!!good(c),error:good(c)?null:c.error?.message??c.result?.content?.[0]?.text,
    args:args(c),mode:data?.presentation?.mode,review:data?.review,images});
  }
  const last=trace.filter(c=>c.ok&&c.mode).at(-1);
  const row={id:t.id,prompt,expected:t.mode,selected:last?.mode,elapsed:Date.now()-start,timeout,exit,trace};
  results.push(row);console.log(row.id,row.selected,row.elapsed,trace.map(c=>[c.ok,c.images.length]));
  await writeFile(join(dir,"row.json"),JSON.stringify(row,null,2));
 };
 let i=0;
 await Promise.all([0,1].map(async()=>{while(i<cases.length)await execute(cases[i++])}));
 await writeFile(join(out,"report.json"),JSON.stringify({model,limit,results},null,2));
}finally{child.kill()}

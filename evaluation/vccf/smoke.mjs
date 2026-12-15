import {mkdir, writeFile} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {resolve, join} from "node:path";
import {captureFixture, verifyBundle} from "./adapter.mjs";
import {chartFixtureArgs} from "../../test/fixtures/public-chart-decision.mjs";
import {compositionDemo} from "../../lib/composition.mjs";
import {exampleExplorer} from "../../lib/presentation.mjs";
import {timelineFixture} from "../../test/fixtures/timeline.mjs";
import {renderWork} from "../../scripts/headless-render.mjs";
const out=process.argv[2];
if(!out)throw Error("Specify a new output directory");
await mkdir(resolve(out),{recursive:false,mode:0o700});
const commit=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
const sut={product:"Help Me Understand",commit,version:"0.30.7",runtime:process.version,environment:"local fixture / existing headless export",model:null};
const base="http://127.0.0.1:4182/mcp";
async function rpc(name,args){
 const r=await fetch(base,{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream","MCP-Protocol-Version":"2025-06-18"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}}),signal:AbortSignal.timeout(30000)});
 const j=await r.json();if(!r.ok||j.error)throw Error("MCP "+r.status+" "+JSON.stringify(j.error??{}).slice(0,200));return j.result;
}
const specs=[
 {runId:"fixture-step-story",tool:"create_story",args:{document:compositionDemo,story:{voice:"silent",autoAdvance:false}},samples:[{id:"step0",step:0},{id:"step1",step:1},{id:"step2",step:2}]},
 {runId:"fixture-brief",tool:"create_brief",args:{document:compositionDemo},samples:[{id:"initial"}]},
 {runId:"fixture-story",tool:"create_story",args:timelineFixture,samples:[{id:"t0",time:0},{id:"t4",time:4}]},
 {runId:"fixture-explorer",tool:"create_explorer",args:exampleExplorer,samples:[{id:"initial"},{id:"changed",values:{r:120,c:60}}]}
];
const rows=[];
for(const spec of specs){
 const m=await captureFixture({...spec,args:chartFixtureArgs(spec.tool,spec.args),out,sut,call:rpc,render:raw=>renderWork(raw,{executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})});
 rows.push({...await verifyBundle(join(out,spec.runId)),samples:m.observations.samples,errors:m.observations.errors});console.log(JSON.stringify(rows.at(-1)));
}
await writeFile(join(out,"summary.json"),JSON.stringify({scope:"synthetic fixture engineering smoke only; no model or capability scores",rows},null,2));
if(rows.some(r=>r.status!=="RECORDED"))process.exitCode=1;

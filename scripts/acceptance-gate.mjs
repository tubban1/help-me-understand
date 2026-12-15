// Single fail-closed gate. --all-browser explicitly selects every checked-in browser script.
import {spawnSync} from "node:child_process";
import {readdirSync,mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {chromium} from "playwright-core";
const all=process.argv.includes("--all-browser"),out=resolve(process.env.VIS_GATE_OUT||".gate-evidence");
mkdirSync(out,{recursive:true});
const chrome=process.env.CHROME_PATH||chromium.executablePath(),version=spawnSync(chrome,["--version"],{encoding:"utf8",timeout:10000});
if(version.status!==0)throw Error("Pinned Chrome executable unavailable; set CHROME_PATH or install locked Playwright Chromium");
if(process.env.VIS_EXPECT_CHROME&&!version.stdout.includes(process.env.VIS_EXPECT_CHROME))throw Error("Unexpected Chrome version");
const tests=readdirSync("test").sort(),protocol=tests.filter(n=>/^protocol.*\.mjs$/.test(n)),browser=all?tests.filter(n=>n.endsWith("-browser.mjs")||n==="browser.mjs"):["foundation-browser.mjs","headless-mcp-browser.mjs"];
const fullJobs=[["build",["scripts/build.mjs"]],["unit",["--test",...tests.filter(n=>n.endsWith(".test.mjs")).map(n=>"test/"+n)]],...protocol.map(n=>[n,["test/"+n]]),...browser.map(n=>[n,["test/"+n]])];
const shardCount=Number(process.env.VIS_GATE_SHARD_COUNT||1),shardIndex=Number(process.env.VIS_GATE_SHARD_INDEX||0);if(!Number.isInteger(shardCount)||shardCount<1||shardCount>12||!Number.isInteger(shardIndex)||shardIndex<0||shardIndex>=shardCount)throw Error("Invalid gate shard");
const jobs=fullJobs.filter(([id],i)=>id==="build"||(i-1)%shardCount===shardIndex);
const report={shardCount,shardIndex,scope:all?"all checked-in browser scripts":"targeted foundation browser subset",chrome:version.stdout.trim(),node:process.version,rows:[]};
for(const [id,args] of jobs){const started=Date.now();const artifacts=resolve(out,"artifacts",id);mkdirSync(artifacts,{recursive:true});const p=spawnSync(process.execPath,args,{stdio:"pipe",encoding:"utf8",timeout:20*60*1000,maxBuffer:32*1024*1024,env:{...process.env,CHROME_PATH:chrome,VIS_OUT:artifacts,VIS_EVIDENCE_DIR:artifacts}});writeFileSync(resolve(out,id+".log"),(p.stdout??"")+"\n"+(p.stderr??"")+"\n"+(p.error?.message??""));report.rows.push({id,status:p.status===0?"PASS":"FAIL",exitCode:p.status,elapsedMs:Date.now()-started});writeFileSync(resolve(out,"report.json"),JSON.stringify(report,null,2));console.log(id,report.rows.at(-1).status);}

// A red check still fails the gate; do not hide later failures behind the first one.
if(report.rows.some(row=>row.status!=="PASS")||report.rows.length!==jobs.length)process.exitCode=1;

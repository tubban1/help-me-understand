import assert from "node:assert/strict";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createServer} from "../lib/server.mjs";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {renderWork} from "../scripts/headless-render.mjs";
const board=JSON.parse(await readFile(new URL("./fixtures/spatial-revision-0301.json",import.meta.url)));
const revisions=[
 {id:"rear",scope:"decorative",purpose:"Lift rear form and reduce its visual prominence",set:{box:[242,119,480,303],color:"#734129",light:{angle:160,elevation:32,roughness:.42,metalness:.62,relief:.58}}},
 {id:"fold",scope:"decorative",purpose:"Lift front form, strengthen directional metal light",set:{box:[287,92,436,332],highlight:"#F7D9A3",shadow:"#422019",light:{angle:-65,elevation:35,roughness:.18,metalness:.88,relief:.75},gloss:.95}},
 {id:"edge",scope:"decorative",purpose:"Match raised front contour exactly",set:{box:[287,92,436,332],opacity:.82,strokeWidth:2.5}},
];
const out=process.env.VIS_OUT||"/tmp/w2v-spatial-revision-0301";await mkdir(out,{recursive:true});
const [a,b]=InMemoryTransport.createLinkedPair(),s=createServer({renderArtifact:r=>renderWork(r,{executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})}),c=new Client({name:"spatial-revision-test",version:"1"});
await s.connect(a);await c.connect(b);
try{
 assert.deepEqual((await c.listTools()).tools.map(t=>t.name).sort(),["create_brief","create_explorer","create_story","explain","get_visual_guide"]);
 const rows=[],docs=[];
 for(const [stage,input] of [["before",board],["after",{...board,revisions}]]){
  const draft={mode:"brief",artboard:input};
  const call=async section=>{const r=await c.callTool({name:"get_visual_guide",arguments:{topic:"creative",section,draft}});assert.ok(!r.isError,JSON.stringify(r));return r;};
  const p=(await call("preflight")).structuredContent.example;assert.ok(p.ok,JSON.stringify(p));
  const result=await c.callTool({name:"create_brief",arguments:{artboard:input}});assert.ok(!result.isError,JSON.stringify(result));assert.equal(result._meta["world2/rendererVersion"],"0.32.8");docs.push(result.structuredContent.presentation.document);
  const result2=await call("preview"),receipt=result2.structuredContent.example,data=Buffer.from(result2.content.find(c=>c.type==="image").data,"base64");assert.equal(receipt.sha256,createHash("sha256").update(data).digest("hex"));
  await writeFile(out+"/"+stage+".png",data);await writeFile(out+"/"+stage+".json",JSON.stringify({input,preflight:p,receipt},null,2));rows.push({stage,...receipt});
 }
 const [before,after]=docs,changed=before.elements.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(after.elements[i])).map(x=>x.id);
 assert.deepEqual(changed.sort(),revisions.map(x=>x.id).sort());assert.deepEqual(before.elements.map(e=>[e.id,e.label,e.text,e.refs]),after.elements.map(e=>[e.id,e.label,e.text,e.refs]));
 assert.notEqual(rows[0].sha256,rows[1].sha256);assert.deepEqual(before.datasets,after.datasets);assert.deepEqual(before.sources,after.sources);
 const report={version:"0.32.8",scope:"Developer-authored static decorative revision; no independent aesthetic approval",changed,unchanged:before.elements.length-changed.length,rows};
 await writeFile(out+"/report.json",JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await c.close();await s.close();}

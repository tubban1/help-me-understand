import test from "node:test";
import assert from "node:assert/strict";
import {attachNamedDetails} from "../lib/motion-repair.mjs";
import {arrivalStudy} from "../benchmark/arrival-study.mjs";
import {explanationFeedback} from "../lib/explanation-feedback.mjs";
import {prepare,evaluate} from "../lib/presentation.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
import {compileExplanation} from "../lib/explain.mjs";
import {createHash} from "node:crypto";

function inset(){
 const r=arrivalStudy(),s=r.illustrations[0];
 s.parts.push({id:"box-seal",kind:"rect",box:[22,32,2,3],fill:"#88AB99"});
 return r;
}
test("Named insets follow on departure without altering input or unrelated objects",()=>{
 const a=inset(),before=structuredClone(a);
 assert.deepEqual(attachNamedDetails(a).follow,{"box-seal":"box"});
 assert.deepEqual(a,before);
 const m=lowerExplanationArt(attachNamedDetails(a));
 assert.deepEqual(m.travel["box-seal"],[[47,32],[75,32]]);
 for(const edit of [r=>r.follow={},r=>r.illustrations[0].parts.at(-1).role="environment",r=>r.illustrations[0].parts.at(-1).id="seal",
  r=>r.illustrations[0].parts.at(-1).box[0]=1,r=>r.illustrations[0].callouts=[{part:"box-seal"}],
  r=>r.travel["box-seal"]=[[20,20],[21,21]]]){
  const raw=inset();edit(raw);assert.equal(attachNamedDetails(raw),raw);
 }
});
test("Limited capture retains the outcome and sorts available receipts with their images",async()=>{
 const {mode,...args}=compileExplanation(lowerExplanationArt(arrivalStudy()),{evaluate});
 const p=prepare(mode,args),visits=[];
 const renderer=async req=>{
  visits.push(req.step);
  if(visits.length===3)throw Error("budget exhausted");
  const data=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=","base64");
  return {observedState:{step:req.step,time:null,values:{},visibleElementIds:req.work.document.steps[req.step].show,labels:{},narration:null},format:"png",mimeType:"image/png",bytes:data.length,data:data.toString("base64"),sha256:createHash("sha256").update(data).digest("hex")};
 };
 renderer.autoPreview=true;
 const {review,images}=await explanationFeedback(p,undefined,renderer);
 assert.deepEqual(visits,[2,0,1]);assert.equal(review.status,"partial");
 assert.deepEqual(review.frames.map(r=>r.frame.step),[0,2]);assert.equal(images.length,2);
});

test("Display names agree across packages with the canonical product ID",async()=>{
 const {readFile}=await import("node:fs/promises");
 const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),"utf8"));
 const main=await read("../plugin.json"),compat=await read("../.codex-plugin/plugin.json");
 assert.equal(main.name,"help-me-understand");
 assert.equal(main.name,compat.name);
 assert.equal(main.extensions["com.openai"].interface.displayName,"Help Me Understand");
 assert.equal(compat.interface.displayName,"Help Me Understand");
});

test("MCP discloses inferred routes and an explicit override leaves stationary details alone",async()=>{
 const {Client}=await import("@modelcontextprotocol/sdk/client/index.js");
 const {InMemoryTransport}=await import("@modelcontextprotocol/sdk/inMemory.js");
 const {createServer}=await import("../lib/server.mjs");
 const [a,b]=InMemoryTransport.createLinkedPair(),server=createServer(),client=new Client({name:"check",version:"1"});
 try{
  await server.connect(a);await client.connect(b);
  const call=async arg=>{
   const r=await client.callTool({name:"explain",arguments:arg});
   assert.ok(!r.isError,r.content[0].text);
   return r.structuredContent;
  };
  const auto=await call(inset()),manual=await call({...inset(),follow:{}});
  assert.deepEqual(auto.checks.engineRepair.follow,{"box-seal":"box"});
  assert.ok(auto.presentation.document.explanation.travel["box-seal"]);
  assert.equal(manual.checks.engineRepair,undefined);
  assert.equal(manual.presentation.document.explanation.travel["box-seal"],undefined);
  assert.ok(manual.checks.findings.some(f=>f.code==="detached-detail"));
  assert.deepEqual(auto.presentation.document.explanation.facts,manual.presentation.document.explanation.facts);
 }finally{await client.close();await server.close()}
});

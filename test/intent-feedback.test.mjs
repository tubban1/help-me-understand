import test from "node:test";
import assert from "node:assert/strict";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {createServer} from "../lib/server.mjs";
import {sampleStates} from "../lib/explanation-feedback.mjs";
import {placementFilter} from "./fixtures/placement-filter.mjs";
import {authoredStory,responseExplorer} from "./fixtures/explanation-art.mjs";
import {compileExplanation} from "../lib/explain.mjs";
import {lowerExplanationArt} from "../lib/explanation-art.mjs";
import {prepare,evaluate} from "../lib/presentation.mjs";

const make=a=>{
 const {mode,...args}=compileExplanation(lowerExplanationArt(a),{evaluate});
 return prepare(mode,args);
};
test("59 valid callout positions stay in the local path domain; invalid boxes still fail",()=>{
 const input=structuredClone(placementFilter);
 const scene=input.illustrations[0];
 scene.callouts=scene.callouts.slice(0,1);
 for(let x=0;x<=58;x++){
  scene.callouts[0].box[0]=x;
  const mark=make(input).document.elements.find(e=>e.id.endsWith("_leader_0"));
  assert.ok(mark.points.flat().every(n=>n>=0&&n<=100));
 }
 scene.callouts[0].box[0]=59;
 assert.throws(()=>make(input));
});

test("MCP accepts one intent, preserves legacy mapping, does not classify quoted topics",async()=>{
 const [a,b]=InMemoryTransport.createLinkedPair(),server=createServer(),client=new Client({name:"intent",version:"1"});
 await server.connect(a);await client.connect(b);
 try{
  const run=args=>client.callTool({name:"explain",arguments:args});
  for(const [input,mode] of [[placementFilter,"brief"],[authoredStory,"story"],[responseExplorer,"explorer"]]){
   const {goal,...rest}=input;
   for(const req of [input,rest,{...rest,mode}]){
    const result=await run(req);
    assert.equal(result.structuredContent?.presentation.mode,mode,result.content[0].text);
   }
  }
  const staticResult=await run({...placementFilter,question:"视频讲解：不用动画，请整理为静态图",goal:"process",mode:"brief"});
  assert.equal(staticResult.structuredContent.presentation.mode,"brief");
  for(const req of [{...responseExplorer,mode:"brief"},{...placementFilter,mode:"story"},{...responseExplorer,goal:undefined,beats:["a","b"]}]){
   assert.ok((await run(req)).isError);
  }
 }finally{await client.close()}
});

test("sampling covers illustrated motion and bounded scenario endpoints",()=>{
 assert.deepEqual(sampleStates(make(authoredStory)),[{step:0},{step:1},{step:2}]);
 assert.deepEqual(sampleStates(make(responseExplorer)).map(f=>f.values),[{length:3,width:2},{length:1,width:1},{length:5,width:5}]);
 assert.deepEqual(sampleStates(make(placementFilter)),[{}]);
});

test("renderer must opt in; automatic failure keeps the work and discloses no review",async()=>{
 for(const autoPreview of [false,true]){
  let calls=0;
  const renderArtifact=Object.assign(async()=>{calls++;throw Error("private renderer detail")},{autoPreview});
  const [a,b]=InMemoryTransport.createLinkedPair(),server=createServer({renderArtifact}),client=new Client({name:"auto",version:"1"});
  await server.connect(a);await client.connect(b);
  try{
   const r=await client.callTool({name:"explain",arguments:placementFilter});
   assert.equal(r.structuredContent.presentation.mode,"brief");
   assert.equal(calls,Number(autoPreview));
   assert.equal(r.structuredContent.review?.status,autoPreview?"unavailable":undefined);
   assert.ok(!JSON.stringify(r).includes("private renderer detail"));
  }finally{await client.close()}
 }
});

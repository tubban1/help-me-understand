import test from "node:test";
import assert from "node:assert/strict";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {createServer} from "../lib/server.mjs";
import {authoredStory,responseExplorer} from "./fixtures/explanation-art.mjs";

test("Public explanation inventory is compact; full illustration and scenario runtime validation survives",async()=>{
 const client=new Client({name:"wire-test",version:"1"});const [a,b]=InMemoryTransport.createLinkedPair();const server=createServer();await server.connect(a);await client.connect(b);
 try {
  const {tools}=await client.listTools(),t=tools.find(t=>t.name==="explain");
  assert.ok(t,"explain present");assert.ok(Buffer.byteLength(JSON.stringify(t.inputSchema))<12500,"compact explanation schema");
  const scan=o=>{if(!o||typeof o!=="object")return;assert.ok(!Array.isArray(o.items),"No positional tuple items in tool discovery");for(const v of Object.values(o))scan(v)};scan(t.inputSchema);
  for(const raw of [authoredStory,responseExplorer]){
   const result=await client.callTool({name:"explain",arguments:raw});assert.ok(!result.isError,JSON.stringify(result).slice(0,1000));
   assert.equal(result.structuredContent.presentation.mode,raw.goal==="process"?"story":"explorer");
  }
  const actor=structuredClone(authoredStory);actor.illustrations[0].parts=[{id:"person",kind:"actor",box:[20,10,40,80],label:"Observer",skin:"#D9A278",clothing:"#35596F",ink:"#172532",hair:"#48372D",arms:[[10,42],[80,35]],feet:[[30,96],[70,96]]}];
  assert.ok(!(await client.callTool({name:"explain",arguments:actor})).isError);
  const missingActor=structuredClone(actor);delete missingActor.illustrations[0].parts[0].feet;
  assert.equal((await client.callTool({name:"explain",arguments:missingActor})).isError,true);
  const ambiguous=structuredClone(authoredStory);ambiguous.illustrations[0].parts.find(x=>x.kind==="path").points=[[0,0],[50,50],[100,0]];
  assert.equal((await client.callTool({name:"explain",arguments:ambiguous})).isError,true);
  const wrongKind=structuredClone(authoredStory);wrongKind.illustrations[0].parts.find(x=>x.kind==="rect").points=[[0,0],[100,100]];
  assert.equal((await client.callTool({name:"explain",arguments:wrongKind})).isError,true);
  const invalid=structuredClone(authoredStory);invalid.illustrations[0].parts[0].arbitraryScript="alert(1)";
  const bad=await client.callTool({name:"explain",arguments:invalid});assert.equal(bad.isError,true);
  const wrong=structuredClone(authoredStory);wrong.illustrations[0].parts[0].box[2]="wide";assert.equal((await client.callTool({name:"explain",arguments:wrong})).isError,true);
  const vector=structuredClone(authoredStory);vector.illustrations[0].parts.find(p=>p.kind==="path").path[0]=["M",[0]];assert.equal((await client.callTool({name:"explain",arguments:vector})).isError,true);
  const outside=structuredClone(authoredStory);outside.illustrations[0].parts[0].box[0]=110;
  assert.equal((await client.callTool({name:"explain",arguments:outside})).isError,true);
 }finally{await client.close();}
});

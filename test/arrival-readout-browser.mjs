import assert from "node:assert/strict";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {createServer} from "../lib/server.mjs";
import {renderWork} from "../scripts/headless-render.mjs";
import {arrivalStudy} from "../benchmark/arrival-study.mjs";
const [a,b]=InMemoryTransport.createLinkedPair(),server=createServer({renderArtifact:renderWork});
const client=new Client({name:"readout-test",version:"1"});
try{
 await server.connect(a);await client.connect(b);
 for(const step of [2,0]){
  const result=await client.callTool({name:"explain",arguments:{...arrivalStudy(),reviewFrame:{step}}});
  assert.ok(!result.isError,result.content[0].text);
  const observed=result.structuredContent.checks.arrival.renderedSVG;
  console.log(step,observed);
  const expected=step===2?1:0;
  assert.deepEqual(observed,[{step,displayed:expected,expected}]);
 }
}finally{await client.close();await server.close()}

import test from "node:test";
import assert from "node:assert/strict";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {createServer} from "../lib/server.mjs";
import {authoredStory,responseExplorer} from "./fixtures/explanation-art.mjs";
test("Direct review is opt-in, locks the content, and requires complete selected state",async()=>{
 const [a,b]=InMemoryTransport.createLinkedPair(),s=createServer(),c=new Client({name:"direct-review",version:"1"});
 try{
  await s.connect(a);await c.connect(b);const explain=arguments_=>c.callTool({name:"explain",arguments:arguments_});
  const normal=await explain(authoredStory);assert.ok(!normal.isError);assert.equal(normal.structuredContent.review,undefined);
  const baseline=await explain({...authoredStory,reviewFrame:{step:1}});assert.ok(!baseline.isError,JSON.stringify(baseline).slice(0,1000));
  const receipt=baseline.structuredContent.review;assert.equal(receipt.status,"unavailable");assert.equal(receipt.contentLock,"baseline");assert.match(receipt.semanticSha256,/^[a-f0-9]{64}$/);assert.ok(!baseline.content.some(x=>x.type==="image"));
  assert.deepEqual(baseline.structuredContent.presentation.document.explanation,normal.structuredContent.presentation.document.explanation);
  const wide=structuredClone(authoredStory);const line=wide.illustrations[0].parts.find(p=>p.kind==="path");line.stroke="#203040";line.strokeWidth=5;
  assert.ok(!(await explain(wide)).isError,"bounded wider stroke works in shared authoring");
  line.strokeWidth=7;assert.ok((await explain(wide)).isError,"unbounded stroke still rejected");
  const revised=structuredClone(authoredStory);revised.illustrations[0].parts[0].box=[3,50,94,46];
  const reviewFrame={step:1,expectedSemanticSha256:receipt.semanticSha256};
  const rr=await explain({...revised,reviewFrame});assert.ok(!rr.isError);assert.equal(rr.structuredContent.review.contentLock,"matched");assert.equal(rr.structuredContent.review.semanticSha256,receipt.semanticSha256);
  const tampered=await explain({...revised,takeaway:"roots",reviewFrame});assert.ok(tampered.isError);assert.match(tampered.content[0].text,/content lock mismatch/);
  assert.ok((await explain({...authoredStory,reviewFrame:{}})).isError);
  assert.ok((await explain({...authoredStory,reviewFrame:{step:7}})).isError);
  assert.ok((await explain({...responseExplorer,reviewFrame:{values:{length:3}}})).isError);
  const explorer=await explain({...responseExplorer,reviewFrame:{values:{length:3,width:2}}});assert.ok(!explorer.isError);
  const short=structuredClone(responseExplorer);for(const v of [...short.scenario.inputs,...short.scenario.formulas])delete v.source;
  const compact=await explain({...short,reviewFrame:{values:{length:3,width:2}}});assert.ok(!compact.isError);assert.equal(compact.structuredContent.review.semanticSha256,explorer.structuredContent.review.semanticSha256);
  short.sources.push({id:"another",label:"Other",excerpt:"Additional supplied context."});assert.ok((await explain(short)).isError);
  const wrong=structuredClone(responseExplorer);wrong.scenario.inputs[0].source="missing";assert.ok((await explain(wrong)).isError);

 }finally{await c.close();await s.close();}
});

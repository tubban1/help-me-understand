import test from "node:test";import assert from "node:assert/strict";
import {compareExplanations} from "../lib/creative-director.mjs";
import {authoredStory,responseExplorer} from "./fixtures/explanation-art.mjs";
import {createServer} from "../lib/server.mjs";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
const base=()=>{const a=structuredClone(authoredStory);const illustrations=structuredClone(a.illustrations);illustrations[0].parts[0].box=[3,50,94,46];return {mode:"story",explain:a,comparison:{purpose:"concepts",concept:"Recompose the soil layer and water geometry",illustrations},frame:{step:0}}};
test("Director locks source model and returns no invented review without renderer",async()=>{
 const draft=base(),before=structuredClone(draft);
 const {report,images}=await compareExplanations(draft);
 assert.deepEqual(draft,before);assert.equal(report.sameSemanticModel,true);assert.equal(report.structuralDifference,true);assert.equal(report.status,"pixels-unavailable");assert.equal(report.selection,null);assert.equal(report.identicalFrame,null);assert.equal(images.length,0);assert.equal(report.candidates.length,2);
 const next=base();next.comparison.purpose="revision";next.comparison.defect="The soil layer is too close to the frame edge";
 assert.equal((await compareExplanations(next)).report.semanticSha256,report.semanticSha256);
});
test("Director rejects source edits, ungrounded callouts, palette-only concepts and ambiguous states before any render",async()=>{
 let renders=0;const renderer=async()=>{renders++;throw Error("unexpected render")};
 for(const mutate of [d=>d.comparison.facts=[],d=>d.comparison.scenario={},d=>d.comparison.beats=["rain","runoff"],d=>d.comparison.illustrations[0].subject="Invented mechanism",d=>d.comparison.illustrations[0].callouts=[{part:"earth",quote:"Invented data",box:[1,1,40,20]}],d=>{delete d.frame},d=>d.frame={time:1},d=>d.frame={step:7},d=>{d.comparison.illustrations=structuredClone(d.explain.illustrations);d.comparison.illustrations[0].parts[0].fill="#ABABAB"},d=>{d.comparison.purpose="revision"},d=>d.document={}]){const d=base();mutate(d);await assert.rejects(compareExplanations(d,renderer));}
 assert.equal(renders,0);
});
test("Explorer revision keeps exact calculations and requires a shared state",async()=>{
 const d={mode:"explorer",explain:structuredClone(responseExplorer),comparison:{purpose:"revision",concept:"Improve the contrast of the paper and typography",defect:"Current pale paper feels too bright in the reading context",art:{paper:"#152D39",ink:"#FFFFFF"}},frame:{values:{length:4,width:5}}};
 const r=await compareExplanations(d);assert.ok(r.report.sameSemanticModel);assert.equal(r.report.structuralDifference,false);
 delete d.frame;await assert.rejects(compareExplanations(d),/same Explorer input/);
});
test("MCP guide routes comparison without exposing a sixth tool",async()=>{
 const [a,b]=InMemoryTransport.createLinkedPair(),s=createServer(),c=new Client({name:"director-test",version:"1"});try{
 await s.connect(a);await c.connect(b);
 assert.equal((await c.listTools()).tools.length,5);
 const call=(section,draft)=>c.callTool({name:"get_visual_guide",arguments:{topic:"creative",section,...(draft?{draft}:{})}});
 assert.ok(!(await call("director-review")).isError);
 const result=await call("compare",base());assert.ok(!result.isError,JSON.stringify(result).slice(0,1500));assert.equal(result.structuredContent.example.status,"pixels-unavailable");
 assert.equal((await call("preview",base())).isError,true);assert.equal((await call("preflight",base())).isError,true);
 }finally{await c.close();await s.close();}
});

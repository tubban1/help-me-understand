import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "../lib/server.mjs";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {visualGuide} from "../lib/visual-guide.mjs";
import {portableFromPresentation} from "../lib/delivery.mjs";
import health from "../api/health.mjs";
const names=["create_brief","create_explorer","create_story","explain","get_visual_guide"];
for(const options of [{},{enableRenderWork:false,renderArtifact:async()=>{throw Error("disabled renderer called")}},{enableRenderWork:true}]){
 test("render_work registration and discovery "+JSON.stringify({enabled:options.enableRenderWork,hasRenderer:!!options.renderArtifact}),async()=>{
 const enabled=options.enableRenderWork===true,[a,b]=InMemoryTransport.createLinkedPair(),s=createServer(options),c=new Client({name:"export-flag-test",version:"1"});try{
 await s.connect(a);await c.connect(b);const ts=(await c.listTools()).tools;assert.deepEqual(ts.map(t=>t.name).sort(),enabled?[...names,"render_work"]:names);for(const t of ts.filter(t=>t.name.startsWith("create_")))assert.equal(t.description.includes("render_work"),enabled);
 const r=await c.callTool({name:"create_brief",arguments:visualGuide().example});assert.ok(!r.isError);assert.equal(r.structuredContent.delivery.format,"world2-work-1");assert.deepEqual(r.structuredContent.delivery.availableOutputs,["json"]);assert.equal(r.structuredContent.delivery.renderStatus,"portable-only");assert.equal(r.content[0].text.includes("render_work"),enabled);
 const work=portableFromPresentation(r.structuredContent.presentation);assert.equal(work.format,"world2-work-1");assert.ok(work.document.elements.length);
 const call=()=>c.callTool({name:"render_work",arguments:{work,format:"json"}});
 if(enabled){const result=await call();assert.ok(!result.isError);assert.equal(JSON.parse(result.content[0].text).format,"world2-work-1")}
 else {const result=await call().catch(e=>e);assert.ok(result.isError||result.code===-32602);assert.match(result.message??result.content?.[0]?.text??"",/not found|unknown tool/i)}
 }finally{await c.close();await s.close()}
 });
}
test("health reports patch version",()=>{let result;health({}, {setHeader(){},status(n){assert.equal(n,200);return this},json(v){result=v;return v}});assert.equal(result.version,"0.32.8")});

import test from "node:test";
import assert from "node:assert/strict";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {createServer} from "../lib/server.mjs";
import {sourceBinding} from "../lib/source-binding.mjs";
import {arrivalCount} from "../lib/beat-travel.mjs";
import {lift,printGrid} from "../benchmark/lift-study.mjs";

async function withClient(originalExcerpts,fn){
 const [a,b]=InMemoryTransport.createLinkedPair(),s=createServer({originalExcerpts}),c=new Client({name:"receipt",version:"1"});
 try{
  await s.connect(a);await c.connect(b);
  await fn(args=>c.callTool({name:"explain",arguments:args}));
 }finally{await c.close();await s.close()}
}
test("Host snapshots excerpts as a multiset without accepting missing or reused text",()=>{
 const texts=["  A  ","B"],bind=sourceBinding(texts);
 texts[0]="forged";
 const input=["B","A"].map((excerpt,id)=>({excerpt,id}));
 assert.deepEqual(bind(input).receipt.matches.map(m=>m.original),[2,1]);
 for(const bad of [[input[0]],[input[0],input[0]],[...input,input[1]]])assert.throws(()=>bind(bad),/mismatch/);
 assert.throws(()=>sourceBinding([]));
 assert.throws(()=>sourceBinding([" "]));
});
test("MCP rejects edited units, formula, value, omission or translation before rendering",async()=>{
 const raw=printGrid(),original=raw.sources[0].excerpt;
 await withClient([original],async call=>{
  const ref=await call({...raw,sources:[{...raw.sources[0],excerpt:"@original:1"}]});
  assert.equal(ref.structuredContent.presentation.document.explanation.sources[0].excerpt,original);
  assert.equal(ref.structuredContent.checks.sourceReceipt.matches[0].via,"reference");
  const missing=await call({...raw,sources:[{...raw.sources[0],excerpt:"@original:2"}]});
  assert.ok(missing.isError);
  const ok=await call(raw);
  assert.equal(ok.structuredContent.checks.sourceReceipt.status,"matched");
  assert.equal(ok.structuredContent.presentation.explorer.variables[0].label,"每批张数");
  for(const text of [original.replace("sheets","kg"),original.replace("×","÷"),original.replace("7","8"),original.replace(raw.facts[1].quote,""),original.replace("Runs","批数")]){
   const r=await call({...raw,sources:[{...raw.sources[0],excerpt:text}]});
   assert.ok(r.isError);assert.match(r.content[0].text,/Source mismatch/);assert.ok(!r.structuredContent);
  }
 });
 await withClient(undefined,async call=>{
  const r=await call({...raw,originalExcerpts:[original]});
  assert.ok(r.isError||r.structuredContent.checks.sourceReceipt.status==="unbound");
 });
});
test("Arrival follows completed entries, including a return, holds and backward seeking",()=>{
 const route=[[7,0],[7,0],[0,0],[7,0]],n=(step,t)=>arrivalCount({x:0,y:0},route,step,t);
 assert.deepEqual([n(0,3),n(1,.89),n(1,.9),n(2,1),n(3,1),n(4,1),n(4,1),n(1,0)],[0,0,1,1,1,2,2,0]);
 assert.equal(arrivalCount({x:7,y:0},route,4,1),1);
});
test("MCP tally requires a moving part and remains visible across steps",async()=>{
 const raw={...lift(),countArrivals:"box"};
 await withClient(undefined,async call=>{
  const r=await call(raw);
  assert.ok(r.structuredContent.presentation.document.steps.every(s=>s.show.includes("arrival_count")));
  const slide=structuredClone(raw),xy=slide.illustrations[0].parts.find(p=>p.id==="box").box.slice(0,2);
  slide.travel.box=[xy,xy];
  for(const bad of [slide,{...raw,countArrivals:"missing"},{...raw,travel:undefined}]){
   const result=await call(bad);assert.ok(result.isError);assert.match(result.content[0].text,/countArrivals/);
  }
 });
});

test("Warn on a foreground obstruction at arrival, not a background or transparent cover",async()=>{
 const raw={...lift(),countArrivals:"box"},parts=raw.illustrations[0].parts;
 const cover={id:"cover",kind:"rect",box:[82,26.6,12,14],fill:"#102F33"};
 parts.push(cover);
 await withClient(undefined,async call=>{
  const check=async()=>{const r=await call(raw);assert.ok(!r.isError,r.content[0].text);return r.structuredContent.checks.findings.some(v=>v.code==="arrival-overlap")};
  assert.equal(await check(),true);
  cover.opacity=.2;assert.equal(await check(),false);
  cover.opacity=1;parts.unshift(parts.pop());assert.equal(await check(),false);
 });
});
test("Wire accepts only an exact redundant origin and preserves canonical destinations",async()=>{
 const raw=lift(),destinations=structuredClone(raw.travel.box);
 raw.travel.box.unshift(raw.illustrations[0].parts.find(p=>p.id==="box").box.slice(0,2));
 await withClient(undefined,async call=>{
  const r=await call(raw);assert.deepEqual(r.structuredContent.presentation.document.explanation.travel.box,destinations);
  raw.travel.box[0][0]++;
  const bad=await call(raw);assert.ok(bad.isError);assert.match(bad.content[0].text,/initial box/);
 });
});


import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {previewDraft} from "../lib/review-workflow.mjs";
const doc={title:"Two travel times",summary:"Exact illustrative times.",language:"en",canvas:{width:900,height:400},elements:[{id:"a",kind:"text",x:40,y:30,w:360,h:65,text:"30 minutes",size:36},{id:"b",kind:"text",x:460,y:30,w:360,h:65,text:"50 minutes",size:36}],steps:[{title:"First",show:["a"],focus:["a"]},{title:"Second",show:["a","b"],focus:["b"]}]};
const draft={mode:"story",document:doc,story:{voice:"silent",autoAdvance:false},frame:{step:1}};
const directionPlan={question:"Which time is longer?",alternatives:[{id:"a",idea:"Two traces",encoding:"Length represents minutes",composition:"Aligned lanes",typography:"Exact labels",material:"Graphite line",risk:"No geography inference"},{id:"b",idea:"Two readouts",encoding:"Exact numbers",composition:"Read in order",typography:"Large text",material:"Neutral paper",risk:"Do not imply data by area"}],selected:"b",rationale:"Exact values matter",viewport:"native",checks:[{question:"Are both values visible?",elementIds:["a","b"]}]};
// Minimal synthetic PNG header used only for receipt unit tests; real PNG transfer has a separate browser test.
const bytes=Buffer.alloc(33);Buffer.from("89504e470d0a1a0a","hex").copy(bytes);bytes.write("IHDR",12,"ascii");bytes.writeUInt32BE(2,16);bytes.writeUInt32BE(2,20);
const png={format:"png",mimeType:"image/png",data:bytes.toString("base64"),bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")};
const state={step:1,time:null,values:{},visibleElementIds:["a","b"],labels:{a:"30 minutes",b:"50 minutes"},narration:null};
test("review receipt binds selected step, normalized work, actual state, and critique targets",async()=>{const r=await previewDraft({...draft,directionPlan},async req=>{assert.equal(req.step,1);return {...png,observedState:state}});assert.equal(r.receipt.observedState.step,1);assert.match(r.receipt.workSha256,/^[a-f0-9]{64}$/);assert.deepEqual(r.receipt.critiqueTargets[0].visible,["a","b"]);assert.equal(r.receipt.critiqueTargets[0].status,"requires-review");});
test("reject missing state, stale step, and unknown rendered marks",async()=>{for(const observedState of [undefined,{...state,step:0},{...state,visibleElementIds:["alien"]}])await assert.rejects(previewDraft(draft,async()=>({...png,observedState})));});
test("same pixels are not proof of the same authored work",async()=>{const f=async()=>({...png,observedState:state}),r=await previewDraft(draft,f),s=await previewDraft({...draft,document:{...doc,title:"Revised heading"}},f);assert.equal(r.receipt.sha256,s.receipt.sha256);assert.notEqual(r.receipt.workSha256,s.receipt.workSha256);});

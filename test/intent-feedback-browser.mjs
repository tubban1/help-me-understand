// Exercise the real local opt-in path without directing the author to request review.
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {authoredStory,responseExplorer} from "./fixtures/explanation-art.mjs";
import {sampleStates} from "../lib/explanation-feedback.mjs";
import {placementFilter} from "./fixtures/placement-filter.mjs";

const out=process.env.VIS_OUT||"/tmp/w2v-intent-feedback";
await mkdir(out,{recursive:true});
const child=spawn(process.execPath,["scripts/dev.mjs"],{env:{...process.env,VISUAL_ENABLE_LOCAL_RENDER:"1",VISUAL_ENABLE_RENDER_WORK:"0",VISUAL_AUTO_PREVIEW:"1"},stdio:["ignore","pipe","inherit"]});
try{
 await new Promise((ok,bad)=>{
  const timer=setTimeout(()=>bad(Error("startup")),10000);
  child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(timer);ok()}});
  child.once("exit",bad);
 });
 for(const [mode,input,count] of [["brief",placementFilter,1],["story",authoredStory,3],["explorer",responseExplorer,3]]){
  const {goal,...args}=input;
  const response=await fetch("http://127.0.0.1:4182/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"explain",arguments:args}})});
  const {result}=await response.json();
  assert.equal(result.structuredContent?.presentation.mode,mode,result.content?.[0]?.text);
  const review=result.structuredContent.review,images=result.content.filter(c=>c.type==="image");
  assert.ok(["sampled","partial"].includes(review.status),JSON.stringify(review));
  assert.equal(images.length,review.frames.length);assert.ok(images.length>=1&&images.length<=count);
  if(review.status==="sampled")assert.equal(images.length,count);
  const states=sampleStates(result.structuredContent.presentation);assert.equal(states.length,count);
  const allFrames=[...review.frames],allImages=[...images];
  for(const frame of states){if(allFrames.some(f=>JSON.stringify(f.frame)===JSON.stringify(frame)))continue;const j=await(await fetch("http://127.0.0.1:4182/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"explain",arguments:{...args,reviewFrame:frame}}})})).json();assert.ok(j.result&&!j.result.isError,JSON.stringify(j).slice(0,1600));const receipt=j.result.structuredContent.review,im=j.result.content.find(c=>c.type==="image");assert.equal(receipt.status,"frame-rendered");assert.deepEqual(receipt.frame,frame);assert.ok(im);allFrames.push(receipt);allImages.push(im);}
  assert.equal(allFrames.length,count);assert.equal(new Set(allFrames.map(f=>f.sha256)).size,count);
  for(const [i,img] of allImages.entries()){
   const bytes=Buffer.from(img.data,"base64");
   assert.equal(createHash("sha256").update(bytes).digest("hex"),allFrames[i].sha256);
   await writeFile(join(out,mode+i+".png"),bytes);
  }
  console.log(mode,review.status,allFrames.map(f=>f.frame));
 }
}finally{child.kill()}

import {spawn} from "node:child_process";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {join} from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {authoredStory,responseExplorer} from "./fixtures/explanation-art.mjs";
const out=process.env.VIS_OUT||"/tmp/w2v-direct-review",base="http://127.0.0.1:4182";
await mkdir(out,{recursive:true});
const child=spawn(process.execPath,["scripts/dev.mjs"],{env:{...process.env,VISUAL_ENABLE_LOCAL_RENDER:"1",VISUAL_ENABLE_RENDER_WORK:"0"},stdio:["ignore","pipe","inherit"]});
try{
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("startup")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok()}});child.once("exit",bad)});
 const rpc=async args=>{const j=await(await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"explain",arguments:args}})})).json();return j.result};
 const brief={question:"What does a layered material contain?",goal:"overview",sources:[{id:"s",label:"Example",excerpt:"A layered material contains strata. Geometry is illustrative."}],facts:[{id:"f",source:"s",quote:"A layered material contains strata."}],takeaway:"f",illustrations:[{source:"s",subject:"layered material",parts:[{id:"layer",kind:"rect",box:[8,25,84,50],fill:"#81624B"}]}]};
 const story=structuredClone(authoredStory);
 const explorer=structuredClone(responseExplorer);
 const rows=[];
 for(const [id,raw,frame] of [["brief",brief,{}],["story",story,{step:0}],["explorer",explorer,{values:{length:3,width:2}}]]){
  const before=await rpc({...raw,reviewFrame:frame});assert.ok(!before.isError,JSON.stringify(before).slice(0,1500));const receipt=before.structuredContent.review;
  const changed=structuredClone(raw);changed.art={paper:"#F3E6D2",ink:"#213744"};
  if(changed.illustrations?.length)changed.illustrations[0].parts[0].box=[4,25,84,50];
  // Story's first rectangle originally extends to 96%; keep bounds valid.
  const after=await rpc({...changed,reviewFrame:{...frame,expectedSemanticSha256:receipt.semanticSha256}});assert.ok(!after.isError,JSON.stringify(after).slice(0,1500));
  const receipts=[receipt,after.structuredContent.review];assert.equal(receipts[1].contentLock,"matched");assert.equal(receipts[0].semanticSha256,receipts[1].semanticSha256);assert.notEqual(receipts[0].sha256,receipts[1].sha256);
  for(const [i,res] of [before,after].entries()){const im=res.content.find(c=>c.type==="image");assert.ok(im);const bytes=Buffer.from(im.data,"base64");assert.equal(createHash("sha256").update(bytes).digest("hex"),receipts[i].sha256);await writeFile(join(out,id+"-"+i+".png"),bytes);}
  const bad=await rpc({...changed,question:"A changed question?",reviewFrame:{...frame,expectedSemanticSha256:receipt.semanticSha256}});assert.ok(bad.isError);assert.match(bad.content[0].text,/content lock mismatch/);
  rows.push({id,receipts});console.log("PASS direct real frame pair",id);
 }
 await writeFile(join(out,"report.json"),JSON.stringify({scope:"Developer fixtures, direct MCP frame return and content lock, not aesthetic approval",rows},null,2));
}finally{child.kill();}

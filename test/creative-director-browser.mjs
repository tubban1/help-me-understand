import {spawn} from "node:child_process";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {join} from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {cameraComparison} from "./fixtures/director-camera.mjs";
const out=process.env.VIS_OUT||"/tmp/w2v-director",base="http://127.0.0.1:4182";
await mkdir(out,{recursive:true});
const child=spawn(process.execPath,["scripts/dev.mjs"],{env:{...process.env,VISUAL_ENABLE_LOCAL_RENDER:"1",VISUAL_ENABLE_RENDER_WORK:"0"},stdio:["ignore","pipe","inherit"]});
try{
 await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error("startup")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok()}});child.once("exit",bad)});
 const rpc=async(name,args)=>{const j=await(await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})})).json();assert.ok(j.result&&!j.result.isError,JSON.stringify(j).slice(0,2000));return j.result};
 const original=JSON.parse(await readFile("docs/examples/quick-0324/final-natural/AS01/args.json","utf8"));
 const rows=[];
 for(const step of [0,1,2]){
  const r=await rpc("get_visual_guide",{topic:"creative",section:"compare",draft:{mode:"story",explain:original,comparison:cameraComparison,frame:{step}}});
  const q=r.structuredContent.example,images=r.content.filter(c=>c.type==="image");assert.equal(q.status,"frames-rendered");assert.equal(q.sameSemanticModel,true);assert.equal(q.identicalFrame,false);assert.equal(q.selection,null);assert.equal(images.length,2);assert.equal(q.candidates[0].art.beats.illustrated,1);assert.equal(q.candidates[1].art.beats.illustrated,3);
  for(const [i,im] of images.entries()){
   const bytes=Buffer.from(im.data,"base64");assert.equal(createHash("sha256").update(bytes).digest("hex"),q.candidates[i].receipt.sha256);assert.ok(im.data.length<=440000);await writeFile(join(out,q.candidates[i].id+"-"+step+".png"),bytes);
  }
  rows.push(q);console.log("PASS paired actual frames",step,"illustrated beats",q.candidates.map(c=>c.art.beats.illustrated).join(" -> "));
 }
 assert.equal(new Set(rows.map(r=>r.semanticSha256)).size,1);
 assert.equal(new Set(rows.map(r=>r.candidates[1].receipt.workSha256)).size,1);
 const final=await rpc("explain",{...original,illustrations:cameraComparison.illustrations});
 const p=final.structuredContent.presentation;
 assert.deepEqual(p.document.steps.map(s=>s.note),original.facts.map(f=>f.quote));assert.equal(p.visualReport.art.beats.illustrated,3);
 await writeFile(join(out,"revision.json"),JSON.stringify({...original,illustrations:cameraComparison.illustrations},null,2));
 await writeFile(join(out,"report.json"),JSON.stringify({scope:"Developer-authored visual revision of previous autonomous draft; no independent artistic verdict",rows,finalWarnings:p.quality.warnings},null,2));
 console.log("PASS 3 same-beat pairs, six real PNGs, same source model, final native creation");
}finally{child.kill();}

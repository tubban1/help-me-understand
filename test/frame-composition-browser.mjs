import assert from "node:assert/strict";
import {writeFile,mkdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createServer} from "../lib/server.mjs";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {renderWork} from "../scripts/headless-render.mjs";
const a={title:"Nested space",summary:"Imaginary shapes in a coordinate frame.",canvas:{width:800,height:600},art:{paper:"#101925",ink:"#F5EBDD"},marks:[
 {id:"a",kind:"rect",box:[10,10,50,50],fill:"#497889"},
 {id:"b",kind:"ellipse",box:[10,10,50,50],gradient:{colors:["#C89365","#8C4D33"],angle:90}},
 {id:"label",kind:"text",box:[20,20,500,60],text:"Nested space",size:30}
],frames:[{id:"outer",box:[10,20,80,60],members:["a"]},{id:"inner",parent:"outer",box:[25,25,50,50],members:["b"]}]};
const b=structuredClone(a);delete b.frames;b.marks[0].box=[144,156,320,180];b.marks[1].box=[272,228,160,90];
const out=process.env.VIS_OUT||"/tmp/w2v-frame-composition";await mkdir(out,{recursive:true});
const [x,y]=InMemoryTransport.createLinkedPair(),s=createServer({renderArtifact:r=>renderWork(r,{executablePath:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})}),c=new Client({name:"frame-composition-browser",version:"1"});
await s.connect(x);await c.connect(y);
try{
 const rows=[],docs=[];
 for(const [id,board] of [["nested",a],["absolute",b]]){
  const draft={mode:"brief",artboard:board};
  const p=await c.callTool({name:"get_visual_guide",arguments:{topic:"creative",section:"preflight",draft}});assert.equal(p.structuredContent.example.ok,true);
  const cr=await c.callTool({name:"create_brief",arguments:{artboard:board}});assert.equal(cr._meta["world2/rendererVersion"],"0.32.8");docs.push(cr.structuredContent.presentation.document);
  const r=await c.callTool({name:"get_visual_guide",arguments:{topic:"creative",section:"preview",draft}});assert.ok(!r.isError,JSON.stringify(r));const receipt=r.structuredContent.example,data=Buffer.from(r.content.find(c=>c.type==="image").data,"base64");assert.equal(receipt.sha256,createHash("sha256").update(data).digest("hex"));await writeFile(out+"/"+id+".png",data);rows.push({id,...receipt});
 }
 assert.deepEqual(docs[0],docs[1]);assert.equal(rows[0].sha256,rows[1].sha256);
 const report={version:"0.32.8",scope:"P1 developer fixture: compositional frame equivalence, not aesthetic acceptance",rows};await writeFile(out+"/report.json",JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await c.close();await s.close();}

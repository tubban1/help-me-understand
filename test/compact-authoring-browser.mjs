import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {compileArtboard} from "../lib/artboard.mjs";
const out=process.env.VIS_OUT||"/tmp/w2v-compact-authoring";
await mkdir(out,{recursive:true});
const artboard={title:"Study of a luminous fault",summary:"An original abstract study of two plates separated by a luminous seam; no quantitative data.",canvas:{width:800,height:500},art:{paper:"#101D2C",ink:"#F3E5D0",font:"serif"},marks:[
 {kind:"path",id:"left",box:[60,75,365,365],points:[[0,7],[100,0],[78,42],[98,67],[70,100],[0,92]],closed:true,gradient:{colors:["#173A4D","#5B8290","#203645"],angle:90}},
 {kind:"path",id:"right",box:[360,70,380,375],points:[[30,0],[100,8],[100,93],[0,100],[31,65],[8,43]],closed:true,gradient:{colors:["#A76B4C","#4D3840","#202D40"],angle:90}},
 {kind:"path",id:"seam",box:[310,75,160,365],points:[[73,0],[23,42],[71,67],[0,100]],stroke:"#EBC293",strokeWidth:4},
 {kind:"text",id:"title",box:[56,18,680,42],text:"A fault in the quiet",size:30,font:"serif",weight:"regular"},
 {kind:"text",id:"caption",box:[58,453,690,30],text:"TWO PLATES  /  ONE SEAM",size:20,tracking:.12}
]};
const explicit=structuredClone(artboard);
for(const m of explicit.marks){if(m.kind!=="path")continue;const [x,y,w,h]=m.box;m.commands=m.points.map(([px,py],i)=>[i?"L":"M",[x+w*px/100,y+h*py/100]]);if(m.closed)m.commands.push(["Z"]);if(m.gradient)m.paint={type:"linear",from:[50,0],to:[50,100],stops:m.gradient.colors.map((color,i,a)=>({at:i/(a.length-1),color}))};for(const key of ["box","points","closed","gradient"])delete m[key];}
assert.deepEqual(compileArtboard(artboard),compileArtboard(explicit));
const child=spawn(process.execPath,["scripts/dev.mjs"],{env:{...process.env,VISUAL_ENABLE_LOCAL_RENDER:"1",VISUAL_ENABLE_RENDER_WORK:"0",CHROME_PATH:process.env.CHROME_PATH||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"},stdio:["ignore","pipe","inherit"]});
try{
 await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(Error("startup")),10000);child.stdout.on("data",b=>{if(String(b).includes("4182")){clearTimeout(t);ok()}});child.once("exit",fail)});
 const rpc=async(method,params={})=>{const j=await(await fetch("http://127.0.0.1:4182/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})})).json();assert.ok(j.result&&!j.result.isError,JSON.stringify(j).slice(0,800));return j.result};
 assert.equal((await rpc("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"compact-check",version:"1"}})).serverInfo.version,"0.32.8");
 assert.deepEqual((await rpc("tools/list")).tools.map(t=>t.name).sort(),["create_brief","create_explorer","create_story","explain","get_visual_guide"]);
 const rows=[];
 for(const [id,board] of [["compact",artboard],["explicit",explicit]]){
  const draft={mode:"brief",artboard:board};
  const call=(section)=>rpc("tools/call",{name:"get_visual_guide",arguments:{topic:"creative",section,draft}});
  assert.equal((await call("preflight")).structuredContent.example.ok,true);
  const created=await rpc("tools/call",{name:"create_brief",arguments:{artboard:board}});assert.equal(created._meta["world2/rendererVersion"],"0.32.8");
  const p=await call("preview"),r=p.structuredContent.example,b=Buffer.from(p.content.find(c=>c.type==="image").data,"base64");
  assert.equal(r.status,"frame-rendered");assert.equal(r.sha256,createHash("sha256").update(b).digest("hex"));
  await writeFile(out+"/"+id+".png",b);await writeFile(out+"/"+id+".json",JSON.stringify(board,null,2));
  rows.push({id,inputBytes:Buffer.byteLength(JSON.stringify(board)),...r});
 }
 assert.equal(rows[0].sha256,rows[1].sha256,"Rendered PNGs must be pixel-identical");
 const report={version:"0.32.8",scope:"Developer-authored equivalence fixture; not independent creative quality evidence",rows,reduction:1-rows[0].inputBytes/rows[1].inputBytes};
 await writeFile(out+"/report.json",JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{child.kill();}

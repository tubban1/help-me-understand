import {mkdir,readFile,writeFile} from "node:fs/promises";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {createServer} from "./lib/server.mjs";
const [a,b]=InMemoryTransport.createLinkedPair();
const client=new Client({name:"examples",version:"1"});
const server=createServer();
await server.connect(a);await client.connect(b);
const dir="stage/public/examples";
await mkdir(dir,{recursive:true});
try{
 for(const [mode,key] of [["brief","compare"],["story","fixed"],["explorer","print"],["balance","budget"],["capacity","disk"]]){
  const {a}=JSON.parse(await readFile("run/host/"+key+".json","utf8"));
  delete a.voice;
  const r=await client.callTool({name:"explain",arguments:a});
  if(r.isError)throw Error(r.content[0].text);
  const {search,hash}=new URL(r.structuredContent.delivery.shareLink);
  await writeFile(dir+"/"+mode+".html",`<!doctype html><html lang="zh"><meta charset="utf-8"><title>Help Me Understand</title><p><a href="/${search}${hash}">打开示例作品</a></p><script>location.replace("/${search}${hash}")</script></html>`);
 }
}finally{await client.close();await server.close()}

import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {createServer} from "../lib/server.mjs";

for(const profile of ["all","brief","story","explorer"]){
 const [a,b]=InMemoryTransport.createLinkedPair();
 const server=createServer({profile}),client=new Client({name:"inventory",version:"1"});
 await server.connect(a);await client.connect(b);
 try{
  const {tools}=await client.listTools();
  const bytes=o=>Buffer.byteLength(JSON.stringify(o));
  console.log(JSON.stringify({profile,names:tools.map(t=>t.name),bytes:bytes(tools),explainSchema:bytes(tools.find(t=>t.name==="explain").inputSchema)}));
 }finally{await client.close()}
}

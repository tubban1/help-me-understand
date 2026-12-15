import {createMcpHandler,isLegacyRequest} from "@modelcontextprotocol/server";
import {StreamableHTTPServerTransport} from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {studioPreview} from "../scripts/studio-preview.mjs";
import {recorder} from "../lib/telemetry.mjs";
import {createServer} from "../lib/server.mjs";
export default async function handler(req,res,{originalExcerpts,renderArtifact,enableRenderWork=process.env.VISUAL_ENABLE_RENDER_WORK==="1"}={}){
 const start=Date.now();
 const allowed=new Set(["server/discover","initialize","notifications/initialized","tools/list","resources/list","resources/read","prompts/list","tools/call","ping"]);
 const method=allowed.has(req.body?.method)?req.body.method:"other";
 res.on("finish",()=>{if(method!=="tools/call")console.info(JSON.stringify({event:"mcp.discovery",httpMethod:req.method,rpcMethod:method,status:res.statusCode,durationMs:Date.now()-start}));});
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({jsonrpc:"2.0",id:null,error:{code:-32000,message:"Stateless MCP: use POST."}});}
 const origin=req.headers.origin;
 if(origin&& !/^https:\/\/(?:[a-z0-9-]+\.)*(?:world2\.co|chatgpt\.com|openai\.com|claude\.ai)$/.test(origin)) return res.status(403).json({jsonrpc:"2.0",id:null,error:{code:-32000,message:"Origin not permitted"}});
 if(!String(req.headers["content-type"]??"").includes("application/json"))return res.status(415).json({error:"Expected application/json"});
 const size=Buffer.byteLength(JSON.stringify(req.body??null));if(size>180000)return res.status(413).json({error:"Payload too large"});
 const host=req.headers.host;let widgetDomain;
 const hosts=new Set(["visual.world2.co","help-me-understand.world2.co","127.0.0.1:4182","localhost:4182",process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean));
 if(typeof host!=="string"||!hosts.has(host))return res.status(403).json({jsonrpc:"2.0",id:null,error:{code:-32000,message:"Host not permitted"}});
 widgetDomain=new URL("https://"+host).origin;
 const options={originalExcerpts,renderArtifact:renderArtifact??(process.env.VERCEL_ENV?studioPreview:undefined),enableRenderWork,record:process.env.VERCEL_ENV==="preview"?async()=>null:recorder(req.headers["x-vercel-oidc-token"]),widgetDomain};
 const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(", "):String(v));
 const request=new Request(widgetDomain+"/mcp",{method:"POST",headers,body:JSON.stringify(req.body)});
 if(await isLegacyRequest(request,req.body,{maxRequestBodySize:180000})){
  const server=createServer(options),transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
  try{await server.connect(transport);await transport.handleRequest(req,res,req.body);}
  catch{if(!res.headersSent)res.status(500).json({jsonrpc:"2.0",id:null,error:{code:-32603,message:"Internal error"}});}
  finally{await server.close();}return;
 }
 const service=createMcpHandler(()=>createServer({...options,modern:true}),{legacy:"reject",responseMode:"json",maxRequestBodySize:180000});
 try{const response=await service.fetch(request,{parsedBody:req.body});res.statusCode=response.status;for(const [k,v] of response.headers)res.setHeader(k,v);res.end(Buffer.from(await response.arrayBuffer()));}
 catch{if(!res.headersSent)res.status(500).json({jsonrpc:"2.0",id:null,error:{code:-32603,message:"Internal error"}});}
 finally{await service.close();}
}

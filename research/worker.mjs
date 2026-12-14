import {workRoute} from "./works.mjs";
import {labRoute} from "./lab/worker.mjs";
import {authorize} from "./oidc.mjs";
import {trustedKeys,renewPublicKeys} from "./jwks-cache.mjs";
const modes=["brief","story","explorer"],layouts=["sequence","compare","network","layers","overview","freeform","unknown"],styles=["auto","sketch","clean","technical","illustrative","unknown"],langs=["en","zh","de","fr","unknown"],categories=["business","education","science","technology","news","project","personal","other"];
const one=(x,list)=>list.includes(x),integer=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max,id=x=>typeof x==="string"&&/^[a-f0-9-]{36}$/.test(x),token=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const response=(status,body)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
const digest=async v=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))));
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const only=(b,keys)=>b&&typeof b==="object"&&!Array.isArray(b)&&Object.keys(b).every(k=>keys.includes(k));
const version="0.30.7";
const eventKeys=["id","stage","mode","outcome","input_kind","layout","style","language","latency_ms","warnings","candidates","overflow_before","overflow_after","small_labels","corrections","rating","version"];
const insertEvent=(db,b)=>db.prepare("INSERT OR IGNORE INTO usage_events(id,day,stage,mode,outcome,input_kind,layout,style,language,latency_ms,warnings,candidates,overflow_before,overflow_after,small_labels,corrections,rating,version) VALUES(?,date('now'),?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(...eventKeys.map(k=>b[k]));
function metric(b){return only(b,eventKeys)&&id(b.id)&&one(b.stage,["call","render","rating"])&&one(b.mode,modes)&&one(b.outcome,["ok","error"])&&one(b.input_kind,["plan","document","unknown"])&&one(b.layout,layouts)&&one(b.style,styles)&&one(b.language,langs)&&integer(b.latency_ms,120000)&&integer(b.warnings,64)&&integer(b.candidates,3)&&integer(b.overflow_before,64)&&integer(b.overflow_after,64)&&integer(b.small_labels,64)&&integer(b.corrections,64)&&integer(b.rating,5)&&b.version===version}
async function cleanup(db){await db.batch([db.prepare("DELETE FROM research_samples WHERE expires_at<=datetime('now')"),db.prepare("DELETE FROM research_capabilities WHERE expires_at<=datetime('now')"),db.prepare("DELETE FROM usage_events WHERE day<date('now','-90 days')"),db.prepare("DELETE FROM visual_works WHERE expires_at<=datetime('now')")]);}
async function capability(db,t){if(!token(t))return null;return db.prepare("SELECT id,mode,input_kind,layout,style,language FROM research_capabilities WHERE token_hash=? AND expires_at>datetime('now')").bind(await digest(t)).first();}
const empty={latency_ms:0,warnings:0,candidates:0,overflow_before:0,overflow_after:0,small_labels:0,corrections:0,rating:0};
function feedbackId(id,n){return id.slice(0,-1)+n;}
export default {
 async fetch(req,env){if(!await authorize(req,{getKeys:(issuer,force)=>trustedKeys(env.DB,issuer,force),legacySubjectDuringCutover:env.HMI_CUTOVER_LEGACY_SUBJECT==="1",onReject:reason=>console.warn(JSON.stringify({event:"oidc_reject",reason}))}))return response(401,{error:"unauthorized"});if(req.method!=="POST")return response(405,{error:"method"});let b;try{const text=await req.text();if(text.length>(new URL(req.url).pathname==='/works'?165000:18000))return response(413,{error:"too_large"});b=JSON.parse(text)}catch{return response(400,{error:"invalid_json"})}
 const path=new URL(req.url).pathname,db=env.DB;try{
 if(path==="/works")return await workRoute(db,b);
 if(path==="/lab/claim"||path==="/lab/submit")return await labRoute(db,path,b);
 if(path==="/call"){
 if(!metric(b)||b.stage!=="call")return response(400,{error:"invalid_event"});
 // Independent event and capability IDs, no stable visitor identity.
 if(b.outcome!=="ok"){await insertEvent(db,b).run();return response(200,{ok:true})}
 const t=random(),cid=crypto.randomUUID();
 await db.batch([insertEvent(db,b),db.prepare("INSERT INTO research_capabilities(token_hash,id,expires_at,mode,input_kind,layout,style,language) VALUES(?,?,datetime('now','+1 day'),?,?,?,?,?)").bind(await digest(t),cid,b.mode,b.input_kind,b.layout,b.style,b.language)]);
 return response(200,{ok:true,capability:t});
 }
 if(path==="/feedback"){
 if(!only(b,["capability","rating","render"])||!integer(b.rating,5)||b.rating<1||!only(b.render,["latency_ms","overflow_before","overflow_after","small_labels","corrections","candidates"])||!integer(b.render.latency_ms,120000)||!integer(b.render.candidates,3)||!["overflow_before","overflow_after","small_labels","corrections"].every(k=>integer(b.render[k],64)))return response(400,{error:"invalid_feedback"});
 const c=await capability(db,b.capability);if(!c)return response(403,{error:"expired"});
 const base={...empty,mode:c.mode,input_kind:c.input_kind,layout:c.layout,style:c.style,language:c.language,outcome:"ok",version};
 // Deterministic IDs scoped to one capability prevent retries counting twice.
 await db.batch([insertEvent(db,{...base,...b.render,id:feedbackId(c.id,"a"),stage:"render"}),insertEvent(db,{...base,id:feedbackId(c.id,"b"),stage:"rating",rating:b.rating})]);
 return response(200,{ok:true});
 }
 if(path==="/sample"){
 if(!only(b,["capability","category","excerpt","consent_version","rating"])||!one(b.category,categories)||typeof b.excerpt!=="string"||b.excerpt.trim().length<5||b.excerpt.length>4000||b.consent_version!=="2026-12-09-v1"||!integer(b.rating,5))return response(400,{error:"invalid_sample"});
 // Heuristic credential/contact screening, not a guarantee of anonymity. User must review.
 if(/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk|ghp|gho|xox[baprs])[-_][A-Za-z0-9_-]{15,}|(?:password|passwort|api[_ -]?key|密码|密钥)\s*[:=]\s*\S+|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i.test(b.excerpt))return response(400,{error:"sensitive_content"});
 const c=await capability(db,b.capability);if(!c)return response(403,{error:"expired"});
 const h=await digest(b.capability);
 // No source URLs, account ID, conversation ID or tool arguments are recorded.
 await db.prepare("INSERT OR IGNORE INTO research_samples(id,deletion_hash,created_at,expires_at,mode,category,language,excerpt,consent_version,rating) VALUES(?,?,datetime('now'),datetime('now','+30 days'),?,?,?,?,?,?)").bind(c.id,h,c.mode,b.category,c.language,b.excerpt.trim(),b.consent_version,b.rating).run();
 return response(200,{ok:true,receipt:b.capability});
 }
 if(path==="/delete"){
 if(!only(b,["receipt"])||!token(b.receipt))return response(400,{error:"invalid_receipt"});
 const h=await digest(b.receipt);
 const r=await db.batch([db.prepare("DELETE FROM research_samples WHERE deletion_hash=?").bind(h),db.prepare("DELETE FROM research_capabilities WHERE token_hash=?").bind(h)]);
 return response(200,{ok:true,deleted:r[0].meta.changes>0});
 }
 return response(404,{error:"not_found"});
 }catch{return response(503,{error:"storage_unavailable"})}},
 async scheduled(_controller,env,ctx){ctx.waitUntil(Promise.all([cleanup(env.DB),renewPublicKeys(env.DB)]))}
};

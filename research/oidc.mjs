// Only the exact production Vercel project is trusted. No account-wide or long-lived credential.
const owner="tubbans-projects-c58b36e6",project="help-me-understand",projectId="prj_jnO8yCdAXidbhEApyjn7DidqJI4x",ownerId="team_QN3H1ExnSFCPFiJPh0qLyUJ0";
export const issuers=["https://oidc.vercel.com/"+owner,"https://oidc.vercel.com"];
const dec=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),x=>x.charCodeAt(0));
const json=s=>JSON.parse(new TextDecoder().decode(dec(s)));
let jwks=new Map();
export async function keys(issuer,force=false){
 if(!issuers.includes(issuer))throw Error("issuer");
 const cached=jwks.get(issuer);if(!force&&cached&&cached.exp>Date.now())return cached.keys;
 // The relay is part of the exact trusted production project, returns only public official keys.
 // The direct official endpoint is a secondary route. Fail closed if both fail.
 const scope=issuer.endsWith("/"+owner)?"team":"global";
 const routes=[["official",issuer+"/.well-known/jwks"],["relay","https://help-me-understand.world2.co/api/jwks?scope="+scope]];
 for(const [source,url] of routes){
 try{
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),1500);
 let r;try{r=await fetch(url,{signal:ctrl.signal,redirect:"manual"});}finally{clearTimeout(timer)}
 if(r.status!==200)throw Error("http_"+r.status);
 const data=await r.json();
 if(source==="relay"&&data.issuer!==issuer)throw Error("issuer");
 if(!Array.isArray(data.keys)||!data.keys.length||data.keys.length>32)throw Error("keys");
 const keys=data.keys.filter(k=>k.kty==="RSA"&&(!k.alg||k.alg==="RS256")&&typeof k.kid==="string"&&typeof k.n==="string"&&typeof k.e==="string");
 if(!keys.length)throw Error("empty_keys");
 jwks.set(issuer,{keys,exp:Date.now()+120000});
 console.info(JSON.stringify({event:"oidc_jwks_refresh",source,count:keys.length}));return keys;
 }catch(e){console.warn(JSON.stringify({event:"oidc_jwks_fetch_failed",source,errorType:e?.name??"Error"}))}
 }
 throw Error("jwks_unavailable");
}
export async function authorize(req,{now=Math.floor(Date.now()/1000),getKeys=keys,onReject=()=>{},legacySubjectDuringCutover=false}={}){
 const reject=reason=>{onReject(reason);return false};
 let stage="parse";try{const a=req.headers.get("authorization")??"";if(a.length>8192||!a.startsWith("Bearer "))return reject("header");
 const t=a.slice(7).split(".");if(t.length!==3)return reject("format");const h=json(t[0]),c=json(t[1]);
 if(h.alg!=="RS256"||typeof h.kid!=="string"||h.kid.length>200)return reject("algorithm");
 if(!issuers.includes(c.iss))return reject("issuer");
 if(c.aud!=="https://vercel.com/"+owner)return reject("audience");
 const subject="owner:"+owner+":project:"+project+":environment:production",legacy="owner:"+owner+":project:world2-visual:environment:production";
 if(c.sub!==subject&&!(legacySubjectDuringCutover===true&&c.sub===legacy))return reject("subject");
 if(c.project_id!==projectId)return reject("project_id");
 if(c.owner_id!==ownerId)return reject("owner_id");
 if(c.environment!=="production")return reject("environment");
 if(!Number.isFinite(c.exp)||c.exp<=now)return reject("expired");
 if(!Number.isFinite(c.iat)||c.iat>now+60||c.iat>=c.exp)return reject("issued_at");
 if(c.nbf!==undefined&&(!Number.isFinite(c.nbf)||c.nbf>now+60))return reject("not_before");
 stage="jwks";let k=(await getKeys(c.iss)).find(k=>k.kid===h.kid&&k.kty==="RSA"&&(!k.alg||k.alg==="RS256"));if(!k)k=(await getKeys(c.iss,true)).find(k=>k.kid===h.kid&&k.kty==="RSA"&&(!k.alg||k.alg==="RS256"));if(!k)return reject("key_id");
 stage="import";const key=await crypto.subtle.importKey("jwk",k,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 stage="signature";return await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,dec(t[2]),new TextEncoder().encode(t[0]+"."+t[1]))||reject("signature");
 }catch{return reject("exception_"+stage)}
}

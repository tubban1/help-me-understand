// Fixed public-key relay. It never accepts or returns workload tokens or caller-supplied URLs.
const issuers={team:"https://oidc.vercel.com/tubbans-projects-c58b36e6",global:"https://oidc.vercel.com"};
export async function publicKeys(scope,fetcher=fetch){
 if(!Object.hasOwn(issuers,scope))throw Error("scope");
 const r=await fetcher(issuers[scope]+"/.well-known/jwks",{redirect:"error",signal:AbortSignal.timeout(2500)});
 if(!r.ok)throw Error("upstream");
 const j=await r.json();if(!Array.isArray(j.keys)||j.keys.length>32)throw Error("keys");
 const keys=j.keys.filter(k=>k.kty==="RSA"&&(!k.alg||k.alg==="RS256")&&typeof k.kid==="string"&&typeof k.n==="string"&&typeof k.e==="string").map(({kid,kty,n,e})=>({kid,kty,n,e,alg:"RS256"}));
 if(!keys.length)throw Error("empty");
 return {issuer:issuers[scope],keys};
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET")return res.status(405).json({error:"method"});
 const scope=req.query?.scope??new URL(req.url,"https://help-me-understand.world2.co").searchParams.get("scope");
 if(typeof scope!=="string"||!Object.hasOwn(issuers,scope))return res.status(400).json({error:"scope"});
 try{const data=await publicKeys(scope);res.setHeader("Cache-Control","public, max-age=60, s-maxage=120, must-revalidate");return res.status(200).json(data)}catch{return res.status(503).json({error:"public_key_source_unavailable"})}
}

import test from "node:test";import assert from "node:assert/strict";import {generateKeyPairSync,sign} from "node:crypto";import {authorize} from "../research/oidc.mjs";import {designDemo,composePlan} from "../lib/planner.mjs";import {resizeSemantic,planReview} from "../lib/layout-loop.mjs";import {prepare} from "../lib/presentation.mjs";import {eventFor} from "../lib/telemetry.mjs";
test("semantic layout candidates preserve content, references, stable IDs and narrative",()=>{let d=composePlan(designDemo,"story");let r=planReview(d);assert.equal(r.variants.length,3);for(let v of r.variants){let x=resizeSemantic(d,v.scale);assert.deepEqual(x.elements.map(({y,h,...e})=>e),d.elements.map(({y,h,...e})=>e));assert.deepEqual(x.sources,d.sources);assert.deepEqual(x.steps.map(s=>s.show),d.steps.map(s=>s.show));}assert.equal(prepare("brief",{plan:designDemo}).layoutReview.variants.length,3);assert.equal(prepare("brief",{document:composePlan(designDemo)}).layoutReview,undefined)});
test("operational event contains only finite enumerations and numeric counts, never supplied text",()=>{let p=prepare("brief",{plan:designDemo});let e=eventFor("brief",{plan:{...designDemo,title:"PRIVATE EXAMPLE NEVER RETAIN",summary:"PRIVATE EXAMPLE NEVER RETAIN"}},p,20);assert.ok(!JSON.stringify(e).includes("PRIVATE"));assert.ok(!JSON.stringify(e).includes(designDemo.title));assert.equal(e.outcome,"ok");assert.equal(e.candidates,3);assert.equal(eventFor("brief",{plan:designDemo},null,4).outcome,"error")});
test("production-only workload identity checks real RSA signatures, audience and expiration",async()=>{const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});const jwk={...publicKey.export({format:"jwk"}),kid:"test",alg:"RS256"};const now=Math.floor(Date.now()/1000),base={iss:"https://oidc.vercel.com/tubbans-projects-c58b36e6",aud:"https://vercel.com/tubbans-projects-c58b36e6",sub:"owner:tubbans-projects-c58b36e6:project:help-me-understand:environment:production",owner_id:"team_QN3H1ExnSFCPFiJPh0qLyUJ0",project_id:"prj_jnO8yCdAXidbhEApyjn7DidqJI4x",environment:"production",iat:now-10,exp:now+3600};function req(claims){let a=Buffer.from(JSON.stringify({alg:"RS256",kid:"test"})).toString("base64url")+"."+Buffer.from(JSON.stringify(claims)).toString("base64url");return new Request("https://example.invalid",{headers:{Authorization:"Bearer "+a+"."+sign("sha256",Buffer.from(a),privateKey).toString("base64url")}})}let opts={now,getKeys:async()=>[jwk]};assert.equal(await authorize(req(base),opts),true);const legacy={...base,sub:"owner:tubbans-projects-c58b36e6:project:world2-visual:environment:production"};assert.equal(await authorize(req(legacy),opts),false);assert.equal(await authorize(req(legacy),{...opts,legacySubjectDuringCutover:true}),false);assert.equal(await authorize(req({...legacy,project_id:"wrong"}),{...opts,legacySubjectDuringCutover:true}),false);assert.equal(await authorize(req({...base,owner_id:"wrong"}),opts),false);assert.equal(await authorize(req({...base,environment:"preview"}),opts),false);assert.equal(await authorize(req({...base,aud:"wrong"}),opts),false);assert.equal(await authorize(req({...base,project_id:"wrong"}),opts),false);assert.equal(await authorize(req({...base,exp:now-1}),opts),false);assert.equal(await authorize(new Request("https://example.invalid"),opts),false);});

import {keys,issuers} from "../research/oidc.mjs";
import {renewPublicKeys} from "../research/jwks-cache.mjs";
test("public key fetch refuses redirect and uses fixed official issuer with manual redirect handling",async()=>{
 const original=globalThis.fetch;let calls=[];
 try{
  globalThis.fetch=async(url,opts)=>{calls.push({url,redirect:opts.redirect});return new Response(null,{status:302,headers:{Location:"https://invalid.example/"}})};
  await assert.rejects(()=>keys(issuers[0],true),/jwks_unavailable/);
  assert.equal(calls.length,2);assert.equal(calls[0].url,issuers[0]+"/.well-known/jwks");assert.ok(calls.every(c=>c.redirect==="manual"));
  calls=[];
  globalThis.fetch=async(url,opts)=>{calls.push({url,redirect:opts.redirect});return Response.json({keys:[{kty:"RSA",alg:"RS256",kid:"test",n:"a",e:"AQAB"}]})};
  assert.equal((await keys(issuers[0],true))[0].kid,"test");assert.equal(calls.length,1);
 }finally{globalThis.fetch=original}
});
test("cloud renewal refreshes both issuers with bounded expiry and does not extend failed issuer",async()=>{
 const rows=[];const db={prepare:()=>({bind:(...v)=>({run:async()=>rows.push(v)})})};
 const now=Date.now(),key=[{kty:"RSA",kid:"test",n:"a",e:"AQAB"}];
 await renewPublicKeys(db,{getKeys:async()=>key});
 assert.equal(rows.length,2);assert.ok(rows.every(r=>r[2]>=now+86400000&&r[2]<=Date.now()+86400000));
 rows.length=0;
 await assert.rejects(()=>renewPublicKeys(db,{getKeys:async issuer=>{if(issuer===issuers[0])throw Error("offline");return key}}),/jwks_refresh_incomplete/);
 assert.equal(rows.length,1);assert.equal(rows[0][0],issuers[1]);
});

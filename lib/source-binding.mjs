import {createHash} from "node:crypto";

// Only the host can pin excerpts. Copy at server construction, never trust
// proof fields in a tool argument or carry a receipt across editable exports.
export function sourceBinding(originals){
 if(originals===undefined)return sources=>({sources,receipt:{status:"unbound"}});
 if(!Array.isArray(originals)||!originals.length||originals.length>16)
  throw Error("Host must supply 1–16 original excerpts");
 const pinned=originals.map(text=>{
  if(typeof text!=="string"||!text.trim()||text.trim().length>1200)
   throw Error("Invalid host excerpt");
  return text.trim();
 });
 return sources=>{
  const remaining=new Set(pinned.keys());
  const resolved=sources.map(source=>{
   const ref=/^@original:([1-9]\d?)$/.exec(source.excerpt);
   if(!ref)return source;
   const excerpt=pinned[Number(ref[1])-1];
   if(!excerpt)throw Error("Unknown host excerpt number");
   return {...source,excerpt};
  });
  const matches=resolved.map(({id,excerpt},i)=>{
   const index=[...remaining].find(i=>pinned[i]===excerpt);
   if(index===undefined)throw Error("Source mismatch: use @original:1 as excerpt for the first host source, @original:2 for the second if present. Quote only short exact facts. Keep original units, formulas and caveats. Use display for translations.");
   remaining.delete(index);
   return {id,original:index+1,via:excerpt===sources[i].excerpt?"text":"reference",sha256:createHash("sha256").update(excerpt).digest("hex")};
  });
  if(remaining.size)throw Error("Source mismatch: missing host excerpt. Include each complete original once.");
  return {sources:resolved,receipt:{status:"matched",scope:"Trimmed excerpt text only, not facts, labels or translation",matches}};
 };
}

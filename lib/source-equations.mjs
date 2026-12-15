// Independent, bounded parser for explicit algebraic equations in supplied text.
// No eval, model, remote retrieval, or assertion of external factual truth.
// Unsupported notation is reported as unverified, never guessed.
const fold=s=>s.normalize("NFC").toLowerCase().replace(/\s+/g," ").trim();
const escape=s=>s.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,"\\$&");
const sourceNames=v=>[v.label,...(fold(v.id)!==fold(v.label)&&new RegExp("(?:^|[^\\p{L}\\p{N}_])"+escape(fold(v.id))+"(?=$|[^\\p{L}\\p{N}_])","u").test(fold(v.label))?[v.id]:[])];
const numeric=x=>["n",x],symbol=x=>["v",x],binary=(op,a,b)=>[op,a,b];
const opMap={add:"+",subtract:"-",multiply:"*",divide:"/",min:"min",max:"max"};
function canonical(t){
 const [op,a,b]=t;if(op==="n"||op==="v")return t;
 if(op==="+"||op==="-"){
  const terms=[],visit=(q,sign)=>{if(q[0]==="+"){visit(q[1],sign);visit(q[2],sign)}else if(q[0]==="-"){visit(q[1],sign);visit(q[2],-sign)}else terms.push([sign,canonical(q)])};
  visit(t,1);return ["sum",...terms.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))];
 }
 if(op==="*"||op==="min"||op==="max"){const terms=[canonical(a),canonical(b)];terms.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));return [op,...terms];}
 return [op,canonical(a),canonical(b)];
}
const equivalent=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function parseExpression(raw,aliases){
 const s=fold(raw).replace(/[−–]/g,"-").replace(/[×·]/g,"*").replace(/÷/g,"/");
 let pos=0,count=0;const space=()=>{while(/\s/.test(s[pos]??"")&&pos<s.length)pos++};
 const take=t=>{space();if(s.startsWith(t,pos)){pos+=t.length;return true}return false};
 const error=()=>{throw Error("unsupported explicit equation syntax")};
 const atom=depth=>{if(depth>20||++count>128)error();space();
  if(take("(")){const a=expr(depth+1);if(!take(")"))error();return a}
  if(take("-"))return binary("-",numeric(0),atom(depth+1));
  for(const name of ["min","max"]){const start=pos;if(take(name)&&take("(")){const a=expr(depth+1);if(!take(","))error();const b=expr(depth+1);if(!take(")"))error();return binary(name,a,b)}pos=start}
  for(const [label,node] of aliases){if(s.startsWith(label,pos)&&!(/[\p{L}\p{N}_]/u.test(s[pos+label.length]??"")&&/[\p{L}\p{N}_]/u.test(label.at(-1)))){pos+=label.length;return node;}}
  const n=s.slice(pos).match(/^(?:\d+(?:\.\d+)?|\.\d+)/);if(n){pos+=n[0].length;return numeric(Number(n[0]))}error();
 };
 const product=d=>{let a=atom(d);for(;;){if(take("*"))a=binary("*",a,atom(d));else if(take("/"))a=binary("/",a,atom(d));else return a}};
 const expr=d=>{let a=product(d);for(;;){if(take("+"))a=binary("+",a,product(d));else if(take("-"))a=binary("-",a,product(d));else return a}};
 const tree=expr(0);space();if(pos!==s.length)error();return tree;
}
function equations(excerpt,label){
 const name=escape(fold(label));const re=new RegExp("(?:^|[.!?;。；\\n])\\s*"+name+"\\s*[=＝]\\s*","gu"),s=excerpt.normalize("NFC").toLowerCase().replace(/[^\S\n]+/g," ").trim();
 return [...s.matchAll(re)].map(m=>{const rest=s.slice(m.index+m[0].length);return rest.split(/(?:[;。；!?\n]|\.(?!\d))/u)[0].trim()});
}
export function reviewSourceEquations(model){
 if(!model.scenario)return null;
 const s=model.scenario,defs=new Map(),aliasMap=new Map(),ambiguous=new Set();
 const add=(x,node)=>{defs.set(x.id,node);for(const name of sourceNames(x)){const k=fold(name);if(aliasMap.has(k))ambiguous.add(k);aliasMap.set(k,node)}};
 for(const m of model.metrics)add(m,numeric(m.value));
 for(const v of s.inputs)add(v,symbol(v.id));
 const rows=[],matched=new Set(),formulaLabels=new Map();
 for(const f of s.formulas){
  const resolve=k=>typeof k==="number"?numeric(k):defs.get(k);
  const a=resolve(f.a),b=resolve(f.b);
  if(!a||!b)throw Error("Explain: unknown source-equation operand in "+f.id);
  const node=f.op==="percent"?binary("*",binary("/",a,b),numeric(100)):binary(opMap[f.op],a,b);
  // Check every explicit equation with this LHS, even when the author points
  // formula.source at an unrelated excerpt. Multiple contradictions fail closed.
  const aliases=[...aliasMap.entries()].filter(([k])=>!ambiguous.has(k)).sort((a,b)=>b[0].length-a[0].length);
  const candidates=model.sources.flatMap(src=>sourceNames(f).flatMap(label=>equations(src.excerpt,label).map(rhs=>({source:src.id,rhs}))));
  let verified=0,unsupported=0;
  for(const c of candidates){let ast;try{ast=parseExpression(c.rhs,aliases)}catch{unsupported++;continue}
   if(!equivalent(ast,node))throw Error("Explain: explicit source equation mismatch for "+f.label+" in "+c.source+"; supplied expression is "+c.rhs+". Do not change the equation or expected checks to force a pass.");
   const unchecked=[...formulaLabels].filter(([label,id])=>!matched.has(id)&&c.rhs.includes(label));
   if(unchecked.length){unsupported++;continue;}
   verified++;rows.push({id:f.id,source:c.source,status:"matched",expression:c.rhs});
  }
  if(verified&&!unsupported){matched.add(f.id);}
  else rows.push({id:f.id,source:f.source,status:"unverified",reason:candidates.length?"Unsupported or ambiguous equation notation":"No explicit equation with this result label"});
  add(f,node);for(const name of sourceNames(f))formulaLabels.set(fold(name),f.id);
 }
 // Matching a result's fully expanded explicit equation verifies the arithmetic
 // dependency tree for that result, not that all separate intermediate labels
 // were independently present in the source.
 const inputRanges=s.inputs.map(v=>{
  const n="([+−-]?\\d+(?:\\.\\d+)?)",unit="([^,.;。；\\n]+?)";
  const patterns=sourceNames(v).map(label=>new RegExp("(?:^|[.!?;。；\\n])\\s*"+escape(fold(label))+" ranges from "+n+" to "+n+"\\s+"+unit+",\\s*initially "+n+"\\s+"+unit+"(?:,\\s*in steps of "+n+"\\s+"+unit+")?(?=[.;。；\\n]|$)","gu"));
  let count=0,steps=0;
  for(const src of model.sources)for(const re of patterns)for(const match of src.excerpt.normalize("NFC").toLowerCase().matchAll(re)){
   const parse=s=>Number(s.replace("−","-"));
   if(parse(match[1])!==v.min||parse(match[2])!==v.max||parse(match[4])!==v.initial||match[6]&&parse(match[6])!==v.step)throw Error("Explain: input range disagrees with explicit source statement for "+v.label);
   // Unit strings are not dimensionally interpreted; simple singular/plural
   // equivalence is allowed, all other differences remain unverified.
   const norm=s=>fold(s).replace(/s$/u,"");
   if(norm(match[3])===norm(v.unit)&&norm(match[5])===norm(v.unit)&&(!match[7]||norm(match[7])===norm(v.unit))){count++;if(match[6])steps++;}
  }
  return {id:v.id,status:count&&steps?"matched":count?"partial":"unverified"};
 });
 const results=s.results.map(id=>({id,status:matched.has(id)?"matched":"unverified"}));
 return {status:results.every(r=>r.status==="matched")?"matched":"unverified",results,inputRanges,equations:rows,scope:"Exact supplied equation expression match for supported syntax only; not independent source truth, label/unit semantics, or source completeness."};
}

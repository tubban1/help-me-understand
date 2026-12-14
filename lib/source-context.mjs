// Conservative lexical guards on the supplied source only. These are not a
// semantic oracle. Preserve explicit clauses; never turn arithmetic into fact.
const fold=t=>t.normalize("NFC").toLowerCase().trim();
const qualifier=/\b(?:not|no|never|may|might|could|can|if|unless|only|cannot|without|omitted|excluded|unspecified|depends?|assum(?:e|es|ed|ption)|except|uncertain|nicht|kein(?:e|en)?|kann|wenn|ausgeschlossen|ne|pas|peut|si|sans)\b|不|未|无|可能|如果|若|仅|除非|假设|省略|取决于/u;
export const qualifiedSentence=s=>qualifier.test(fold(s));
// Keep punctuation, decimal points and line boundaries. This is a bounded
// sentence splitter, not an NLP parser; uncommon notation remains unsupported.
export function sourceSentences(s){
 const result=[];let start=0;
 for(let i=0;i<s.length;i++){const c=s[i];if(/[。！？；!?\n;]/u.test(c)||c==="."&&!(/\d/.test(s[i-1]??"")&&/\d/.test(s[i+1]??""))){const t=s.slice(start,i+1).trim();if(t)result.push(t);start=i+1;}}
 const last=s.slice(start).trim();if(last)result.push(last);return result;
}
export function relationContext(source,quote){
 const matches=sourceSentences(source).filter(s=>s.includes(quote));
 if(matches.length!==1)throw Error("Explain: each relation quote must belong to one unambiguous source clause; do not connect phrases across sentences. Use separate relations.");
 return matches[0];
}
export function preserveSourceLimits(sources,covered){
 const result=[];
 for(const src of sources)for(const q of sourceSentences(src.excerpt)){
  if(qualifiedSentence(q)&&!covered.some(t=>t.includes(q)||t.trim().replace(/[.。;；]$/u,"")===q.trim().replace(/[.。;；]$/u,""))&&!result.some(t=>t.text===q))result.push({source:src.id,text:q});
 }
 return result;
}
export function explicitPartitionBasis(excerpt){
 const all=sourceSentences(excerpt);
 // Prefer a restrictive exact affirmative clause. An explicit overlap or
 // negative declaration cancels it. The full statement remains visible.
 if(all.some(s=>/\b(?:not mutually exclusive|not disjoint|may overlap|can overlap|overlapping categories|not exhaustive)\b|并非互斥|不互斥|可能重叠|存在重叠/u.test(fold(s))))return null;
 return all.find(s=>/^(?:these |the |all )?(?:categories|groups|parts|segments) (?:are|are defined as) (?:mutually exclusive|non-overlapping|disjoint)(?: and exhaustive)?[.!。]?$/iu.test(s.trim())||/^(?:这些|各|所有)?(?:类别|分组|部分)(?:之间)?(?:相互)?(?:互斥|不重叠)(?:且穷尽)?[。.]?$/u.test(s.trim()))??null;
}
export const explicitMissing=s=>/\b(?:no measurement|not measured|missing|unavailable|not recorded|no data|not reported)\b|未测量|无测量|缺失|未记录|无数据|nicht gemessen|keine messung|non mesur|non disponible/u.test(fold(s));

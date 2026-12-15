// A rank comparison requires the same identifiable entities on each axis.
// Never pair on row order, value proximity or a shared topic alone.
export function pairedReading(doc){
 if(doc.art?.arrangement==="figure-first"||!doc.explanation||doc.steps.length||doc.explanation.goal!=="overview")return;
 const charts=doc.elements.filter(e=>e.kind==="chart");
 if(charts.length!==2||charts.some(e=>e.chart!=="horizontal"||e.w!==656))return;
 const [a,b]=charts,n=a.data.length;
 if(n<2||n>4||b.data.length!==n||!a.unit||!b.unit||a.unit===b.unit||a.x!==b.x||b.y-a.y-a.h!==16)return;
 const cols=[];
 for(const e of charts){
  const names=e.data.map(d=>d.label);
  let suffix="";
  while(names.every(t=>t.length>suffix.length+1&&t.endsWith(names[0].slice(-suffix.length-1))))suffix=names[0].slice(-suffix.length-1);
  if(!suffix.trim()||new Set(e.data.map(d=>d.value)).size!==n)return;
  const rows=[];
  for(const d of e.data){
   const key=d.label.slice(0,-suffix.length).trim();
   const hits=doc.explanation.metrics.filter(v=>v.label===d.label&&v.value===d.value&&v.unit===e.unit);
   if(!key||hits.length!==1||!Number.isFinite(d.value)||d.label.length>8||String(d.value).length+e.unit.length>9)return;
   rows.push({...d,key,metric:hits[0]});
  }
  if(new Set(rows.map(r=>r.key)).size!==n)return;
  cols.push(rows.sort((u,v)=>v.value-u.value));
 }
 const pairs=[];
 for(const l of cols[0]){
  const j=cols[1].findIndex(r=>r.key===l.key);
  if(j<0)return;
  const m=l.metric,r=cols[1][j].metric;
  const q=m.quote.length>=r.quote.length?m.quote:r.quote;
  if(m.source!==r.source||!q.includes(l.key)||!q.includes(m.quote)||!q.includes(r.quote)||cols[0].some(x=>x!==l&&q.includes(x.key)))return;
  pairs.push(j);
 }
 return {a,b,cols,pairs};
}

// Uniform symbolic marks, never inferred physical positions or measurements.
export function markField(n,arrangement){
 if(!Number.isInteger(n)||n<2||n>72)throw RangeError("Expected 2–72 marks");
 if(arrangement==="spiral"){
  const turn=Math.PI*(3-Math.sqrt(5));
  const points=Array.from({length:n},(_,i)=>{
   const a=i*turn,r=108*Math.sqrt((i+.55)/(n-.45));
   return {x:180+r*Math.cos(a),y:176+r*Math.sin(a),angle:a*180/Math.PI+90};
  });
  const nearest=Math.min(...points.slice(1).flatMap((p,i)=>points.slice(0,i+1).map(q=>Math.hypot(p.x-q.x,p.y-q.y))));
  return points.map(p=>({...p,size:Math.min(39,nearest*.70)}));
 }
 const arc=arrangement==="arc";
 const {cols,rows}=Array.from({length:n},(_,i)=>{
  const cols=i+1,rows=Math.ceil(n/cols);
  return {cols,rows,cost:Math.abs(Math.log(cols/rows/(arc?1.65:1.24)))+(cols*rows-n)/cols*.7};
 }).sort((a,b)=>a.cost-b.cost)[0];
 const pitch=Math.min(74,318/cols,(arc?198:253)/rows);
 return Array.from({length:n},(_,i)=>{
  const row=Math.floor(i/cols),count=Math.min(cols,n-row*cols);
  const dx=(i%cols-(count-1)/2)*pitch;
  return {x:180+dx,y:(arc?198:175)+(row-(rows-1)/2)*pitch-(arc?dx*dx*.0016:0),angle:arc?-dx*.12:0,size:pitch*(arc?.81:.96)};
 });
}

// A bounded closed polygon. No CSS, SVG markup or external references.
export function silhouette(s){
 if(typeof s!=="string"||s.length>200||!/^\d{1,3},\d{1,3}( \d{1,3},\d{1,3}){2,23}$/.test(s))return;
 const pts=s.split(" ").map(p=>p.split(",").map(Number));
 if(pts.flat().some(n=>n>100))return;
 const det=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
 const edges=pts.map((a,i)=>[a,pts[(i+1)%pts.length]]);
 for(const [i,[a,b]] of edges.entries()){
  for(let j=i+2;j<edges.length;j++){
   if(!i&&j===edges.length-1)continue;
   const [c,d]=edges[j];
   if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],d[k])||Math.max(c[k],d[k])<Math.min(a[k],b[k])))continue;
   if(det(a,b,c)*det(a,b,d)<=0&&det(c,d,a)*det(c,d,b)<=0)return;
  }
 }
 if(Math.abs(edges.reduce((sum,[a,b])=>sum+det([0,0],a,b),0))<4000)return;
 return pts.map(p=>p.map(n=>2+.36*n).join(",")).join(" ");
}

// Sample a single closed outline. Ignore tangencies, shared vertices and
// compound paths. This is a review hint, never a validity constraint.
const side = ([x,y],[u,v],[a,b]) => (u-x)*(b-y)-(v-y)*(a-x);
const opposite = (a,b) => (a>1e-8 && b< -1e-8) || (b>1e-8 && a< -1e-8);

export function crossing(commands) {
  if (commands?.[0]?.op !== "M" || commands.at(-1).op !== "Z" ||
      commands.slice(1,-1).some(c => c.op==="M" || c.op==="Z")) return;
  const points=[commands[0].to], owners=[0];
  for (let i=1;i<commands.length;i++) {
    const {control:b,control2:c,to}=commands[i], a=points.at(-1), d=to??points[0];
    const steps=b?15:1;
    for(let k=1;k<=steps;k++) {
      const t=k/steps,s=1-t;
      const p=k===steps?d:a.map((v,j)=>c
        ? s**3*v+3*s*s*t*b[j]+3*s*t*t*c[j]+t**3*d[j]
        : s*s*v+2*s*t*b[j]+t*t*d[j]);
      const q=points.at(-1);
      for(let j=1;j<points.length-1;j++) {
        const u=points[j-1],v=points[j];
        if (Math.max(u[0],v[0])<Math.min(q[0],p[0]) || Math.min(u[0],v[0])>Math.max(q[0],p[0])) continue;
        if(opposite(side(u,v,q),side(u,v,p)) && opposite(side(q,p,u),side(q,p,v))) return [owners[j],i];
      }
      points.push(p);
      owners.push(i);
    }
  }
}

import {silhouette} from "./unit-silhouette.mjs";
import {z} from "zod";
import {vectorD} from "./motion-primitives.mjs";
const n=(a,b)=>z.number().finite().min(a).max(b),integer=(a,b)=>n(a,b).int(),hex=z.string().regex(/^#[0-9a-fA-F]{6}$/),point=z.tuple([n(0,100),n(0,100)]);
const command=z.discriminatedUnion("op",[z.object({op:z.literal("M"),to:point}).strict(),z.object({op:z.literal("L"),to:point}).strict(),z.object({op:z.literal("Q"),control:point,to:point}).strict(),z.object({op:z.literal("C"),control:point,control2:point,to:point}).strict(),z.object({op:z.literal("Z")}).strict()]);
export const glyphSchema=z.discriminatedUnion("shape",[
 z.object({shape:z.literal("ellipse"),aspect:n(.15,1).default(1)}).strict(),
 z.object({shape:z.literal("rect"),aspect:n(.15,1).default(1),radius:n(0,.5).default(0)}).strict(),
 z.object({shape:z.literal("vector"),commands:z.array(command).min(2).max(24)}).strict()
]);
export const arrangementSchema=z.discriminatedUnion("type",[
 z.object({type:z.literal("grid"),columns:integer(1,40).optional(),stagger:n(0,.5).default(0)}).strict(),
 z.object({type:z.literal("lattice"),columns:integer(1,40),rows:integer(1,40)}).strict(),
 z.object({type:z.literal("radial"),rings:integer(1,12).default(1),inner:n(0,.95).default(.25),phase:n(-360,360).default(0)}).strict(),
 z.object({type:z.literal("spiral"),turns:n(.25,12).default(3),inner:n(0,.95).default(.05),phase:n(-360,360).default(0)}).strict(),
 z.object({type:z.literal("phyllotaxis"),phase:n(-360,360).default(0)}).strict(),
 z.object({type:z.literal("scatter"),seed:integer(0,2147483647).default(1)}).strict(),
 z.object({type:z.literal("along"),points:z.array(point).min(2).max(24)}).strict()
]);
export const appearanceSchema=z.object({colors:z.array(hex).min(1).max(12).optional(),colorMode:z.enum(["cycle","gradient"]).default("cycle"),size:n(.005,.65).default(.12),endSize:n(.005,.65).optional(),opacity:n(.1,1).default(1),endOpacity:n(.1,1).optional(),rotation:z.enum(["fixed","radial","tangent"]).default("fixed"),angle:n(-360,360).default(0),stroke:hex.optional(),strokeWidth:n(0,.15).default(0),fill:z.enum(["solid","none"]).default("solid")}).strict();
export const repeatFields={label:z.string().trim().min(1).max(80),role:z.enum(["count","decorative"]),unit:z.string().trim().min(1).max(28).optional(),count:integer(0,240).nullable(),glyph:glyphSchema,arrangement:arrangementSchema,appearance:appearanceSchema.default(appearanceSchema.parse({}))};
export const artSchema=z.object({light:z.enum(["warm","cool"]).optional(),unitMark:z.string().max(200).refine(s=>!!silhouette(s),"Use 3-24 noncrossing x,y points from 0 to 100 filling at least 20% of the square").optional(),arrangement:z.enum(["figure-first","arc","spiral"]).optional(),paper:hex,ink:hex,font:z.enum(["system","serif","mono"]).default("system"),texture:z.enum(["none","dot","hatch","grain"]).default("none"),textureStrength:n(.015,.12).default(.035),palette:z.object({muted:hex.optional(),green:hex.optional(),amber:hex.optional(),red:hex.optional(),blue:hex.optional(),violet:hex.optional()}).strict().optional(),stroke:n(.5,8).optional(),roughness:n(0,2).optional(),bowing:n(0,1.5).optional(),wash:n(.02,.35).optional(),seed:integer(0,2147483647).default(1)}).strict();
export const luminance=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
export const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
export function validateArt(a){if(a&&contrast(a.paper,a.ink)<4.5)throw Error("Creative canvas ink must have at least 4.5:1 contrast with paper");if(a?.palette)for(const [key,c] of Object.entries(a.palette))if(c&&contrast(a.paper,c)<4.5)throw Error("Authored tone "+key+" must have at least 4.5:1 contrast with paper");}
export function seedRandom(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
export function validateRepeat(e){
 if(e.w<100||e.h<100)throw Error("Repeat area too small: "+e.id);
 if(e.role==="count"&&!e.unit)throw Error("Count repeats need an explicit unit");
 if(e.arrangement.type==="lattice"&&(e.role!=="count"||e.arrangement.columns*e.arrangement.rows>240||(e.count??0)>e.arrangement.columns*e.arrangement.rows))throw Error("Fixed lattice requires exact count and capacity <= 240: "+e.id);
 if(e.arrangement.type==="lattice"&&e.appearance.rotation!=="fixed")throw Error("Fixed lattice requires fixed rotation");
 if(e.role==="decorative"&&(e.unit||e.count===null||e.refs.length))throw Error("Decorative repeats cannot carry quantitative units, missing count or evidence");
 if(e.glyph.shape==="vector"){let open=false,draw=false;for(const c of e.glyph.commands){if(c.op==="M")open=true;else if(!open)throw Error("Glyph path requires a move");else if(c.op==="Z")open=false;else draw=true;}if(!draw)throw Error("Glyph path requires drawing");}
 if(e.arrangement.type==="along"&&!e.arrangement.points.some((p,i,a)=>i&&Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>0))throw Error("Repeat path has zero length");
 if(e.appearance.fill==="none"&&(!e.appearance.stroke||!e.appearance.strokeWidth))throw Error("Outline glyph needs a visible stroke");
 if(e.role==="count"&&e.appearance.opacity<.8)throw Error("Count marks require opacity of at least 0.8");
 if(e.role==="count"&&(e.appearance.endSize!==undefined&&e.appearance.endSize!==e.appearance.size||e.appearance.endOpacity!==undefined&&e.appearance.endOpacity!==e.appearance.opacity))throw Error("Equal count marks must have equal size and opacity");
 // Irregular scatter can overlap exact marks; require an ordered arrangement for exact encoding.
 if(e.role==="count"&&e.arrangement.type==="scatter")throw Error("Scatter is decorative only; use ordered count layout");
 // Count labels must always remain legible; reject invisible/zero-size marks and degenerate layouts.
 if(e.role==="count"&&e.count>0){const marks=repeatInstances(e);if(marks.length!==e.count||marks.some(m=>m.size<2))throw Error("Count marks too small or crowded: "+e.id)}
}
export const mixColor=(a,b,t)=>"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0")).join("");
const TAU=2*Math.PI;
function along(points,t){const lens=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));let d=t*lens.reduce((a,b)=>a+b,0);for(let i=0;i<lens.length;i++){const l=lens[i];if(l&&d<=l){let q=d/l;return [points[i][0]+(points[i+1][0]-points[i][0])*q,points[i][1]+(points[i+1][1]-points[i][1])*q]}d-=l}return points.at(-1)}
export function repeatInstances(e,fallback="#526b79"){
 const count=e.count??0;if(!count)return [];const a=e.arrangement,b=e.appearance,areaH=e.h-(e.role==="count"?46:0),W=e.w,H=areaH,m=Math.min(W,H),maxSize=m*Math.max(b.size,b.endSize??b.size),pad=maxSize*Math.SQRT2*(1+Math.max(b.strokeWidth,e.role==="count"?.08:0))/2+2,halfX=Math.max(0,W/2-pad),halfY=Math.max(0,H/2-pad),r=Math.min(halfX,halfY),rand=seedRandom(a.seed??0);
 // A fixed-capacity lattice preserves slot coordinates and symbol size even as a bound count changes.
 // Every slot has a conservative square clearance; empty slots are not drawn as quantitative marks.
 if(a.type==="lattice"){
  const dx=W/a.columns,dy=H/a.rows,unit=Math.min(dx,dy),size=Math.min(m*b.size,(unit-4)/(Math.SQRT2*(1+Math.max(b.strokeWidth,.08))+.08));
  if(count>a.columns*a.rows||size<2)return [];
  const colors=b.colors??[fallback];return Array.from({length:count},(_,i)=>({x:(i%a.columns+.5)*dx,y:(Math.floor(i/a.columns)+.5)*dy,size,angle:b.angle,opacity:b.opacity,color:b.colorMode==="gradient"?(()=>{const t=i/Math.max(1,a.columns*a.rows-1)*(colors.length-1),k=Math.floor(t);return mixColor(colors[k],colors[Math.min(k+1,colors.length-1)],t-k)})():colors[i%colors.length]}));
 }
 const points=Array.from({length:count},(_,i)=>{let t=count===1?.5:i/(count-1),x=0,y=0,angle=0;
  if(a.type==="grid"){const cols=Math.min(count,a.columns??Math.max(1,Math.ceil(Math.sqrt(count*W/H)))),rows=Math.ceil(count/cols),row=Math.floor(i/cols),col=i%cols;let actual=Math.min(cols,count-row*cols),dx=(col-(actual-1)/2)/(Math.max(1,cols-1)+a.stagger)*2*halfX;x=Math.max(-halfX,Math.min(halfX,dx+(row%2?a.stagger*halfX/Math.max(1,cols-1):0)));y=rows===1?0:(row/(rows-1)*2-1)*halfY;}
  if(a.type==="radial"){const rings=Math.min(a.rings,count),ring=i%rings,index=Math.floor(i/rings),n=Math.floor((count-1-ring)/rings)+1;angle=TAU*(index/n+a.phase/360+(ring%2)/Math.max(1,n*2));const rr=r*(rings===1?1:a.inner+(1-a.inner)*ring/(rings-1));x=Math.cos(angle)*rr;y=Math.sin(angle)*rr;}
  if(a.type==="spiral"||a.type==="phyllotaxis"){angle=(a.phase??0)/360*TAU+(a.type==="spiral"?t*a.turns*TAU:i*2.399963229728653);const rr=r*(a.type==="spiral"?a.inner+(1-a.inner)*t:Math.sqrt((i+.5)/count));x=Math.cos(angle)*rr;y=Math.sin(angle)*rr;}
  if(a.type==="scatter"){x=(rand()*2-1)*halfX;y=(rand()*2-1)*halfY;}
  if(a.type==="along"){const p=along(a.points.map(([x,y])=>[(x/50-1)*halfX,(y/50-1)*halfY]),t);[x,y]=p;}
  if(count===1){x=0;y=0;}const colors=b.colors??[fallback],pos=t*(colors.length-1),k=Math.floor(pos),color=b.colorMode==="gradient"?mixColor(colors[k],colors[Math.min(k+1,colors.length-1)],pos-k):colors[i%colors.length];
  return {x:W/2+x,y:H/2+y,size:m*(b.size+((b.endSize??b.size)-b.size)*t),angle:b.angle+(b.rotation==="fixed"?0:Math.atan2(y,x)*180/Math.PI+(b.rotation==="tangent"?90:0)),opacity:b.opacity+((b.endOpacity??b.opacity)-b.opacity)*t,color};
 });
 // Equal-count marks remain disjoint (conservative circumscribed square incl. stroke). Shrink uniformly, never discard marks.
 if(e.role==="count"){let min=Infinity;for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)min=Math.min(min,Math.hypot(points[i].x-points[j].x,points[i].y-points[j].y));const safe=min/(Math.SQRT2*(1+Math.max(b.strokeWidth,.08))+.08);for(const p of points)p.size=Math.min(p.size,safe);}
 return points;
}
export function glyphPath(g){return g.shape==="vector"?vectorD(g.commands,1,1):null}

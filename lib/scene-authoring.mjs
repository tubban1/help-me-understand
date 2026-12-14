// Shared author-facing geometry for advanced artboards and quick explanations.
// Native scenePartSchema is the canonical renderer representation, not a second
// authoring vocabulary. No SVG strings, executable code or inferred geometry.
import {z} from "zod";
import {scenePartSchema,validateSceneArt} from "./scene-art.mjs";
const n=(a,b)=>z.number().finite().min(a).max(b),hex=z.string().regex(/^#[0-9a-fA-F]{6}$/),coord=n(0,100),extent=n(1,100);
const point=z.tuple([coord,coord]),box=z.tuple([coord,coord,extent,extent]);
export const sceneGradientSchema=z.object({colors:z.array(hex).min(2).max(8),angle:n(-360,360).default(90)}).strict();
const path=z.array(z.union([z.tuple([z.literal("M"),point]),z.tuple([z.literal("L"),point]),z.tuple([z.literal("Q"),point,point]),z.tuple([z.literal("C"),point,point,point]),z.tuple([z.literal("Z")])])).min(2).max(40);
const curve=z.object({points:z.array(point).min(3).max(32),closed:z.boolean().default(true),tension:n(0,1).default(.65)}).strict();
const authorParts=scenePartSchema.options.map(v=>{
 const kind=v.shape.kind.value;
 const base=v.omit({x:true,y:true,w:true,h:true}).extend({box});
 if(kind==="actor")return base.extend({role:z.literal("actor").default("actor")}).strict();
 const paint=base.omit({color:true}).extend({role:z.enum(["object","environment"]).default("object"),fill:z.union([hex,z.literal("none")]).optional(),gradient:sceneGradientSchema.optional()});
 return kind==="vector"?paint.omit({commands:true}).extend({kind:z.literal("path"),points:z.array(point).min(2).max(38).optional(),closed:z.boolean().optional(),path:path.optional(),curve:curve.optional()}).strict():paint.strict();
});
export const sceneAuthorPartSchema=z.discriminatedUnion("kind",authorParts);
// Public tool discovery uses one small non-union record; runtime still validates
// the discriminated author schema and canonical geometry for every part.
const wirePoint=z.array(coord).length(2);
export const sceneAuthorWirePart=z.object({
 id:z.string().regex(/^[A-Za-z0-9_-]{1,48}$/),
 kind:z.enum(["rect","ellipse","path","actor"]),
 box:z.array(coord).length(4).describe("Local [x,y,w,h], 0–100."),
 role:z.enum(["object","environment","actor"]).optional(),
 fill:z.string().optional().describe("#RRGGBB or none. Omit for gradient/paint."),
 gradient:sceneGradientSchema.optional(),
 points:z.array(wirePoint).min(2).max(38).optional().describe("Local vertices; 2 open, 3+ closed unless closed:false."),
 closed:z.boolean().optional().describe("Only for points; closed needs 3+."),
 path:z.array(z.array(z.unknown()).min(1).max(4)).min(2).max(40).optional().describe('M/L point; Q control,end; C controls,end; Z alone.'),
 curve:z.object({points:z.array(wirePoint).min(3).max(32),closed:z.boolean().optional(),tension:n(0,1).optional()}).strict().optional(),
 stroke:hex.optional(),strokeWidth:n(0,6).optional(),opacity:n(.1,1).optional(),radius:n(0,25).optional().describe("Rect corner radius."),clipTo:z.string().optional(),paint:z.record(z.string(),z.unknown()).optional(),
 label:z.string().trim().min(1).max(100).optional().describe("Required for actor."),
 skin:hex.optional(),clothing:hex.optional(),ink:hex.optional(),hair:hex.optional(),
 head:n(.75,1.2).optional(),expression:z.enum(["smile","curious","surprised","neutral"]).optional(),hairStyle:z.enum(["crop","bob","none"]).optional(),
 arms:z.array(wirePoint).length(2).optional().describe("Actor: two arm endpoints."),
 feet:z.array(wirePoint).length(2).optional().describe("Actor: two foot endpoints.")
}).strict().superRefine((p,ctx)=>{
 const malformedClose=p.path?.findIndex(a=>a[0]==="Z"&&a.length!==1)??-1;
 if(malformedClose>=0){ctx.addIssue({code:"custom",path:["path",malformedClose],message:'Close command must be ["Z"] with no second item.'});return;}
 const parsed=sceneAuthorPartSchema.safeParse(p);
 if(!parsed.success){for(const i of parsed.error.issues)ctx.addIssue({code:"custom",path:i.path,message:i.message});return;}
 const issue=partChoiceError(parsed.data);if(issue)ctx.addIssue({code:"custom",path:[],message:issue});
}).describe("Path: one of points/path/curve. Actor needs label,skin,clothing,ink,hair,arms,feet, no paint.");
export const sceneAuthorExample=[
 {id:"form",kind:"ellipse",box:[10,10,80,80],gradient:{colors:["#21475B","#87B8B2"],angle:30}},
 {id:"highlight",kind:"path",box:[20,15,60,50],path:[["M",[0,70]],["Q",[50,0],[100,70]]],fill:"none",stroke:"#FFFFFF",strokeWidth:1.5,clipTo:"form"}
];
export function smoothContour({points,closed=true,tension=.65}){
 const N=points.length,seen=new Set(points.map(p=>p.join(",")));
 if(seen.size!==N)throw Error("Curve points must be distinct; do not repeat the first point to close");
 const at=i=>points[closed?(i+N)%N:Math.max(0,Math.min(N-1,i))],clamp=x=>Math.max(0,Math.min(100,x)),commands=[{op:"M",to:points[0]}];
 for(let i=0;i<(closed?N:N-1);i++){const [a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)];commands.push({op:"C",control:b.map((v,k)=>clamp(v+(c[k]-a[k])*tension/6)),control2:c.map((v,k)=>clamp(v-(d[k]-b[k])*tension/6)),to:c});}
 if(closed)commands.push({op:"Z"});return commands;
}
export function gradientPaint(g){const a=g.angle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),r=50/Math.max(Math.abs(dx),Math.abs(dy)),clamp=v=>Math.max(0,Math.min(100,v));return {type:"linear",from:[clamp(50-r*dx),clamp(50-r*dy)],to:[clamp(50+r*dx),clamp(50+r*dy)],stops:g.colors.map((color,i,colors)=>({color,at:i/(colors.length-1),opacity:1}))};}
function partChoiceError(p){
 if(p.kind==="path"&&[p.points,p.path,p.curve].filter(Boolean).length!==1)return "Scene path requires exactly one of points, path or curve: "+p.id;
 if(p.closed!==undefined&&!p.points)return "closed applies only to points: "+p.id;
 if(p.points&&p.closed===true&&p.points.length<3)return "Closed polygon requires at least three points: "+p.id;
 if(p.points&&p.points.length===2&&(!p.stroke||p.strokeWidth===0))return "Two-point line requires visible stroke: "+p.id;
 if([p.fill!==undefined,!!p.gradient,!!p.paint].filter(Boolean).length>1)return "Scene part requires exactly one of fill, paint or gradient: "+p.id;
 return null;
}
export function lowerSceneParts(raw){
 const parts=raw.map(v=>{
  const p=sceneAuthorPartSchema.parse(v),{box:[x,y,w,h],points,path,curve,gradient,fill,closed,...rest}=p;
  const error=partChoiceError(p);if(error)throw Error(error);
  return scenePartSchema.parse({...rest,kind:p.kind==="path"?"vector":p.kind,x,y,w,h,...(fill!==undefined?{color:fill}:{}),...(gradient?{paint:gradientPaint(gradient)}:{}),...(points?{commands:[...points.map((to,i)=>({op:i?"L":"M",to})),...((closed??points.length>=3)?[{op:"Z"}]:[])]}:path?{commands:path.map(([op,...a])=>op==="Z"?{op}:op==="C"?{op,control:a[0],control2:a[1],to:a[2]}:op==="Q"?{op,control:a[0],to:a[1]}:{op,to:a[0]})}:curve?{commands:smoothContour(curve)}:{})});
 });
 validateSceneArt({kind:"sceneGroup",w:180,h:140,parts});
 return parts;
}

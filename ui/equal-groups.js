import {silhouette} from "../lib/unit-silhouette.mjs";
const colors=["#e56245","#f6af40","#79bb75","#2eb4ad","#5798eb","#ac80d7"];
export function groupView(plan,art,question){
 const points=silhouette(art?.unitMark);
 const {groups,size,f,shape}=plan;
 const section=document.createElement("section"),title=document.createElement("div"),eq=document.createElement("strong");
 section.className="equal-groups";
 const svg=(tag,attrs,parent)=>{
  const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  parent.append(el);return el;
 };
 title.append(document.createTextNode(question||f.label),eq);section.append(title);
 const cols=Math.min(groups.max,Math.ceil(Math.sqrt(groups.max*1.6))),rows=Math.ceil(groups.max/cols);
 const w=640/cols,h=rows===1?158:124;
 const canvas=svg("svg",{viewBox:"0 0 640 "+rows*h,"aria-hidden":"true"},section);
 const slots=Array.from({length:groups.max},(_,i)=>{
  const slot=svg("g",{transform:"translate("+(i%cols*w+5)+" "+(Math.floor(i/cols)*h+5)+")"},canvas);
  svg("rect",{width:w-10,height:h-10,rx:12,stroke:"#59777b",fill:"none","stroke-dasharray":"4 6"},slot);
  const box=svg("g",{"data-group":i+1},slot);
  svg("rect",{y:3,width:w-10,height:h-10,rx:5,fill:"#000",opacity:.3},box);
  svg("rect",{width:w-10,height:h-10,rx:5,fill:"#f4ecdb",stroke:"#fffcf6"},box);
  const nc=Math.min(size.max,shape==="pencil"?8:4),nr=Math.ceil(size.max/nc),dx=Math.min((w-26)/nc,shape==="pencil"?26:50),dy=(h-24)/nr;
  const marks=Array.from({length:size.max},(_,j)=>{
   const x=(w-10)/2+(j%nc-(nc-1)/2)*dx,y=7+(Math.floor(j/nc)+.5)*dy;
   const color=colors[j%colors.length],s=Math.min(dx/20,dy/88);
   const mark=svg("g",{"data-unit":j+1,transform:"translate("+x+" "+y+")"},box);
   if(points){
    svg("polygon",{points,transform:"scale("+Math.min(dx,dy)/46+") translate(-20 -20)",fill:color,stroke:"#1f3642","stroke-width":.8},mark);
   }else if(shape==="pencil"){
    const pen=svg("g",{transform:"scale("+s+")"},mark);
    svg("path",{d:"M-7 -26L0 -42L7 -26Z",fill:"#c39866"},pen);
    svg("path",{d:"M-3 -35L0 -42L3 -35Z",fill:"#152f39"},pen);
    svg("rect",{x:-7,y:-26,width:14,height:66,rx:2,fill:color},pen);
    svg("path",{d:"M2 -26H7V39H2Z",fill:"#102837",opacity:.18},pen);
    svg("path",{d:"M-7 30H7",stroke:"#fff","stroke-width":3},pen);
   }else if(shape==="paper"){
    const sheet=svg("g",{transform:"scale("+Math.min(dx/34,dy/39)+")"},mark);
    svg("rect",{x:-12,y:-15,width:26,height:34,fill:"#3a2e29",opacity:.18},sheet);
    svg("rect",{x:-13,y:-17,width:26,height:34,fill:"#fff",stroke:"#9c9487"},sheet);
    svg("rect",{x:-11,y:-15,width:22,height:27,fill:"#e8f0e9"},sheet);
    svg("circle",{cx:4,cy:-7,r:5,fill:color},sheet);
    svg("path",{d:"M-11 6L-3 -5L2 0L6 -3L11 3V12H-11Z",fill:"#92bab3"},sheet);
    svg("path",{d:"M-10 12V6L-4 -3L1 5L6 1L10 5V12Z",fill:"#236067"},sheet);
   }else svg("circle",{r:Math.min(dx,dy)*.37,fill:color,stroke:"#22333c","stroke-width":1},mark);
   return mark;
  });
  return {box,marks,nc,dx,dy};
 });
 function update(values){
  const a=values[groups.id],b=size.fixed??values[size.id],n=values[f.id];
  section.hidden=n!==a*b||!Number.isSafeInteger(n);
  if(section.hidden)return;
  eq.textContent=a+" × "+b+" = "+n+" "+f.unit;
  slots.forEach(({box,marks,nc,dx,dy},i)=>{
   box.setAttribute("display",i<a?"inline":"none");
   marks.forEach((mark,j)=>{
    mark.setAttribute("display",j<b?"inline":"none");
    if(j>=b)return;
    const row=Math.floor(j/nc),n=Math.min(nc,b-row*nc);
    const x=(w-10)/2+(j%nc-(n-1)/2)*dx;
    const y=(h-10)/2+(row-(Math.ceil(b/nc)-1)/2)*dy;
    mark.setAttribute("transform","translate("+x+" "+y+")");
   });
  });
 }
 return {section,update};
}

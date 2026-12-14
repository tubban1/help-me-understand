// A measured span has one baseline and an exact end. Interior lines are texture.
export function inkSpan({svg,g,start,end,y,h,w,ink,paper,index,unit}){
 const x=Math.min(start,end),width=Math.abs(end-start);
 g.append(svg("line",{x1:2,x2:w-2,y1:y+h/2,y2:y+h/2,stroke:ink,"stroke-opacity":.2,"stroke-width":1}));
 if(!width)return;
 const plot=svg("g",{"data-chart-row-bar":index,"aria-hidden":"true"});
 plot.append(svg("rect",{x,y,width,height:h,fill:ink}));
 const phase=Array.from(unit).reduce((v,c)=>v+c.codePointAt(0),0)%13;
 // Engraving follows the quantitative axis without changing its outer contour.
 for(let j=1;j<8&&width>25;j++){
  let d="";
  for(let i=0;i<=56;i++){
   const t=i/56,a=j/8,bend=Math.sin(Math.PI*a)*.25*Math.sin(t*7+phase+a*2);
   d+=(i?"L":"M")+(x+t*width).toFixed(2)+" "+(y+h*(a+bend)).toFixed(2);
  }
  plot.append(svg("path",{d,fill:"none",stroke:paper,"stroke-opacity":.55,"stroke-width":.88}));
 }
 if(width>12)plot.append(svg("line",{x1:end-(end-start>0?5:-5),x2:end-(end-start>0?5:-5),y1:y,y2:y+h,stroke:paper,"stroke-width":2}));
 g.append(plot);
}
export function editorialText({e,g,theme,svg,mode}){
 const txt=g.querySelector("text");if(!txt||e.lettering)return;
 const accent=theme.tones.green;
 if(e.id==="status"){
  const size=+txt.getAttribute("font-size");
  if(e.text.length<23){
   const advance=Array.from(e.text).reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.7),0)*size;
   if(advance<e.w-70){
    txt.setAttribute("transform","translate(22 0)");
    txt.setAttribute("fill",accent);
    g.append(svg("circle",{cx:7,cy:size*.6,r:6,fill:accent}));
    g.append(svg("path",{d:"M"+(advance+40)+" "+size*.6+"H"+e.w,fill:"none",stroke:accent,"stroke-opacity":.4}));
   }
  }
 }
 if(e.id==="question")txt.setAttribute("font-weight",650);
 if(e.id==="takeaway"||e.id.startsWith("beat_note_")){
  txt.setAttribute("font-weight",800);
  if(mode==="brief")txt.setAttribute("letter-spacing","-.018em");
 }
 if(e.id==="arrival_count"||e.id.startsWith("beat_current_"))txt.setAttribute("font-weight",750);
}
// Two columns are independently ranked. Ribbon width is constant, never a value.
export function drawRanks({svg,g,e,plan,theme,language}){
 const {a,b,cols,pairs}=plan,side=e===a?0:1,h=b.y+b.h-a.y,w=a.w;
 const pitch=(h-66)/pairs.length,center=i=>52+(i+.5)*pitch;
 const colors=["green","blue","amber","violet"].map(k=>theme.tones[k]);
 const layer=svg("g",{transform:"translate(0 "+(a.y-e.y)+")","data-ranking":side,"pointer-events":"none"});
 g.append(layer);
 const text=(x,y,str,size,weight,fill,anchor="start")=>layer.append(svg("text",{x,y,fill,"font-size":size,"font-weight":weight,"text-anchor":anchor},str));
 if(!side){
  text(0,24,({zh:"两列各按数值从高到低排列",en:"Ranked high to low within each column",fr:"Ordre décroissant par colonne",de:"Spalten jeweils absteigend"})[language],19,550,theme.tones.muted);
  layer.append(svg("path",{d:"M0 42H656",stroke:theme.tones.muted,opacity:.32}));
  for(const [i,j] of pairs.entries()){
   const y=center(i),z=center(j),ink=colors[i];
   const curve=(d)=>"M202 "+(y+d)+" C320 "+(y+d)+" 336 "+(z+d)+" 454 "+(z+d);
   layer.append(svg("path",{d:curve(0),stroke:theme.paper,"stroke-width":36,fill:"none"}));
   for(let k=-6;k<=6;k++)layer.append(svg("path",{d:curve(k*2.25),stroke:ink,fill:"none","stroke-width":k%3===0?2:1.1}));
  }
 }
 cols[side].forEach((d,i)=>{
  const ink=colors[side?pairs.indexOf(i):i],y=center(i),x=side?w:0;
  const align=side?"end":"start",value=String(d.value)+" "+e.unit;
  text(x,y-12,d.label,22,550,theme.tones.ink,align);
  text(x,y+33,value,Math.min(40,180/Array.from(value).reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.63),0)),800,ink,align);
  layer.append(svg("circle",{cx:side?454:202,cy:y,r:14,fill:ink}),svg("circle",{cx:side?454:202,cy:y,r:6,fill:theme.paper}));
 });
}

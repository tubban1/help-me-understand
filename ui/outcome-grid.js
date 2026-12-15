import {outcomeGrid} from "../lib/understanding-checks.mjs";
import {evaluate} from "../lib/presentation.mjs";

// Hue density encodes magnitude. The ring and axis accents encode selection.
export function drawOutcomeGrid({g,e,model,values,svg,ink,language}){
 const data=outcomeGrid(model,values,e,evaluate);
 if(!data)return false;
 const {xs,ys,rows,x,y,min,max,selectedX,selectedY}=data;
 const label=v=>v.label+(v.unit?" · "+v.unit:"");
 const result=e.response.resultLabel+(e.unit?" · "+e.unit:"");
 const fmt=n=>n.toLocaleString(language,{maximumFractionDigits:5,useGrouping:false});
 const left=76,top=51,dx=(e.w-left-8)/xs.length,dy=(e.h-top-72)/ys.length;
 const small=Math.min(dx,dy);
 const text=(t,X,Y,size,weight,color=ink,anchor="middle")=>g.append(svg("text",{x:X,y:Y,"text-anchor":anchor,"font-size":size,"font-weight":weight,fill:color},t));
 const length=t=>[...t].reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.63),0);
 if(length(result)>17||length(label(y))>16||length(label(x))>29||rows.flat().some(v=>fmt(v).length*13>dx-14))return false;
 text(label(y)+" ↑",8,26,20,600,ink,"start");
 text(result,e.w-8,26,21,700,ink,"end");
 ys.forEach((b,j)=>{
  const cy=top+(j+.5)*dy;
  text(fmt(b),left-15,cy+6,18,b===selectedY?800:500,ink,"end");
  xs.forEach((a,i)=>{
   const v=rows[j][i],active=a===selectedX&&b===selectedY;
   const cx=left+(i+.5)*dx,t=(v-min)/(max-min);
   const colors=["#edf4ef","#d7ebe3","#b8dfd4","#85ccbd","#52b6ad","#197672","#126560","#084c4d","#073536"];
   const shade=Math.round(t*(colors.length-1));
   const cell=svg("rect",{x:cx-dx/2+2,y:cy-dy/2+2,width:dx-4,height:dy-4,rx:5,fill:colors[shade],
    "data-grid-x":a,"data-grid-y":b,"data-grid-value":v,
    ...(b===selectedY?{"data-response-input":a,"data-response-value":v,"data-response-current":String(active)}:{})});
   cell.append(svg("title",{},x.label+" "+fmt(a)+", "+y.label+" "+fmt(b)+" → "+fmt(v)+" "+e.unit));
   g.append(cell);
   if(active)g.append(svg("rect",{x:cx-dx/2+3,y:cy-dy/2+3,width:dx-6,height:dy-6,rx:5,stroke:ink,"stroke-width":4,fill:"none"}),svg("rect",{x:cx-dx/2+6,y:cy-dy/2+6,width:dx-12,height:dy-12,rx:2,stroke:"#fff","stroke-width":2,fill:"none"}));
   text(fmt(v),cx,cy+6,Math.min(22,small*.50),active?850:600,shade>=5?"white":"#092e31");
  });
 });
 xs.forEach((a,i)=>text(fmt(a),left+(i+.5)*dx,e.h-45,18,a===selectedX?800:500));
 text(label(x)+" →",e.w/2,e.h-10,20,600);
 return true;
}

// Authored visual control for a fictional line. Never used for mode selection.
export function arrivalStudy(){
 const blue="#132E44",steel="#38647A",pale="#C1DAD9",cream="#FFF9E9",red="#E64C24";
 const r=(id,box,fill,radius=0)=>({id,kind:"rect",box,fill,radius});
 const dot=(id,box,fill)=>({id,kind:"ellipse",box,fill});
 const parts=[
  r("wall",[0,0,100,100],"#DFEFEC"),r("floor",[0,78,100,22],pale),
  r("rail",[0,20,100,2],pale),r("support",[11,70,4,18],steel),r("other",[84,70,4,18],steel),
  r("shadow",[5,87,90,2],"#96B7BD",1),
  r("post",[78,14,4,50],steel),r("sensor",[72,10,16,15],blue,3),
  dot("lamp",[78,13,4,8],"#FFC959"),r("ray",[79.5,25,1,35],red),
  r("belt",[4,60,92,16],blue,8),r("inner",[5,62,90,12],steel,6),
  ...Array.from({length:8},(_,i)=>dot("wheel"+i,[7+i*11.5,63,5,10],pale)),
  r("panel",[6,29,8,22],blue,2),dot("switch",[7.5,32,5,10],"#7AEBB2"),r("slot",[8,46,4,1],cream),
  r("box",[19,30,16,30],red),r("side",[31,30,4,30],"#A63226"),r("tape",[23,30,3,11],"#FFCF82"),
  r("sticker",[21,47,7,8],cream),r("code",[22,49,5,1],blue),r("line",[22,52,3,1],blue)
 ];
 const facts=["开关启动，包裹随传送带出发。","包裹向右移动，尚未抵达。","包裹中心抵达橙线时，计数加一。","单件投递示意，途中不计数。"];
 return {mode:"story",language:"zh",voice:"silent",status:"illustrative",question:"分拣站   /   什么时候才算送达？",
 sources:[{id:"s",label:"虚构的分拣站",excerpt:facts.join("")}],
 facts:facts.map((quote,i)=>({id:"f"+i,source:"s",quote})),beats:["f0","f1","f2"],
 illustrations:[{source:"s",subject:"传送带",parts}],countArrivals:"box",
 travel:Object.fromEntries(parts.slice(-6).map(({id,box:[x,y]})=>[id,[[x+25,y],[x+53,y]]])),
 art:{paper:cream,ink:blue,palette:{green:"#AD351A",muted:"#385767"},roughness:0}};
}

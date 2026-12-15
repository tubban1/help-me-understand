// Fictional teaching study, authored by the developer. Never used by the router.
const facts=["山脊挡住了两岸之间的直达信号。","西岸的灯把信号送到山顶。","山顶中继站再把信号转发到东岸。","仅示意传递路径，未模拟距离和耗时。"];
const rect=(id,box,fill)=>({id,kind:"rect",box,fill});
const ellipse=(id,box,fill)=>({id,kind:"ellipse",box,fill});
const path=(id,box,points,fill)=>({id,kind:"path",points,box,closed:true,fill});
const beam=(id,box,rise,color)=>({id,kind:"path",box,fill:"none",stroke:color,strokeWidth:2.4,points:rise?[[0,100],[100,0]]:[[0,0],[100,100]]});
const amber="#FFCD66",ice="#A6F9DF";
function scene(step){
 const sky=rect("sky",[0,0,100,100],"#142F48");
 delete sky.fill;sky.gradient={angle:90,colors:["#10243B","#33587B","#F5946B"]};
 const parts=[sky,ellipse("moon",[71,15,7,14],"#FFEAC6"),
  path("far",[0,36,100,42],[[0,41],[12,73],[23,45],[30,68],[39,33],[51,66],[65,30],[76,64],[91,31],[100,55],[100,100],[0,100]],"#475B77"),
  rect("water",[0,74,100,26],"#244866"),
  path("ridge",[20,29,61,55],[[0,100],[14,83],[28,60],[41,14],[49,0],[56,11],[67,46],[76,62],[82,85],[100,100]],"#182E46"),
  path("face",[28,29,22,49],[[0,100],[41,58],[71,16],[100,0],[87,19],[80,51],[52,57]],"#365577"),
  path("shore",[0,62,100,38],[[0,0],[14,10],[19,35],[34,60],[39,64],[14,74],[4,88],[72,88],[60,70],[80,52],[88,18],[100,8],[100,100],[0,100]],"#0A1D32"),
  ...[0,1,2,3].map(i=>rect("wave"+i,[46-i*2,85+i*2,12+i*2,1],"#638E9D")),
  ...[[9,19],[28,12],[60,17],[88,36],[17,32]].map(([x,y],i)=>ellipse("star"+i,[x,y,1,2],"#C5DBE3"))];
 if(step===0)parts.push(beam("blocked",[12,50,29,1],true,"#FF9673"));
 if(step>=1)parts.push(beam("westPath",[12,15,38,36],true,amber));
 if(step>=2)parts.push(beam("eastPath",[50,15,39,36],false,ice));
 for(const [id,x,y,on,color] of [["west",12,51,true,amber],["relay",50,15,step>0,amber],["east",89,51,step>1,ice]]){
  parts.push(rect(id+"Stand",[x-1,y,2,16],"#F1E5D7"),{...ellipse(id+"Halo",[x-5,y-10,10,20],on?color:"#C1D2DC"),opacity:on ? .24 : .1},
   ellipse(id,[x-2,y-4,4,8],on?color:"#8093A3"));
 }
 if(!step)parts.push(ellipse("stop",[39,47,4,8],"#FF8667"));
 return {source:"s",subject:facts[step],parts};
}
export function relay(mode){
 const story=mode==="story";
 return {mode,language:"zh",status:"illustrative",question:"双岸通信  /  信号怎样越过山脊？",voice:"silent",
 sources:[{id:"s",label:"虚构的灯光通信模型",excerpt:facts.join("")}],
 facts:facts.map((quote,i)=>({id:"s"+i,quote,source:"s"})),...(story?{beats:["s0","s1","s2"]}:{}),
 art:{paper:"#0A1D32",ink:"#FFF4DE",font:"system",palette:{muted:"#AFC9D8",green:ice,blue:"#AED9FF"}},
 illustrations:story?[0,1,2].map(scene):[{...scene(2),subject:facts[0]}]};
}

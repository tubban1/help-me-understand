// Developer study. Invented ferry for letters. Geometry never participates in routing.
const peach="#FFCA82", navy="#102E3D",paper="#FFF4D7",orange="#F84D2A";
const rect=(id,box,fill,radius=0)=>({id,kind:"rect",box,fill,radius});
const disc=(id,box,fill)=>({id,kind:"ellipse",box,fill});
const polygon=(id,box,points,fill)=>({id,kind:"path",box,points,closed:true,fill});
const line=(id,box,points,stroke,strokeWidth=2)=>({id,kind:"path",box,points,closed:false,stroke,strokeWidth,fill:"none"});
const base=[
 {id:"sky",kind:"rect",box:[0,0,100,100],gradient:{angle:90,colors:["#FED488","#FFEABE","#FFECCB"]}},
 disc("sun",[64,9,16,33],"#FFF8DB"),
 polygon("dunes",[0,25,100,56],[[0,40],[12,38],[23,56],[28,53],[42,80],[54,63],[63,27],[68,39],[83,6],[90,30],[100,9],[100,100],[0,100]],"#E39266"),
 polygon("shadow",[31,35,69,46],[[0,100],[20,58],[42,68],[70,16],[83,36],[100,0],[100,100]],"#917775"),
 rect("sea",[0,70,100,30],"#42858B"),
 ...[0,1,2,3].map(i=>rect("wake"+i,[68-i*1.7,72+i*4,8+i,1],"#FFD490")),
 polygon("east",[65,43,35,57],[[0,100],[25,77],[36,68],[55,52],[63,8],[100,0],[100,100]],"#1B5261"),
 polygon("west",[0,69,44,31],[[0,0],[35,6],[50,55],[78,78],[100,100],[0,100]],navy),
 polygon("isle",[41,77,15,5],[[0,100],[38,7],[58,31],[63,52],[95,67],[100,100]],"#235466"),
 line("cable",[10,21,80,24],[[0,100],[100,0]],navy,2.4),
 ...[[9,45],[89,21]].flatMap(([x,y],i)=>[
 rect("tower"+i,[x,y,2,26],navy),rect("foot"+i,[x-3,y+19,8,7],navy),
 disc("wheel"+i,[x-1,y-4,4,8],navy),disc("hub"+i,[x,y-2,2,4],paper)]),
 line("bird",[24,16,7,4],[[0,20],[36,40],[50,100],[70,25],[100,0]],navy),
 line("wing",[33,9,4,3],[[0,5],[50,100],[100,5]],navy)
];
// The cable passes through (x,48 − 0.3x). All pieces translate together.
const cabin=[
 rect("hook",[-.5,0,1,6],navy),disc("pulley",[-1.3,-2.6,2.6,5.2],navy),
 rect("box",[-6,5,12,16],orange,14),rect("cap",[-6.6,4,13.2,2.5],navy,20),
 rect("letter",[-3.2,9,6.4,8],paper,6),
 line("flap",[-3.2,9,6.4,5],[[0,0],[50,100],[100,0]],orange,1.4)
];
const pose=(p,x)=>[p.box[0]+x,p.box[1]+48-.3*x].map(n=>+n.toFixed(3));
export function lift(mode="story"){
 const facts=["邮厢从西岸低站出发。","滑轮爬升，邮厢悬在下方。","邮厢到达东岸高站。","虚构线路，画面不代表实际距离或速度。"];
 const x=mode==="story"?12:50;
 const subject=mode==="story"?facts[0]:facts[1];
 return {mode,language:"zh",status:"illustrative",question:"海峡邮路   /   邮厢是怎样过海的？",voice:"silent",
  sources:[{id:"s",label:"虚构的海峡邮路",excerpt:facts.join("")}],
  facts:facts.map((quote,i)=>({id:"f"+i,source:"s",quote})),
  ...(mode==="story"?{beats:["f0","f1","f2"],travel:Object.fromEntries(cabin.map(p=>[p.id,[pose(p,50),pose(p,88)]]))}:{takeaway:"f1"}),
  art:{paper:"#FFFAEC",ink:navy,palette:{green:"#AC331E",muted:"#43636A"},roughness:0},
  illustrations:[{source:"s",subject,parts:[...base,...cabin.map(p=>({...p,box:[...pose(p,x),...p.box.slice(2)]}))]}]};
}
export function printGrid(){
 const quote="每批张数不变时，批次越多，总张数越多。",limit="假设各批相同且没有损耗。";
 return {mode:"explorer",language:"zh",question:"版画工坊   /   哪些组合能印出相同的总张数？",status:"illustrative",
 sources:[{id:"s",label:"工作坊假设模型",excerpt:quote+limit+" Sheets ranges from 2 to 7 sheets, initially 4 sheets, in steps of 1 sheet. Runs ranges from 1 to 5 runs, initially 3 runs, in steps of 1 run. Total = Sheets × Runs."}],
 facts:[{id:"main",source:"s",quote},{id:"limit",source:"s",quote:limit}],
 scenario:{inputs:[{id:"x",label:"Sheets",display:"每批张数",unit:"sheets",min:2,max:7,step:1,initial:4},{id:"y",label:"Runs",display:"印刷批次",unit:"runs",min:1,max:5,step:1,initial:3}],
 formulas:[{id:"z",label:"Total",display:"总张数",unit:"sheets",op:"multiply",a:"x",b:"y"}],results:["z"],checks:[{inputs:{x:4,y:3},expected:{z:12}},{inputs:{x:3,y:4},expected:{z:12}}]}};
}

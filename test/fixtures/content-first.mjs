// Illustrative supplied passages, not actual reports or measured data.
// Independent of renderer layout templates: each composition is explicitly authored.
const ink="#18343D",teal="#286E71",rust="#99522F",paper="#F4F1E9";
const source=(excerpt)=>[{id:"given",label:"Illustrative supplied passage",excerpt}];
const text=(id,box,text,size=28,extra={})=>({id,kind:"text",box,text,size,refs:["given"],...extra});
const claim=(id,mark,statement)=>({id,evidence:{kind:"text",mark}});
const base=(title,summary,excerpt)=>({title,summary,canvas:{width:960,height:720},art:{paper,ink},sources:source(excerpt)});
const example1="Example audit: 18 of 30 checks passed, 8 were blocked by authorization, and 4 failed. Blocked checks are not passes or failures. No production readiness conclusion can be drawn.";
const audit=base("Read the audit correctly","Illustrative checks, not a production-readiness score.",example1);
audit.datasets=[{id:"checks",type:"series",label:"Illustrative checks",unit:"checks",status:"illustrative",rows:[{id:"passed",label:"Passed",value:18,refs:["given"]},{id:"blocked",label:"Blocked",value:8,refs:["given"]},{id:"failed",label:"Failed",value:4,refs:["given"]}]}];
audit.marks=[text("title",[38,25,884,60],"18 of 30 checks passed",43,{weight:"bold"}),text("sub",[40,90,880,45],"Illustrative audit · 8 blocked by authorization",26,{color:teal}),{id:"marks",kind:"dataArt",box:[48,150,864,390],label:"Every mark is one check",dataset:"checks",mapping:"particle_count",colors:[teal,"#B78450",rust],layout:"grid",refs:["given"]},text("caveat",[45,570,870,80],"No production readiness conclusion can be drawn.",30,{weight:"bold"}),text("foot",[45,665,860,32],"Blocked checks are not passes or failures.",22)];
audit.content={question:"What does this audit establish, and what does it not?",audience:"Nontechnical reader",takeaway:"main",claims:[claim("main","title","18 of 30 checks passed"),claim("caveat","caveat","No production readiness conclusion can be drawn."),claim("blockedmeaning","foot","Blocked checks are not passes or failures."),claim("reason","sub","8 blocked by authorization"),...audit.datasets[0].rows.map(r=>({id:r.id,evidence:{kind:"quantity",mark:"marks",dataset:"checks",row:r.id,value:r.value,unit:"checks",status:"illustrative"}}))],sourceFacts:[{source:"given",quote:"18 of 30 checks passed",importance:"essential",claims:["main","passed"]},{source:"given",quote:"8 were blocked by authorization",importance:"essential",claims:["blocked","reason"]},{source:"given",quote:"4 failed",importance:"essential",claims:["failed"]},{source:"given",quote:"Blocked checks are not passes or failures.",importance:"essential",claims:["blockedmeaning"]},{source:"given",quote:"No production readiness conclusion can be drawn.",importance:"essential",claims:["caveat"]}]};
const example2="Simplified illustrative solar system: sunlight supplies solar panels during the day. Electricity serves a household load first. Surplus can charge a battery; later the battery can supply the load. Losses and power limits are omitted; no efficiency is specified.";
const energy=base("How stored solar energy reaches a home","Simplified causal process; no efficiency or flow quantity specified.",example2);
const box=(id,x,y,w,h,fill)=>({id,kind:"rect",box:[x,y,w,h],fill});
const circle=(id,x,y,w,h,fill)=>({id,kind:"ellipse",box:[x,y,w,h],fill});
const line=(id,points,stroke)=>({id,kind:"path",points,stroke,strokeWidth:6});
const arrow=(id,x,y,w,h,points,tone="green")=>({kind:"native",element:{id,kind:"path",x,y,w,h,points,arrow:true,tone,refs:["given"]}});
const flow=(id,mark,fromMark,toMark,labelMark,label)=>({id,evidence:{kind:"flow",mark,fromMark,toMark,labelMark,label}});
energy.marks=[
 text("title",[40,25,880,55],"Solar energy can be stored for later",38,{weight:"bold"}),
 text("day",[42,105,870,42],"1 · Sunlight supplies the panels",30),
 text("load",[42,105,870,42],"2 · Serve the household load first",30),
 text("charge",[42,105,870,42],"3 · Surplus can charge the battery",30),
 text("night",[42,105,870,42],"4 · Battery can supply the load later",30),
 circle("sun",90,225,120,120,"#DDB16B"),
 {id:"panel",kind:"sceneGroup",box:[276,240,180,155],label:"Solar panels",parts:[{id:"panel",kind:"rect",role:"object",box:[5,10,90,75],gradient:{colors:["#285C66","#193E51"],angle:35},radius:4},...Array.from({length:3},(_,i)=>({id:"grid"+i,kind:"rect",role:"object",box:[10+i*28,17,2,61],fill:"#D3E1D8"}))]},
 box("homebody",690,275,170,130,"#A4C3B7"),
 {id:"roof",kind:"path",points:[[670,278],[775,200],[880,278]],closed:true,fill:"#286E71"},
 box("battery",275,490,175,120,"#C1C8B9"),
 box("chargefill",294,513,110,72,"#286E71"),
 line("ray",[[212,285],[271,285]],"#C28742"),
 arrow("tohome",457,306,233,8,[[0,50],[100,50]]),
 arrow("tostore",450,370,50,180,[[12,0],[100,0],[100,100],[0,100]]),
 arrow("fromstore",450,405,325,145,[[0,100],[100,100],[100,0]],"amber"),
 text("loadlabel",[490,267,195,32],"Load first",24,{color:teal}),
 text("surpluslabel",[508,430,175,35],"Surplus",24,{color:teal}),
 text("laterlabel",[560,565,200,35],"Stored energy",24,{color:rust}),
 text("pname",[268,404,190,45],"Panels",24,{align:"center"}),text("hname",[680,165,190,35],"Household",24,{align:"center"}),text("bname",[254,625,225,42],"Battery",24,{align:"center"}),
 text("caveat",[498,638,430,65],"Illustrative · losses and power limits omitted",21,{color:rust})
];
const always=["title","panel","pname","homebody","roof","hname","battery","bname","caveat"];
energy.sequence=[
 {title:"Generation",show:[...always,"day","sun","ray"]},
 {title:"Use",show:[...always,"load","sun","ray","tohome","loadlabel"]},
 {title:"Store surplus",show:[...always,"charge","sun","ray","tohome","loadlabel","tostore","surpluslabel","chargefill"]},
 {title:"Use later",show:[...always,"night","chargefill","fromstore","laterlabel"]}
];
energy.content={question:"How does surplus daytime energy reach a household later?",audience:"General reader",takeaway:"main",claims:[claim("main","title","Solar energy can be stored for later"),claim("generation","day","1 · Sunlight supplies the panels"),claim("load","load","2 · Serve the household load first"),claim("charge","charge","3 · Surplus can charge the battery"),claim("night","night","4 · Battery can supply the load later"),claim("limit","caveat","losses and power limits omitted"),flow("loadflow","tohome","panel","homebody","loadlabel","Load first"),flow("surplusflow","tostore","panel","battery","surpluslabel","Surplus"),flow("laterflow","fromstore","battery","homebody","laterlabel","Stored energy")],beats:[{step:0,claims:["main","generation","limit"]},{step:1,claims:["main","load","limit","loadflow"]},{step:2,claims:["main","charge","limit","loadflow","surplusflow"]},{step:3,claims:["main","night","limit","laterflow"]}],sourceFacts:[{source:"given",quote:"sunlight supplies solar panels during the day",importance:"essential",claims:["generation"]},{source:"given",quote:"Electricity serves a household load first.",importance:"essential",claims:["load","loadflow"]},{source:"given",quote:"Surplus can charge a battery; later the battery can supply the load.",importance:"essential",claims:["main","charge","night","surplusflow","laterflow"]},{source:"given",quote:"Losses and power limits are omitted",importance:"essential",claims:["limit"]},{source:"given",quote:"no efficiency is specified",importance:"supporting",claims:[],omission:"No efficiency number or rate is shown."}]};
const example3="Illustrative cash-flow model, not actual financial results. Starting cash is 40 CHF. Inflows start at 100 CHF, outflows at 70 CHF. Ending cash = starting cash + inflows − outflows. Test alternative inflows and outflows; no tax or timing assumptions are modeled.";
const money=base("When does cash run short?","Illustrative cash model in CHF; not financial advice or actual results.",example3);
money.marks=[text("title",[40,25,880,60],"Cash depends on inflows and outflows",38,{weight:"bold"}),text("equation",[40,95,880,48],"Ending cash = 40 + inflows − outflows",30,{color:teal}),{id:"bars",kind:"engine",box:[42,200,876,335],scene:{type:"series",title:"Cash components (CHF)",chart:"bar",unit:"CHF",categories:["Starting cash","Inflows","Outflows","Ending cash"],series:[{label:"Scenario",values:[40,100,70,70]}]},refs:["given"]},text("inflows",[40,148,420,42],"Inflows: 100 CHF",26),text("outflows",[500,148,420,42],"Outflows: 70 CHF",26,{align:"right"}),text("ending",[40,555,880,65],"Ending cash: 70 CHF",43,{weight:"bold"}),text("limit",[42,655,880,45],"Illustrative · no tax or timing assumptions",23,{color:rust})];
money.content={question:"How do changes in inflows and outflows affect ending cash?",audience:"Small business learner",takeaway:"main",claims:[claim("main","title","Cash depends on inflows and outflows"),claim("equation","equation","Ending cash = 40 + inflows − outflows"),claim("limit","limit","Illustrative · no tax or timing assumptions"),{id:"initial-in",evidence:{kind:"initial",mark:"inflows",valueId:"i",value:100,unit:"CHF"}},{id:"initial-out",evidence:{kind:"initial",mark:"outflows",valueId:"o",value:70,unit:"CHF"}}],sourceFacts:[{source:"given",quote:"Ending cash = starting cash + inflows − outflows.",importance:"essential",claims:["main","equation"]},{source:"given",quote:"Starting cash is 40 CHF.",importance:"essential",claims:["equation"]},{source:"given",quote:"Inflows start at 100 CHF, outflows at 70 CHF.",importance:"essential",claims:["initial-in","initial-out"]},{source:"given",quote:"no tax or timing assumptions are modeled.",importance:"essential",claims:["limit"]}],cases:[{inputs:{i:100,o:70},expected:{ending:70}},{inputs:{i:0,o:70},expected:{ending:-30}},{inputs:{i:100,o:150},expected:{ending:-10}},{inputs:{i:150,o:70},expected:{ending:120}}]};
const operand=(id)=>({kind:"variable",id}),constant=value=>({kind:"value",value});
export const contentExamples=[
 {id:"brief-audit",mode:"brief",source:example1,args:{artboard:audit}},
 {id:"story-solar",mode:"story",source:example2,args:{artboard:energy}},
 {id:"explorer-cash",mode:"explorer",source:example3,args:{artboard:money,chartDecision:{reason:"domain-standard",explanation:"A common quantitative axis is essential for cash components."},explorer:{variables:[{id:"i",label:"Inflows",min:0,max:200,step:10,initial:100,unit:"CHF"},{id:"o",label:"Outflows",min:0,max:200,step:10,initial:70,unit:"CHF"}],formulas:[{id:"available",label:"Available cash",op:"add",a:constant(40),b:operand("i"),unit:"CHF",decimals:0},{id:"ending",label:"Ending cash",op:"subtract",a:operand("available"),b:operand("o"),unit:"CHF",decimals:0}],bindings:[{element:"inflows",field:"text",value:"i",prefix:"Inflows: ",suffix:" CHF"},{element:"outflows",field:"text",value:"o",prefix:"Outflows: ",suffix:" CHF"},{element:"bars",field:"engineValue",series:0,index:1,value:"i"},{element:"bars",field:"engineValue",series:0,index:2,value:"o"},{element:"bars",field:"engineValue",series:0,index:3,value:"ending"},{element:"ending",field:"text",value:"ending",prefix:"Ending cash: ",suffix:" CHF"}],assumptions:["Illustrative scenario; starting cash 40 CHF.","Tax and timing not modeled."]}}}
];

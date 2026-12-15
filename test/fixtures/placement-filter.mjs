const rect=(id,box,fill)=>({id,kind:"rect",box,fill});
const oval=(id,box,fill)=>({id,kind:"ellipse",box,fill});
const source="A porous filter traps suspended particles. Dissolved substances may pass through. No removal percentage is specified.";
const water="#D8EEF1",membrane="#D9C39C",large="#A54E26",small="#26778D";
const parts=[
 rect("water",[3,24,94,52],water),
 rect("filter",[43,19,14,62],membrane),
 ...[28,46,64].map((y,i)=>rect("channel"+i,[43,y,14,7],water)),
 oval("large1",[28,33,9,14],large),oval("large2",[13,56,9,14],large),oval("large3",[32,57,8,13],large),
 oval("small1",[11,40,2,5],small),oval("small2",[35,46,2,5],small),oval("small3",[49,48,2,3],small),oval("small4",[72,47,2,5],small),oval("small5",[84,61,2,5],small)
];
export const placementFilter={question:"How does a porous filter separate particles?",goal:"overview",sources:[{id:"s",label:"Supplied",excerpt:source}],facts:[{id:"f",source:"s",quote:"A porous filter traps suspended particles."},{id:"d",source:"s",quote:"Dissolved substances may pass through."},{id:"u",source:"s",quote:"No removal percentage is specified."}],takeaway:"f",art:{paper:"#F9F6EF",ink:"#23363B",font:"system"},illustrations:[{source:"s",subject:"A porous filter traps suspended particles.",parts,placements:[...["large1","large2","large3"].map(a=>({a,b:"filter",relation:"left",quote:"A porous filter traps suspended particles."})),{a:"small3",b:"channel1",relation:"inside",quote:"Dissolved substances may pass through."},{a:"small4",b:"filter",relation:"right",quote:"Dissolved substances may pass through."}],callouts:[{part:"large1",quote:"suspended particles",box:[0,0,42,12]},{part:"filter",quote:"porous filter",box:[32,87,36,13]},{part:"small4",quote:"Dissolved substances",box:[58,0,42,12]}]}]};

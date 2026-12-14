// A developer-authored concept for a source-locked comparison. Not a topic
// template or runtime mapping. The source contains no measured geometry.
const rect=(id,box,fill,extra={})=>({id,kind:"rect",box,fill,...extra});
const ellipse=(id,box,fill,extra={})=>({id,kind:"ellipse",box,fill,...extra});
const path=(id,box,points,stroke,extra={})=>({id,kind:"path",box,points,closed:false,fill:"none",stroke,strokeWidth:1.2,...extra});
const navy="#1D3846",metal="#56707C",glass="#B7E1DE",gold="#D18B2C",soft="#E4B970",dark="#253D49";
function scene(beat){
 const active=beat===0?"lens":beat===1?"aperture":"sensor",color=k=>active===k?gold:metal,wide=beat===0;
 const parts=[
  {id:"housing",kind:"rect",box:[17,12,78,68],radius:9,gradient:{colors:["#3B5360","#172E3D"],angle:80}},
  rect("chamber",[23,22,64,48],"#EDF0E5",{radius:5}),
  rect("barrel",[9,25,22,42],navy,{radius:4}),
  ellipse("rim",[10,26,13,40],color("lens")),
  ellipse("lens",[12,29,8,34],glass,{stroke:color("lens"),strokeWidth:2}),
  rect("gate-upper",[47,23,5,wide?14:19],color("aperture")),
  rect("gate-lower",[47,wide?54:49,5,wide?15:20],color("aperture")),
  rect("sensor",[78,28,5,36],color("sensor"),{radius:1}),
  rect("sensor-back",[83,26,2,40],dark),
  path("ray-a",[0,0,100,100],[[1,34],[16,38],[49,45],[78,58]],gold,{strokeWidth:1.4}),
  path("ray-b",[0,0,100,100],[[1,57],[16,53],[49,46],[78,33]],gold,{strokeWidth:1.4}),
  path("outer-a",[0,0,100,100],[[1,24],[16,32],[47,39],...(wide?[[52,40],[78,48]]:[])],soft,{strokeWidth:1.3}),
  path("outer-b",[0,0,100,100],[[1,66],[16,58],[47,53],...(wide?[[52,52],[78,43]]:[])],soft,{strokeWidth:1.3})
 ];
 // Unscaled conceptual paths: outer rays end at the opaque aperture when
 // the opening narrows; the narrow state persists in the sensor beat.
 const labels=[
  {part:"lens",quote:"lens",box:[0,1,19,10]},
  {part:"gate-upper",quote:"aperture",box:[37,1,24,10]},
  {part:"sensor",quote:"sensor",box:[75,1,24,10]}
 ];
 return {source:"answer",subject:["Light enters through a lens.","The aperture regulates how much light enters.","The sensor records incoming light."][beat],parts,callouts:labels};
}
export const cameraComparison={
 purpose:"revision",
 concept:"A coherent sectional camera drawing, with consistent optics and highlighted components at each concrete beat",
 defect:"The earlier camera story illustrated the lens only; the aperture and sensor beats had no drawing, so the mechanism was discontinuous.",
 illustrations:[0,1,2].map(scene)
};

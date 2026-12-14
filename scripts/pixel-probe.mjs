// Self-contained for Playwright. Read rendered canvas pixels, excluding host UI.
export async function pixelProbe(data){
 const image=new Image();image.src="data:image/png;base64,"+data;await image.decode();
 const live=document.querySelector(".quantity-balance:not([hidden])>svg,.equal-groups:not([hidden])>svg");
 const box=(live??document.querySelector(".canvas-viewport>svg")).getBoundingClientRect();
 if(!box.width||!box.height||box.left<0||box.right>image.width+1||box.bottom>image.height+1)return null;
 const canvas=document.createElement("canvas"),w=canvas.width=144,h=canvas.height=192;
 const ctx=canvas.getContext("2d");
 ctx.drawImage(image,box.x,box.y,box.width,box.height,0,0,w,h);
 const pixels=ctx.getImageData(0,0,w,h).data,grid=Array(192).fill(0);
 let edges=0,strong=0;
 for(let y=1;y<h;y++)for(let x=1;x<w;x++){
  const i=4*(y*w+x);
  let delta=0;
  for(let k=i;k<i+3;k++)delta=Math.max(delta,Math.abs(pixels[k]-pixels[k-4]),Math.abs(pixels[k]-pixels[k-4*w]));
  if(delta>24){edges++;grid[Math.floor(y/12)*12+Math.floor(x/12)]++}
  if(delta>74)strong++;
 }
 let liveData={region:"canvas"};
 if(live){
  // Mask numeric captions. A changing percentage alone must never pass as a changing mark.
  for(const text of live.querySelectorAll("text")){
   const r=text.getBoundingClientRect();
   ctx.clearRect((r.left-box.x)/box.width*w-2,(r.top-box.y)/box.height*h-2,r.width/box.width*w+4,r.height/box.height*h+4);
  }
  // Exclude the entire caption bands, including variable-width glyphs.
  if(live.closest(".quantity-balance")){
   const form=live.closest(".quantity-balance").dataset.form;
   if(form==="matrix"){ctx.clearRect(0,0,w,19);ctx.clearRect(0,165,w,27)}
   if(form==="segments")ctx.clearRect(43,69,58,55);
   if(form==="section")ctx.clearRect(116,0,28,h);
  }
  const hash=await crypto.subtle.digest("SHA-256",ctx.getImageData(0,0,w,h).data);
  const visible=selector=>[...live.querySelectorAll(selector)].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().width).length;
  liveData={region:"live",sceneHash:Array.from(new Uint8Array(hash)).map(n=>n.toString(16).padStart(2,"0")).join(""),
   markState:live.querySelector("[data-quantum]")?live.querySelectorAll('[data-filled=true]').length:live.querySelector("[data-unit]")?visible("[data-unit]"):live.querySelector("text:last-child")?.textContent};
 }
 const scene=document.querySelector('.canvas-viewport [data-visible="1"] [data-renderer="scene-group"]');
 if(!live&&scene){
  const r=scene.getBoundingClientRect();
  if(r.width>=24&&r.height>=24){
   ctx.drawImage(image,r.x,r.y,r.width,r.height,0,0,w,h);
   const pixels=ctx.getImageData(0,0,w,h).data;
   const hash=await crypto.subtle.digest("SHA-256",pixels);
   let detail=0;
   for(let i=4;i<pixels.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(pixels[i+k]-pixels[i+k-4])))>30)detail++;
   liveData={region:"illustration",sceneHash:Array.from(new Uint8Array(hash)).map(n=>n.toString(16).padStart(2,"0")).join(""),detail};
  }
 }
 const marks=[...document.querySelectorAll('.canvas-viewport [data-visible="1"][data-element]')].filter(e=>e.querySelector("path,ellipse,circle,polygon,image,rect:not([fill=none])"));
 const focal=marks.map(e=>e.getBoundingClientRect()).filter(r=>r.width>=box.width*.32&&r.height>=60).sort((a,b)=>b.width*b.height-a.width*a.height)[0];
 return {...liveData,edges,strong,grid:grid.map(n=>Math.min(15,Math.round(n/5)).toString(16)).join(""),focusY:live?Math.round(box.top):focal?Math.round(focal.top):null};
}

// Bring a single unannotated authored illustration into the live heading.
// Copy only trusted scene geometry. Give all clip and paint references local IDs.
let serial=0;
export function sceneHeading(section,doc,holder){
 const heading=section.querySelector(".balance-title");
 const illustrations=doc.explanation?.illustrations;
 if(!heading||illustrations?.length!==1||illustrations[0].callouts?.length)return;
 const scene=doc.elements.find(e=>e.kind==="sceneGroup"&&e.id==="illustration_0");
 const layer=holder.querySelector('[data-element="illustration_0"] [data-renderer="scene-group"]');
 if(!scene||!layer)return;
 const picture=document.createElementNS("http://www.w3.org/2000/svg","svg");
 picture.setAttribute("viewBox","0 0 "+scene.w+" "+scene.h);
 picture.setAttribute("aria-hidden","true");
 picture.classList.add("scene-heading");
 const copy=layer.cloneNode(true),prefix="heading-"+(++serial)+"-";
 for(const element of copy.querySelectorAll("[id]"))element.id=prefix+element.id;
 for(const el of copy.querySelectorAll("[fill],[clip-path],[stroke]")){
  for(const attr of ["fill","clip-path","stroke"]){
   const ref=el.getAttribute(attr);
   if(ref?.startsWith("url(#"))el.setAttribute(attr,"url(#"+prefix+ref.slice(5));
  }
 }
 picture.append(copy);
 const title=document.createElement("div");
 title.append(...heading.childNodes);
 heading.append(title,picture);
 const notice=doc.elements.find(e=>e.id==="art_notice");
 if(notice){
  const label=document.createElement("span");
  label.textContent=notice.text;
  section.querySelector(".model-context")?.append(label);
 }
}

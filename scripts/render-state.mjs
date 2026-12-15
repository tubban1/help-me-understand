export const readState=page=>page.evaluate(()=>{
 const root=document.querySelector(".composition"),nodes=[...root.querySelectorAll(".canvas-viewport > svg [data-element][data-visible='1']")];
 return {step:root.dataset.storyStep===""||root.dataset.storyStep===undefined?null:Number(root.dataset.storyStep),time:root.dataset.timelineTime===undefined?null:Number(root.dataset.timelineTime),values:Object.fromEntries([...document.querySelectorAll("input[data-scenario-input-id]")].map(x=>[x.dataset.scenarioInputId,Number(x.value)])),visibleElementIds:nodes.map(x=>x.dataset.element),labels:Object.fromEntries(nodes.map(x=>[x.dataset.element,x.getAttribute("aria-label")??x.textContent??""])),narration:root.querySelector(".canvas-narration")?.textContent??null};
 });

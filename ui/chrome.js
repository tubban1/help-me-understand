// Presentation policy, independent of artwork and render engines.
import {channelEvidence} from "../lib/visual-channels.mjs";
import {datasetRefs} from "../lib/data-art.mjs";
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const translations={zh:{edit:"编辑",export:"导出",item:"画面元素"},en:{edit:"Edit",export:"Export",item:"Visual element"},de:{edit:"Bearbeiten",export:"Exportieren",item:"Bildelement"},fr:{edit:"Modifier",export:"Exporter",item:"Élément visuel"}};
export const diagnosticsEnabled=()=>new URLSearchParams(location.search).get("diagnostics")==="1"||globalThis.__WORLD2_DIAGNOSTICS__===true;
export function evidenceRefs(doc,e){return [...new Set([...(e.refs??[]),...channelEvidence(doc,e).flatMap(c=>c.refs),...(e.kind==="dataArt"?datasetRefs(doc.datasets.find(d=>d.id===e.dataset)):[]),...(e.scene?[e.scene,...(e.scene.nodes??[]),...(e.scene.edges??[]),...(e.scene.items??[]),...(e.scene.series??[])].flatMap(i=>i.refs??[]):[])])];}
export function hasEvidence(doc,e){return !!(e&&(e.detail?.trim()||channelEvidence(doc,e).length||evidenceRefs(doc,e).some(id=>doc.sources.some(s=>s.id===id))||["dataArt","chart","units"].includes(e.kind)||e.kind==="repeat"&&e.role==="count"||e.kind==="engine"&&["units","series"].includes(e.scene.type)));}
export function elementLabel(e,language="en"){return e.text||e.label||e.scene?.title||e.plot?.label||translations[language]?.item||translations.en.item;}
export function createChrome({root,toolbar,caption,inspect,index,footer,language,bridge,onEdit}){
 const l=translations[language]??translations.en,editor=el("details","composition-editor"),summary=el("summary",null,l.edit),body=el("div","editor-body"),adjust=el("div","editor-adjust"),extras=el("div","editor-extras"),exports=el("details","export-menu"),exportSummary=el("summary",null,l.export);
 root.dataset.editing="false";editor.append(summary,body);body.append(adjust,exports,footer,extras);exports.append(exportSummary);
 index.classList.add("sr-content");index.open=true;inspect.hidden=true;caption.hidden=true;toolbar.hidden=true;root.append(editor);
 editor.addEventListener("toggle",()=>{root.dataset.editing=String(editor.open);if(!editor.open)exports.open=false;onEdit(editor.open)});
 return {editor,adjust,extras,exports,get editing(){return editor.open},syncToolbar(){toolbar.hidden=![...toolbar.children].some(n=>!n.hidden)},showEvidence(show){inspect.hidden=!show;inspect.open=show},showCaption(show){caption.hidden=!show}};
}
export function setSelectable(g,{visible,decorative,selectable}){g.setAttribute("aria-hidden",String(!visible||decorative));g.setAttribute("tabindex",visible&&!decorative&&selectable?"0":"-1");g.style.pointerEvents=visible&&!decorative&&selectable?"auto":"none";const hit=g.querySelector(':scope > rect[fill="transparent"][pointer-events="all"]');if(hit)hit.style.pointerEvents=visible&&!decorative&&selectable?"all":"none";if(selectable&&!decorative)g.setAttribute("role","button");else g.removeAttribute("role");}

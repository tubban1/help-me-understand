import {serviceOrigin} from "./service-origin.js";
import {resizeSemantic} from "../lib/layout-loop.mjs";
import {createCompositionView} from "./composition.js";
const bound=(v,n)=>Math.max(0,Math.min(n,Math.round(v||0)));
export function measureLayout(root,doc){
 const svg=root.querySelector(".canvas-viewport svg");
 if(!svg)return {clipped:0,small:0,overlap:0,labels:0,issues:[]};
 const boxes=[],issues=[];let clipped=0,small=0,overlap=0;
 for(const e of doc.elements){
 if(e.kind!=="text")continue;
 const g=Array.from(svg.querySelectorAll("[data-element]")).find(n=>n.dataset.element===e.id);
 if(!g||g.getAttribute("data-visible")==="0")continue;
 const t=g.querySelector("text");if(!t)continue;
 try{
 const b=t.getBBox(),r=t.getBoundingClientRect(),gRect=g.getBoundingClientRect();
 const font=Number(t.getAttribute("font-size"))||e.size,scale=gRect.width/e.w;
 const reasons=[];
 if(g.getAttribute("data-text-truncated")==="true"||b.x< -2||b.y< -3||b.x+b.width>e.w+2||b.y+b.height>e.h+3){clipped++;reasons.push("text_overflow")}
 if(font*scale<11){small++;reasons.push("small_label")}
 if(reasons.length)issues.push({id:e.id,reasons});
 boxes.push({id:e.id,x:r.x,y:r.y,w:r.width,h:r.height});
 }catch{}
 }
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];const intersect=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));if(intersect>Math.min(a.w*a.h,b.w*b.h)*.18&&intersect>6){overlap++;issues.push({id:a.id,other:b.id,reasons:["text_overlap"]})}}
 return {clipped,small,overlap,labels:boxes.length,issues:issues.slice(0,16)};
}
const score=(r,scale)=>r.clipped*100+r.overlap*60+r.small*4+Math.abs(scale-1)*2;
export function chooseLayout(doc,review,root){
 const start=performance.now();
 if(!review?.variants?.length||doc.elements.some(e=>e.kind==="engine"))return {document:doc,report:null};
 const host=document.createElement("div");host.style.cssText="position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none;contain:layout style;";
 host.style.width=Math.max(300,Math.min(1000,root.getBoundingClientRect().width||window.innerWidth||900)-36)+"px";
 host.setAttribute("aria-hidden","true");document.body.append(host);
 let results=[],base=null;
 try{
 for(const v of review.variants.slice(0,3)){
 if(!["compact","balanced","spacious"].includes(v.name)||!Number.isFinite(v.scale)||v.scale<.88||v.scale>1.18)continue;
 const candidate=resizeSemantic(doc,v.scale);if(!candidate)continue;
 let view;
 try{view=createCompositionView({...candidate,steps:[]},{mode:"brief",isDemo:true});host.replaceChildren(view.element);const m=measureLayout(view.element,candidate);results.push({name:v.name,scale:v.scale,document:candidate,measurement:m,score:score(m,v.scale)});if(v.scale===1)base=m;}finally{view?.dispose();host.replaceChildren()}
 }
 }finally{host.remove()}
 if(!results.length)return {document:doc,report:null};
 results.sort((a,b)=>a.score-b.score||Math.abs(a.scale-1)-Math.abs(b.scale-1));
 const best=results[0],before=base??best.measurement;
 return {document:best.document,report:{selected:best.name,candidates:results.map(r=>({name:r.name,measurement:r.measurement})),before,after:best.measurement,elapsed:Math.round(performance.now()-start)}};
}
const translations={
 zh:{title:"构图检查与反馈",measured:"实际渲染检查",candidates:"候选构图",choice:"采用",compact:"紧凑",balanced:"均衡",spacious:"舒展",clipped:"溢出或截断",overlap:"文字重叠",small:"较小文字",rated:"评价作品的理解效果",select:"选择评分",rate:["1 · 很难理解","2 · 不够清晰","3 · 一般","4 · 清晰","5 · 非常清晰"],send:"提交评分与匿名布局指标",sent:"已提交，感谢反馈。",review:"将布局检查结果交给 AI 改进",reviewDone:"检查结果已提交给 AI。",research:"自愿贡献研究样本",intro:"帮助我们了解哪些内容值得视觉呈现。下面仅是本作品的标题、摘要与标签组成的草稿，不是完整原文。请编辑成你愿意分享的非敏感内容。不要包含姓名、联系方式、密码、医疗、财务或其他私密资料。",category:"内容类别",categories:["商业","教育","科学","技术","新闻","项目","个人非敏感内容","其他"],consent:"我同意仅将下方已审阅的文本及所选类别保存30天，用于改进 Help Me Understand；不影响使用本作品。",submit:"贡献已审阅样本",receipt:"样本已保存。请保留以下删除凭证；可在隐私页面自行删除。",privacy:"隐私与删除样本",unavailable:"统计或反馈暂不可用；作品不受影响。",notice:"服务仅记录不含内容的运行指标。评分、实际布局指标和研究文本由你主动提交。",bad:"请检查内容，移除可能的联系方式、凭据或私密资料。",missing:"请选择类别并确认授权。"},
 en:{title:"Layout review & feedback",measured:"Measured rendering",candidates:"Layout candidates",choice:"Selected",compact:"Compact",balanced:"Balanced",spacious:"Spacious",clipped:"Clipped or overflowed",overlap:"Text overlap",small:"Small labels",rated:"How clearly did this visual communicate?",select:"Select rating",rate:["1 · Very difficult","2 · Unclear","3 · Fair","4 · Clear","5 · Very clear"],send:"Submit rating and anonymous layout metrics",sent:"Feedback received.",review:"Share layout review with AI",reviewDone:"Review shared with AI.",research:"Contribute an optional research sample",intro:"Help us understand which content benefits from visualization. This draft contains the work's title, summary and labels, not the full source. Edit it into a non-sensitive example you are willing to share. Remove names, contact details, passwords, medical, financial or other private information.",category:"Content category",categories:["Business","Education","Science","Technology","News","Project","Personal (non-sensitive)","Other"],consent:"I authorize storing only the reviewed text and category below for 30 days for Help Me Understand product improvement. This is optional.",submit:"Contribute reviewed sample",receipt:"Sample saved. Keep this deletion receipt and use the privacy page to delete it.",privacy:"Privacy & sample deletion",unavailable:"Feedback storage is unavailable; the visual still works.",notice:"The service records content-free operational metrics. You choose whether to share ratings, measured layout metrics or research text.",bad:"Review the excerpt and remove possible contact details, credentials or private data.",missing:"Select a category and confirm permission."},
 de:{title:"Layoutprüfung & Feedback",measured:"Gemessene Darstellung",candidates:"Layoutvarianten",choice:"Gewählt",compact:"Kompakt",balanced:"Ausgewogen",spacious:"Grosszügig",clipped:"Abgeschnitten",overlap:"Textüberlappung",small:"Kleine Beschriftungen",rated:"Wie verständlich war die Darstellung?",select:"Bewertung wählen",rate:["1 · Sehr schwer","2 · Unklar","3 · Mittel","4 · Klar","5 · Sehr klar"],send:"Bewertung und anonyme Layoutmesswerte senden",sent:"Feedback erhalten.",review:"Layoutprüfung mit KI teilen",reviewDone:"Prüfung mit KI geteilt.",research:"Freiwillige Forschungsprobe",intro:"Der Entwurf enthält Titel, Zusammenfassung und Beschriftungen, nicht den vollständigen Quelltext. Bearbeiten Sie ihn vor dem Senden. Entfernen Sie Namen, Kontaktdaten, Zugangsdaten und private oder sensible Informationen.",category:"Inhaltskategorie",categories:["Geschäft","Bildung","Wissenschaft","Technik","Nachrichten","Projekt","Persönlich (nicht sensibel)","Andere"],consent:"Ich erlaube, nur den geprüften Text und die Kategorie 30 Tage zur Produktverbesserung zu speichern.",submit:"Geprüfte Probe beitragen",receipt:"Probe gespeichert. Bewahren Sie den Löschbeleg auf.",privacy:"Datenschutz & Löschen",unavailable:"Feedbackspeicher nicht verfügbar; die Darstellung bleibt nutzbar.",notice:"Betriebsmetriken enthalten keine Inhalte. Bewertungen und Textproben werden nur freiwillig übermittelt.",bad:"Bitte sensible Daten entfernen.",missing:"Kategorie auswählen und Einwilligung bestätigen."},
 fr:{title:"Revue de mise en page et avis",measured:"Rendu mesuré",candidates:"Variantes",choice:"Choix",compact:"Compact",balanced:"Équilibré",spacious:"Aéré",clipped:"Texte tronqué",overlap:"Chevauchement",small:"Petits libellés",rated:"La visualisation est-elle claire ?",select:"Choisir une note",rate:["1 · Très difficile","2 · Peu clair","3 · Moyen","4 · Clair","5 · Très clair"],send:"Envoyer la note et les mesures anonymes",sent:"Avis reçu.",review:"Partager la revue avec l’IA",reviewDone:"Revue partagée.",research:"Contribuer un exemple facultatif",intro:"Ce brouillon contient le titre, le résumé et les libellés, pas le texte source complet. Modifiez-le et retirez toute donnée personnelle, confidentielle ou sensible avant de l’envoyer.",category:"Catégorie",categories:["Commerce","Éducation","Science","Technologie","Actualité","Projet","Personnel (non sensible)","Autre"],consent:"J’autorise la conservation du texte vérifié et de la catégorie pendant 30 jours pour améliorer Help Me Understand.",submit:"Contribuer le texte vérifié",receipt:"Exemple enregistré. Conservez le reçu de suppression.",privacy:"Confidentialité et suppression",unavailable:"Stockage des avis indisponible, la visualisation reste utilisable.",notice:"Les métriques de fonctionnement ne contiennent aucun texte. La contribution est facultative.",bad:"Retirez les données sensibles.",missing:"Sélectionnez une catégorie et confirmez votre accord."}
};
const categories=["business","education","science","technology","news","project","personal","other"];
const mk=(tag,txt)=>{let e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
const button=(txt,fn)=>{let b=mk("button",txt);b.type="button";b.onclick=fn;return b};
const option=(value,label)=>{let o=mk("option",label);o.value=value;return o};
async function post(body){
 const r=await fetch(serviceOrigin()+"/research",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(10000)});
 const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error??"storage_unavailable");return j;
}
export function researchPanel({doc,capability,report,getView,bridge}){
 const L=translations[doc.language]??translations.en,root=mk("details");root.className="quality-feedback sources";root.append(mk("summary",L.title),mk("p",L.notice));
 const measured=mk("p");root.append(measured);
 const privacy=mk("a",L.privacy);privacy.href="https://help-me-understand-lab-7d3b.vercel.app/privacy.html";privacy.target="_blank";privacy.rel="noopener noreferrer";
 const status=mk("p");status.setAttribute("role","status");
 function current(){const view=getView?.(),active=view?.getDocument?.()??doc;return view?measureLayout(view.element,active):(report?.after??{clipped:0,small:0,overlap:0,issues:[]})}
 function renderReport(){let m=current(),before=report?.before??m;measured.textContent=L.measured+": "+(report?L.candidates+" "+report.candidates.length+" · "+L.choice+" "+L[report.selected]+" · ":"")+L.clipped+" "+before.clipped+" → "+m.clipped+" · "+L.overlap+" "+m.overlap+" · "+L.small+" "+m.small;return m}
 renderReport();root.addEventListener("toggle",()=>{if(root.open)renderReport()});
 root.append(button(L.review,async()=>{const actual=renderReport();if(!bridge?.updateModelContext){status.textContent=L.unavailable;return}try{const r=await bridge.updateModelContext({content:[{type:"text",text:"Help Me Understand actual layout review (geometry, not aesthetic judgment): "+JSON.stringify({selected:report?.selected??"freeform",actual,variants:report?.candidates?.map(c=>({name:c.name,measurement:c.measurement}))??[]})}]});if(r?.isError)throw Error("host");status.textContent=L.reviewDone}catch{status.textContent=L.unavailable}}));
 if(!capability){root.append(mk("p",L.unavailable),privacy,status);return root}
 const label=mk("label",L.rated),rating=mk("select");rating.setAttribute("aria-label",L.rated);rating.append(option("",L.select));L.rate.forEach((r,i)=>rating.append(option(String(i+1),r)));label.append(rating);root.append(label);
 const rate=button(L.send,async()=>{if(!rating.value)return;rate.disabled=true;try{const m=renderReport(),before=report?.before??m;await post({action:"feedback",capability,rating:Number(rating.value),render:{latency_ms:bound(report?.elapsed,120000),overflow_before:bound(before.clipped,64),overflow_after:bound(m.clipped,64),small_labels:bound(m.small,64),corrections:bound(Math.max(0,before.clipped-m.clipped),64),candidates:bound(report?.candidates?.length,3)}});rating.disabled=true;status.textContent=L.sent}catch{rate.disabled=false;status.textContent=L.unavailable}});rate.disabled=true;rating.onchange=()=>{rate.disabled=!rating.value};root.append(rate);
 const research=mk("details");research.className="research-optin";research.append(mk("summary",L.research),mk("p",L.intro));
 const cl=mk("label",L.category),category=mk("select");category.setAttribute("aria-label",L.category);category.append(option("",L.select));categories.forEach((c,i)=>category.append(option(c,L.categories[i])));cl.append(category);
 const text=mk("textarea");text.rows=6;text.maxLength=4000;text.setAttribute("aria-label",L.research);text.value=[doc.title,doc.summary,...doc.elements.filter(e=>e.kind==="text").map(e=>e.text)].filter(Boolean).join("\n").slice(0,4000);
 const consent=mk("label"),checkbox=mk("input");checkbox.type="checkbox";consent.className="research-consent";consent.append(checkbox,document.createTextNode(L.consent));const send=button(L.submit,async()=>{if(!checkbox.checked||!category.value||text.value.trim().length<5){status.textContent=L.missing;return}send.disabled=true;try{const r=await post({action:"sample",capability,category:category.value,excerpt:text.value,consent_version:"2026-12-09-v1",rating:Number(rating.value)||0});const receipt=mk("input");receipt.readOnly=true;receipt.value=r.receipt;receipt.setAttribute("aria-label",L.receipt);research.append(mk("p",L.receipt),receipt);text.disabled=true;checkbox.disabled=true;category.disabled=true;status.textContent=L.sent}catch(e){status.textContent=e.message==="sensitive_content"?L.bad:L.unavailable;send.disabled=false}});research.append(cl,text,consent,send);root.append(research,privacy,status);return root;
}

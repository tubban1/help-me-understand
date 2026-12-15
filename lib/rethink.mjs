import {createHash} from "node:crypto";
import {semanticDigest} from "./creative-director.mjs";
import {structureSignature} from "./visual-structure.mjs";
import {quantityBalance,balanceForm} from "./quantity-balance.mjs";
import {equalGroups} from "./equal-groups.mjs";

export function liveSubject(p){
 if(p.mode!=="explorer")return;
 const groups=equalGroups(p.explorer,p.document.title);
 if(groups)return "groups";
 const balance=quantityBalance(p.explorer);
 if(balance)return balanceForm(balance);
}
// Stateless content and geometry fingerprints are comparison aids, not credentials.
export function revisionKey(p){
 const d=p.document,kind=liveSubject(p);
 const signature=[structureSignature(d),kind];
 if(kind==="matrix")signature.push(d.art?.arrangement==="figure-first"?"grid":d.art?.arrangement??"grid");
 if(kind==="matrix"||kind==="groups")signature.push(d.art?.unitMark);
 return semanticDigest(p)+"."+createHash("sha256").update(JSON.stringify(signature)).digest("hex").slice(0,20);
}
export function checkRevision(p,key){
 if(key===undefined)return;
 const expected=revisionKey(p);
 if(!/^[0-9a-f]{64}\.[0-9a-f]{20}$/.test(key)||expected.slice(0,64)!==key.slice(0,64))throw Error("Revision content mismatch. Preserve the original nonvisual fields, sources and calculations.");
 if(key===expected)throw Error("Unchanged structure. Recompose the subject, silhouette or viewpoint. Recoloring alone is insufficient.");
}
export function liveIssues(frames){
 const live=frames.filter(f=>f.pixelAudit?.region==="live");
 if(live.length<2)return [];
 const keys=new Set(live.map(f=>f.pixelAudit.sceneHash));
 const states=new Set(live.map(f=>f.pixelAudit.markState));
 return keys.size===1&&states.size>1?["The sampled quantities differ but the live graphic pixels are identical. Inspect the mark bindings and visibility."]:[];
}
export function reviewPrompt(p,problems){
 const kind=liveSubject(p);
 const look=kind?"Check the primary picture at both extremes. Can you identify the subject and count or compare its marks without the readouts?":p.mode==="story"?"Compare the same subject before and after the action. Verify what moved and where it ended.":"Hide the headline mentally. Identify the relation visible through position, silhouette or scale.";
 const action=p.document.explanation?"When a concrete weakness remains, retry explain once with revise set to revisionKey, preserving every nonvisual field. Replace geometry or viewpoint. Compare again.":"Rebuild the weak area in the original composition.";
 return [problems.length?"Revision required. "+problems.join(" "):"",look,"Check contrast, depth, hierarchy and collisions on actual frames. Name the visible defect before changing it.",action,"No aesthetic approval is implied."].filter(Boolean).join(" ");
}

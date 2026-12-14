import {serviceOrigin} from "./service-origin.js";
const modules=new Map();
export function loadOptional(name){
 if(!["math","video","shader-field"].includes(name))return Promise.reject(Error("Unknown optional engine"));
 if(!modules.has(name))modules.set(name,new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=serviceOrigin()+"/assets/v0328/"+name+".js";s.onload=()=>window.World2VisualEngines?.[name]?resolve(window.World2VisualEngines[name]):reject(Error("Engine not registered"));s.onerror=()=>reject(Error("Unable to load "+name));document.head.append(s)}).catch(e=>{modules.delete(name);throw e}));
 return modules.get(name);
}

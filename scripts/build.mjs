import {build} from "esbuild";import {publicTasks,version,arms} from "../research/lab/tasks.mjs";import {mkdir,writeFile,readFile,rm} from "node:fs/promises";
// p5 diagnostics are disabled in the engine; prevent their eager translation fetches, including CDN fallback. Fail closed if the pinned upstream source changes.
const offlineP5={name:"offline-p5-diagnostics",setup(b){b.onLoad({filter:/[\\/]p5[\\/]dist[\\/]fes-[^/]+\.js$/},async({path})=>{const src=await readFile(path,"utf8"),start=src.indexOf("const defaultLanguage = navigator.language;"),end=src.indexOf("var FES = class FES",start);if(start<0||end<0||!src.slice(start,end).includes("cdn.jsdelivr.net/npm/p5@"))throw Error("Pinned p5 diagnostics initializer changed");return {contents:src.slice(0,start)+"const translationPromise = Promise.resolve();\n"+src.slice(end),loader:"js"};})}};
// public/assets is generated and ignored; rebuild only current release assets.
await rm("public/assets",{recursive:true,force:true});
await mkdir("public/assets/v0328",{recursive:true});
for(const name of ["echarts","p5","konva","three","math","video","shader-field"]){
 await build({entryPoints:["ui/engines/"+name+".js"],bundle:true,minify:true,format:"iife",target:"es2022",outfile:"public/assets/v0328/"+name+".js",legalComments:"none",...(name==="p5"?{define:{IS_MINIFIED:"true"},plugins:[offlineP5]}:{})});
}
const result=await build({entryPoints:["ui/widget.js"],loader:{".webp":"dataurl"},bundle:true,format:"iife",minify:true,write:false,target:"es2022"});
const js=result.outputFiles[0].text.replace(/<\/script/gi,"<\\/script");
const css=await readFile("ui/style.css","utf8");
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Help Me Understand</title><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><style>'+css+'</style></head><body><main id="app"><p>Loading Help Me Understand…</p></main><script>'+js+'</script></body></html>';
await mkdir("public",{recursive:true});
await writeFile("public/index.html",html);
await writeFile("lib/widget.generated.mjs","export const widgetHtml="+JSON.stringify(html)+";\n");
console.log("Widget built:",Buffer.byteLength(html),"bytes");
await mkdir("public/lab",{recursive:true});await writeFile("public/lab/tasks.json",JSON.stringify({version,arms,tasks:publicTasks()}));await writeFile("public/lab/protocol.txt",await readFile("research/lab/PROTOCOL.md","utf8"));

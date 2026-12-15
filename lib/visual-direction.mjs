import {quantityBalance,balanceForm} from "./quantity-balance.mjs";
import {pairedReading} from "./paired-reading.mjs";
import {equalGroups} from "./equal-groups.mjs";
// Route by the available evidence, never by matching a topic in the request.
export const designBrief="Art direction: identify the one relationship the reader should see before reading. Consider two different ways to encode it and use the one that communicates it with fewer labels. Choose a viewpoint and a light source. Compose depth using an environment, an unmistakable subject silhouette and a foreground cue that explains scale or direction. For a diagram keep the data marks exact. Compare the actual subject at thumbnail size, then examine edges and type at full size. A small palette has stable meanings. For mechanisms, illustrations with original scene parts and travel show cause and effect in a shared coordinate system. For interactive models, bind visible geometry to the result. Preserve uncertainty and original quotations. A returned frame is evidence to inspect, not certification of quality.";
export function visualDirection(p){
 const doc=p.document,es=doc.elements;
 const charts=es.filter(e=>e.kind==="chart"),illustrated=es.some(e=>["sceneGroup","dataArt","engine","units","repeat","symbol","path","vector","function","math"].includes(e.kind));
 const tasks=[];
 const groups=p.mode==="explorer"&&equalGroups(p.explorer,doc.title);
 const balance=p.mode==="explorer"&&quantityBalance(p.explorer);
 const varies=p.mode==="explorer"&&(groups||balance||charts.some(e=>e.response)||p.explorer.bindings.some(b=>b.field!=="text"));
 const spatial=p.mode==="story"&&(doc.explanation?.travel||doc.steps.some(s=>s.moves?.length)||p.story?.timeline?.tracks?.length||p.story?.semantic);
 const key=balance?"balance":p.mode==="brief"&&pairedReading(doc)?"paired-rank":groups?"equal-groups":p.mode==="explorer"?"response":p.mode==="story"?"sequence":charts.some(e=>e.chart==="partition")?"part-to-whole":charts.length?"comparison":illustrated?"spatial":"reading";
 if(p.mode==="explorer"&&!varies)tasks.push("The model changes numbers alone. Link a position, area, or count to the result. Check an extreme and the original state.");
 if(p.mode==="story"&&!spatial&&!es.some(e=>e.kind==="sceneGroup"))tasks.push("The sequence may behave like slides. Show a visible state change anchored to the same object across steps.");
 if(key==="reading"&&es.filter(e=>e.kind==="text").length>3)tasks.push("Predominantly prose. Show one supported relationship using a source-linked illustration, relation or typed metric; avoid invented quantities.");
 if(!groups&&doc.canvas.height>doc.canvas.width*1.85)tasks.push("Tall canvas. Bring the explanatory mark above supporting notes and inspect at phone width.");
 const risks=p.quality?.warnings??[];
 for(const w of risks.slice(0,2))tasks.push(w.message);
 return {encoding:key,...(balance?{form:balanceForm(balance)}:{}),inspect:({balance:"A fixed whole and a complementary amount drive a proportional graphic. Verify zero, full and out-of-range states.","paired-rank":"Two independently sorted columns. Curves link identical subjects and do not represent measured flow or causality.",sequence:"Compare the beginning, transition and result. Check object continuity, alignment and which change earns each cut.",response:"Compare variable extremes. Check geometry, unit labels and the zero or missing case.",comparison:"Follow one quantity across the whole composition. Check baseline, attribution, units and legibility.","equal-groups":"Count groups and individual marks after changing one variable. Check resets.","part-to-whole":"Check exclusivity and verify that the measured whole matches the labels.",spatial:"Trace the intended path without captions. Check boundaries, silhouettes, and label endpoints.",reading:"Check the hierarchy, evidence and qualifications."})[key],revise:tasks.slice(0,3),scope:"Structural observations only. Inspect supplied pixels, correct concrete defects and compare again with original facts held fixed."};
}

import test from "node:test";
import assert from "node:assert/strict";
import {pairedReading} from "../lib/paired-reading.mjs";
import {visualDirection} from "../lib/visual-direction.mjs";
const doc=()=>{
 const metrics=[["东区用电",5,"度","东区用电5度，费用7元"],["西区用电",9,"度","西区用电9度，费用6元"],["西区费用",6,"元","费用6元"],["东区费用",7,"元","费用7元"]].map(([label,value,unit,quote])=>({label,value,unit,quote,source:"s"}));
 return {canvas:{width:720,height:600},steps:[],explanation:{goal:"overview",metrics},elements:[0,1].map(i=>({kind:"chart",chart:"horizontal",unit:i?"元":"度",x:32,y:182+i*186,w:656,h:170,data:metrics.slice(i*2,i*2+2).map(({label,value})=>({label,value}))}))};
};
test("paired rank uses named subjects, independent of input order",()=>{
 const d=doc(),before=JSON.stringify(d);
 assert.deepEqual(pairedReading(d).pairs,[1,0]);assert.equal(JSON.stringify(d),before);
 assert.equal(visualDirection({mode:"brief",document:d}).encoding,"paired-rank");
});
test("ties, missing values, ungrounded joins, conflicting labels and units fall back",()=>{
 for(const mutate of [d=>d.elements[1].unit="度",d=>d.explanation.metrics[2].source="other",d=>d.explanation.metrics[2].quote="孤立",d=>d.elements[0].data[0].value=null,d=>d.elements[1].data[0].value=7,d=>d.elements[0].data[0].label="其他"]){
  const d=doc();mutate(d);assert.equal(pairedReading(d),undefined);
 }
});
test("review flags changes confined to text and unsupported motion",()=>{
 const document={canvas:{width:600,height:500},elements:[],steps:[]};
 assert.ok(visualDirection({mode:"story",document}).revise.length);
 assert.ok(visualDirection({mode:"explorer",document,explorer:{formulas:[],bindings:[{field:"text"}]}}).revise.length);
});

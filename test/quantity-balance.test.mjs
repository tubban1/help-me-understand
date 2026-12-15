import test from "node:test";
import assert from "node:assert/strict";
import {quantityBalance,balanceState} from "../lib/quantity-balance.mjs";
const model={variables:[{id:"x",unit:"L",label:"Used"}],formulas:[{id:"y",op:"subtract",a:{kind:"value",value:60},b:{kind:"variable",id:"x"},unit:"L",label:"Remaining"}],bindings:[{value:"y"}]};
test("complement measured at zero, intermediate and full",()=>{
 const plan=quantityBalance(model);
 for(let x=0;x<=60;x++)assert.equal(balanceState(plan,{x,y:60-x}).fraction,x/60);
 for(const x of [-1,61,null,NaN])assert.equal(balanceState(plan,{x,y:60-x}),undefined);
 assert.equal(balanceState(plan,{x:3,y:45}),undefined);
});
test("do not interpret generic subtraction, incompatible units or missing bindings as capacity",()=>{
 for(const override of [{unit:"kg"},{label:"Difference"},{a:{kind:"value",value:0}}])assert.equal(quantityBalance({...model,formulas:[{...model.formulas[0],...override}]}),undefined);
 assert.equal(quantityBalance({...model,bindings:[]}),undefined);
});
import {balanceForm} from "../lib/quantity-balance.mjs";
test("one visible mark per quantum only when bounded and integral",()=>{
 const at=(unit,total=36,step=1,min=0)=>balanceForm({unit,total,part:{step,min,max:total,initial:0}});
 assert.equal(at("GB",128),"segments");assert.equal(at("张"),"matrix");assert.equal(at("升"),"section");
 assert.equal(at("GB",128,3),"section");assert.equal(at("张",36,1,1),"section");assert.equal(at("GB",500),"section");
});

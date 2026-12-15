import test from 'node:test';
import assert from 'node:assert/strict';
import {equalGroups} from '../lib/equal-groups.mjs';
const v={id:'x',min:1,max:8,step:1,unit:'盒'},a={kind:'variable',id:'x'},b={kind:'value',value:6};
const build=(opts={},vars=[v])=>equalGroups({variables:vars,formulas:[{op:'multiply',a,b,unit:'支',label:'彩笔',...opts}]});
test('integer products use stable groups in either order',()=>{
 for(const p of [build(),build({a:b,b:a})]){assert.equal(p.groups.id,'x');assert.equal(p.size.fixed,6);assert.equal(p.shape,'pencil')}
 assert.equal(build({b:{kind:'variable',id:'y'},unit:'张',label:'版画'},[v,{...v,id:'y',unit:'张'}]).shape,'paper');
});
test('no symbol rounding, truncation, or counts for continuous units',()=>{
 for(const opts of [{unit:'kg'},{op:'divide'},{b:{kind:'value',value:1.5}},{b:{kind:'value',value:-1}},{b:{kind:'value',value:15}}])assert.equal(build(opts),undefined);
 assert.equal(build({},[{...v,step:.5}]),undefined);
});

// Use the same evaluated values as the worksheet. Never round or sample objects.
export function equalGroups(model, subject=""){
 if(model.formulas.length!==1)return;
 const f=model.formulas[0];
 if(f.op!=="multiply"||! /^(支|枝|枚|张|張|个|件|颗|本|粒|根|只|把|块|朵|pcs|items?|pencils?|sheets?|crayons?|pieces?|Stück|Stifte|feuilles?|crayons?)$/iu.test(f.unit?.trim()))return;
 function dimension(op){
  if(op.kind==="value")return {min:op.value,max:op.value,step:1,fixed:op.value};
  return model.variables.find(v=>v.id===op.id);
 }
 let groups=dimension(f.a),size=dimension(f.b);
 if(![groups,size].every(v=>v&&[v.min,v.max,v.step].every(Number.isSafeInteger)&&v.min>=0&&v.max>0))return;
 if(groups.fixed!==undefined||size.fixed===undefined&&(/^(盒|批|组|排|箱|袋|包|boxes|groups|batches)$/i.test(size.unit)||groups.unit===f.unit&&size.unit!==f.unit))[groups,size]=[size,groups];
 if(!groups.id||groups.max>12||size.max>16||groups.max*size.max>96)return;
 const hint=f.label+" "+subject;
 const shape=/彩笔|鉛筆|铅笔|pencils?|crayons?|Stifte/iu.test(hint)?"pencil":/版画|纸张|sheets?|feuilles?/iu.test(hint)?"paper":"dot";
 return {groups,size,f,shape};
}

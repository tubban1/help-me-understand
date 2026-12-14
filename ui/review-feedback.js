// Browser-side feedback is limited to the connected, negotiated host.
// The receipt never claims a reviewer has actually evaluated the image.
export async function deliverFrameForReview({bridge,root,ready,capture,isDisposed,requested=false}){
 if(root.dataset.reviewStatus==="pending")return {status:"busy"};
 const supported=!!(bridge?.updateModelContext&&bridge?.getHostCapabilities?.()?.updateModelContext?.image);
 if(!supported){root.dataset.reviewStatus="unsupported";return {status:"unsupported"}}
 root.dataset.reviewStatus="pending";
 try{
  await ready();if(isDisposed())return {status:"cancelled"};
  const {data,evidence,frame}=await capture();
  if(!data||data.length>1500000)throw Error("Artwork image exceeds context size");
  if(isDisposed())return {status:"cancelled"};
  const result=await bridge.updateModelContext({content:[
   {type:"text",text:(requested?"User-authorized visual review requested by the host.":"User explicitly shared the current Help Me Understand artwork for visual critique.")+" This is one actual rendered frame, not a completed review. Inspect visual concept, composition, hierarchy, legibility, material, originality and supplied facts; revise concrete defects and request fresh pixels. Do not claim motion or interaction was tested from this frame. Frame: "+JSON.stringify(frame)+"\nRender evidence (advisory): "+JSON.stringify(evidence)},
   {type:"image",mimeType:"image/jpeg",data}]});
  if(result?.isError)throw Error("Host rejected image context");
  if(!isDisposed())root.dataset.reviewStatus="context-accepted";
  return {status:"context-accepted"};
 }catch(e){if(!isDisposed())root.dataset.reviewStatus="failed";return {status:"failed",reason:String(e.message).slice(0,240)}}
}

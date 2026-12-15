// Unwired policy foundation. This module alone does not authorize an HTTP request.
// Authenticated owner, account and password session proofs must be supplied by a trusted server adapter.
import {z} from "zod";
const uuid=z.string().uuid(),ts=z.number().int().nonnegative().safe(),version=z.number().int().min(1).max(2147483647);
export const actions=["view","interact","export","fork","comment","edit","manage"];
const rights=z.object({interact:z.boolean().default(true),export:z.boolean().default(false),fork:z.boolean().default(false),comment:z.boolean().default(false)}).strict();
const access=z.enum(["link","password","members","public"]);
export const sharePolicySchema=z.object({
 id:uuid,workId:uuid,ownerId:uuid,access,rights,
 version:z.discriminatedUnion("kind",[z.object({kind:z.literal("pinned"),number:version}).strict(),z.object({kind:z.literal("latest")}).strict()]),
 createdAt:ts,notBefore:ts.nullable().default(null),expiresAt:ts.nullable().default(null),revokedAt:ts.nullable().default(null),
 revision:z.number().int().positive().default(1),indexed:z.boolean().default(false),
 members:z.array(uuid).max(100).default([])
}).strict().superRefine((p,c)=>{
 if(p.expiresAt!==null&&p.expiresAt<=Math.max(p.createdAt,p.notBefore??0))c.addIssue({code:"custom",message:"Invalid availability interval"});
 if(p.notBefore!==null&&p.notBefore<p.createdAt)c.addIssue({code:"custom",message:"Availability cannot predate creation"});
 if(p.revokedAt!==null&&p.revokedAt<p.createdAt)c.addIssue({code:"custom",message:"Revocation cannot predate creation"});
 if(p.indexed&&(p.access!=="public"||p.expiresAt!==null||p.notBefore!==null))c.addIssue({code:"custom",message:"Only unconditional public publication may be indexed"});
 if(p.access==="members"&&!p.members.length)c.addIssue({code:"custom",message:"Members grant requires recipients"});
 if(p.access!=="members"&&p.members.length)c.addIssue({code:"custom",message:"Recipients only valid for members grants"});
 if(new Set(p.members).size!==p.members.length)c.addIssue({code:"custom",message:"Duplicate recipients"});
 if(p.rights.comment&&p.access!=="members")c.addIssue({code:"custom",message:"Initial comment policy requires named members"});
});
export function createSharePolicy({id,workId,ownerId,version:ver,now,access="link",permissions={},startsAt=null,endsAt=now+7*86400000,members=[],indexed=false,followLatest=false}){
 return sharePolicySchema.parse({id,workId,ownerId,access,rights:permissions,version:followLatest?{kind:"latest"}:{kind:"pinned",number:ver},createdAt:now,notBefore:startsAt,expiresAt:endsAt,indexed,members});
}
// Only trusted authenticated context, never directly accept these fields from the caller.
const proof=z.object({now:ts,accountId:uuid.nullable().default(null),linkVerified:z.boolean().default(false),passwordSession:z.object({shareId:uuid,revision:z.number().int().positive(),expiresAt:ts}).strict().nullable().default(null),work:z.object({id:uuid,ownerId:uuid,publishedLatest:version,expiresAt:ts.nullable(),deleted:z.boolean(),availablePublishedVersions:z.array(version).max(1000)}).strict()}).strict();
export function decideShare(raw,context,action="view"){
 let p,c;try{p=sharePolicySchema.parse(raw);c=proof.parse(context)}catch{return {allow:false,reason:"unavailable"}}
 const deny=()=>({allow:false,reason:"unavailable"});
 if(!actions.includes(action)||c.work.id!==p.workId||c.work.ownerId!==p.ownerId||c.work.deleted||c.work.expiresAt!==null&&c.now>=c.work.expiresAt||p.revokedAt!==null||c.now<(p.notBefore??p.createdAt)||p.expiresAt!==null&&c.now>=p.expiresAt)return deny();
 const member=c.accountId!==null&&p.members.includes(c.accountId);
 if(p.access==="members"&&!member)return deny();
 if(["link","password"].includes(p.access)&&!c.linkVerified)return deny();
 if(p.access==="password"){const s=c.passwordSession;if(!s||s.shareId!==p.id||s.revision!==p.revision||c.now>=s.expiresAt)return deny()}
 // A viewing grant can never grant mutation of the original or its sharing settings.
 if(action==="edit"||action==="manage"||action!=="view"&&!p.rights[action])return deny();
 const selected=p.version.kind==="latest"?c.work.publishedLatest:p.version.number;
 if(!c.work.availablePublishedVersions.includes(selected))return deny();
 return {allow:true,version:selected,cache:"no-store",index:p.indexed&&p.access==="public",rights:{...p.rights,edit:false,manage:false}};
}

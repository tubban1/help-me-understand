import {chartDecisionSchema} from "./routing-schema.mjs";
// Compact transport envelope, full domain schema stays authoritative in prepare and full output validator.
import {z} from "zod";
const record=z.record(z.string(),z.unknown());
const bounded=z.string().min(1).max(650);
const canvas=z.object({width:z.number().int().min(600).max(1200),height:z.number().int().min(360).max(1600)}).strict();
const language=z.enum(["zh","en","de","fr"]).optional().describe("Output language for content, controls and voice. Use conversation language unless another language was requested.");
const document=z.looseObject({title:bounded,summary:bounded,language,canvas,elements:z.array(record).min(2).max(64)});
export const compactBase={review:z.literal("host").optional(),artboard:z.looseObject({title:bounded,summary:bounded,language,canvas,marks:z.array(record).min(2).max(64)}).optional(),director:record.optional(),repair:z.enum(["safe"]).optional(),document:document.optional(),portrait:document.optional(),narrowLayout:record.optional(),directionPlan:record.optional(),chartDecision:chartDecisionSchema.optional(),edits:z.array(record).max(32).optional()};
export const compactStory=z.looseObject({direction:z.enum(["editorial","whiteboard","cinematic"]).optional(),voice:z.enum(["device","silent"]).optional()}).optional();
export const compactExplorer=z.looseObject({variables:z.array(record).min(1).max(8),formulas:z.array(record).max(16).optional(),bindings:z.array(record).min(1).max(40)}).optional();
export const compactOutput=mode=>z.object({presentation:z.looseObject({mode:z.literal(mode),document,quality:z.object({peakVisibleLabels:z.number().int().nonnegative(),peakWeightedCharacters:z.number().int().nonnegative(),warnings:z.array(z.object({code:z.string(),ids:z.array(z.string()),message:z.string()}))}).strict(),portrait:document.optional()}),delivery:z.object({format:z.literal("world2-work-1"),mode:z.literal(mode),viewer:z.string(),shareLink:z.url().optional(),availableOutputs:z.array(z.enum(["json","png","svg"])),interactive:z.string(),renderStatus:z.enum(["portable-only","on-request"])}).strict()}).strict();

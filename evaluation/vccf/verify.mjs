import {verifyBundle} from "./adapter.mjs";
if(!process.argv[2])throw Error("run directory required");
console.log(JSON.stringify(await verifyBundle(process.argv[2])));

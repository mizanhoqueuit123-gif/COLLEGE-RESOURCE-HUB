import { bootstrapGeneratedLocalAdmin } from "../server/localAuth.ts";

const result = await bootstrapGeneratedLocalAdmin();
console.log(JSON.stringify(result));

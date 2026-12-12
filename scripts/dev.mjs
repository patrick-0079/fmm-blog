import "./build.mjs";
import { serve } from "./serve.mjs";

const server = await serve(Number(process.env.PORT || 4173));
console.log("http://127.0.0.1:" + server.address().port + "/");

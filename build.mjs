// Build with rolldown directly, using preserveModules (one output file per input
// module) — the same mode vinext's library build uses.
import { rolldown } from "rolldown";

const bundle = await rolldown({ input: ["src/index.js"] });
const { output } = await bundle.write({
  dir: "dist",
  format: "esm",
  preserveModules: true,
});
await bundle.close();

console.log("emitted files:", output.map((o) => o.fileName).join(", "));
console.log("\n--- dist/data.js ---");

import { asyncExec } from "./src/utils";
import * as fs from "node:fs/promises";

(async () => {
  const examples = await fs.readdir("./examples");

  for (const example of examples) {
    const { stdout, stderr } = await asyncExec(`FORCE_COLOR=1 npx tsx ./examples/${example}`);

    console.log();
    console.log(`Testing ${example}:`);
    console.log();

    if (!stderr) console.log(stdout);
  }

  console.log(`Completed ${examples.length} tests`);
})();

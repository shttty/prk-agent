import { openTestScratch } from "./scratch/open-test-scratch.mjs";
import { testEnvironment } from "./scratch/test-environment.mjs";

// Node's --import runs in the test coordinator before it starts the file workers.
if (!process.env.PRK_TEST_SCRATCH) {
  const scratch = openTestScratch();
  process.on("exit", () => { if (!scratch.close()) process.exitCode = 1; });
  for (const [key, value] of Object.entries(testEnvironment(scratch.path, scratch.path))) {
    if (value !== undefined) process.env[key] = value;
  }
}

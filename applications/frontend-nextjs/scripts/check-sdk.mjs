import { createClient } from "@hey-api/openapi-ts";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import configPromise from "../openapi-ts.config.mjs";

const config = await configPromise;

async function snapshot(root) {
  const files = new Map();
  async function visit(relative = "") {
    for (const entry of await readdir(join(root, relative), { withFileTypes: true })) {
      const name = join(relative, entry.name);
      if (entry.isDirectory()) {
        await visit(name);
      } else if (entry.isFile()) {
        files.set(name, await readFile(join(root, name)));
      }
    }
  }
  await visit();
  return files;
}

const scratch = await mkdtemp(join(tmpdir(), "playground-sdk-"));
try {
  await createClient({ ...config, output: scratch });
  const expected = await snapshot(scratch);
  const actual = await snapshot(config.output);
  const drift = [...new Set([...expected.keys(), ...actual.keys()])]
    .filter((name) => !expected.get(name)?.equals(actual.get(name) ?? Buffer.alloc(0)) || !actual.has(name))
    .sort();

  if (drift.length) {
    console.error("Hey API SDK is stale. Run npm run sdk:generate and commit the changed files.");
    console.error(drift.join("\n"));
    process.exitCode = 1;
  }
} finally {
  await rm(scratch, { force: true, recursive: true });
}

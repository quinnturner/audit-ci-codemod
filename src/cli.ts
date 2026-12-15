#!/usr/bin/env node
import { createInterface } from "readline";
import { readConfig, writeConfig } from "./config";
import { transform } from "./transform";

const defaultConfigPath = "./audit-ci.jsonc";

async function main() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const configPath = await new Promise<string>((resolve) => {
    rl.question(`What's the path for the audit-ci config? (${defaultConfigPath}) `, (answer) => {
      rl.close();
      resolve(answer.trim() || defaultConfigPath);
    });
  });

  const { originalFile, parsed } = readConfig(configPath);
  const newConfig = await transform(parsed);
  writeConfig(originalFile, newConfig, configPath);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

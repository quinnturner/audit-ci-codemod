import { readFileSync, statSync, writeFileSync } from "fs";
import { parse, update } from "jju";
import type { AuditCiConfig } from "./audit-ci";

export function readConfig(configPath: string): {
  originalFile: string;
  parsed: AuditCiConfig;
} {
  if (!statSync(configPath).isFile()) {
    throw new Error(`${configPath} is not a file`);
  }
  const file = readFileSync(configPath, "utf-8");
  return { originalFile: file, parsed: parse(file, { mode: "json5" }) };
}

export function writeConfig(originalInput: string, config: AuditCiConfig, configPath: string) {
  const output = update(originalInput, config, { mode: "json5" });
  writeFileSync(configPath, output, "utf-8");
}

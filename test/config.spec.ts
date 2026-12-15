import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readConfig, writeConfig } from "../src/config";

describe("readConfig / writeConfig", () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), "audit-ci-codemod-"));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it("throws when the config path is not a file", () => {
    expect(() => readConfig(directory)).toThrow("is not a file");
  });

  it("round-trips a JSONC config and preserves comments", () => {
    const configPath = path.join(directory, "audit-ci.jsonc");
    writeFileSync(
      configPath,
      `{
  // Do not remove this comment
  "high": true,
  "advisories": [1064917]
}
`,
    );

    const { originalFile, parsed } = readConfig(configPath);
    expect(parsed).toEqual({ high: true, advisories: [1064917] });

    writeConfig(originalFile, { ...parsed, low: true }, configPath);

    const updated = readFileSync(configPath, "utf8");
    expect(updated).toContain("// Do not remove this comment");
    expect(updated).toContain('"low": true');
    expect(readConfig(configPath).parsed).toEqual({
      high: true,
      advisories: [1064917],
      low: true,
    });
  });
});

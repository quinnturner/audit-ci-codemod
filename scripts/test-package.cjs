#!/usr/bin/env node
// Smoke test for the built package. Runs without test tooling so it can be
// executed by the oldest supported Node.js version (>=12.9.0), unlike vitest.
"use strict";
const assert = require("assert").strict;
const { spawnSync } = require("child_process");
const fs = require("fs");
const { createRequire } = require("module");
const os = require("os");
const path = require("path");

const packageDir = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const requireFromPackage = createRequire(path.join(packageDir, "package.json"));

for (const file of ["index.js", "index.d.ts", "cli.js", "config.js", "transform.js"]) {
  assert.ok(fs.existsSync(path.join(packageDir, "dist", file)), `Missing dist/${file}`);
}

// Parse the CLI without running it; this catches syntax the runtime cannot compile.
const parsed = spawnSync(process.execPath, ["--check", path.join(packageDir, "dist", "cli.js")], {
  encoding: "utf8",
});
assert.equal(parsed.status, 0, parsed.stderr);

const { transformAdvisoriesAndWhitelistToAllowlist } = requireFromPackage("./dist/index.js");
assert.deepEqual(
  new Set(
    transformAdvisoriesAndWhitelistToAllowlist({
      advisories: [1064917],
      whitelist: ["axios"],
      "path-whitelist": ["1064664|axios>follow-redirects"],
    }).allowlist,
  ),
  new Set([1064917, "axios", "1064664|axios>follow-redirects"]),
);

// Loading config.js proves the jju dependency resolves and runs on this runtime.
const { readConfig, writeConfig } = requireFromPackage("./dist/config.js");
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "audit-ci-codemod-"));
try {
  const configPath = path.join(temporary, "audit-ci.jsonc");
  fs.writeFileSync(configPath, '{\n  // legacy key\n  "advisories": [1]\n}\n', "utf8");
  const { originalFile, parsed: config } = readConfig(configPath);
  writeConfig(originalFile, { ...config, high: true }, configPath);
  const updated = fs.readFileSync(configPath, "utf8");
  assert.ok(updated.includes("// legacy key"), "Comments must be preserved");
  assert.ok(updated.includes('"high": true'), "New keys must be written");
} finally {
  // fs.rmSync and recursive fs.rmdirSync are newer than the minimum supported
  // Node.js version, so clean up manually
  for (const file of fs.readdirSync(temporary)) {
    fs.unlinkSync(path.join(temporary, file));
  }
  fs.rmdirSync(temporary);
}

console.log(`Verified @quinnturner/audit-ci-codemod package on Node.js ${process.version}`);

import type { AuditCiConfig } from "./audit-ci";
import { transformAdvisoryToGitHubAdvisoryId } from "./transforms/advisory-to-github";
import { transformAdvisoriesAndWhitelistToAllowlist } from "./transforms/whitelist-to-allowlist";

export async function transform(config: AuditCiConfig) {
  const allowlisted = transformAdvisoriesAndWhitelistToAllowlist(config);
  console.log("Performed migration from advisories, whitelist, and path-whitelist to allowlist");
  const newConfig = await transformAdvisoryToGitHubAdvisoryId(allowlisted);
  console.log("Performed migration from NPM advisories to GitHub advisories");
  return newConfig;
}

import * as https from "https";
import type { AuditCiConfig } from "../audit-ci";

export async function getGitHubAdvisoryIdFromAdvisory(advisory: number) {
  return new Promise<string>((resolve, reject) => {
    https.get(`https://www.npmjs.com/advisories/${advisory}`, (res) => {
      const { statusCode } = res;
      const contentType = res.headers["content-type"];

      // We expect to get a 301 redirect. Rather than following through, we just
      // need the location header.
      if (statusCode !== undefined && statusCode >= 300 && statusCode < 400) {
        const location = res.headers.location;
        const githubAdvisoryId =
          typeof location === "string" ? location.split("/").pop() : undefined;
        if (!githubAdvisoryId) {
          res.resume();
          reject(
            new Error(`Redirect response for advisory ${advisory} is missing a location header`),
          );
          return;
        }
        resolve(githubAdvisoryId);
        return;
      }

      let error: Error | undefined;
      // Any 2xx status code signals a successful response but
      // here we're only checking for 200.
      if (statusCode !== 200) {
        error = new Error(`Request Failed.\nStatus Code: ${statusCode}`);
      } else if (typeof contentType !== "string" || !contentType.startsWith("application/json")) {
        error = new Error(
          `Invalid content-type.\nExpected application/json but received ${contentType}`,
        );
      }
      if (error) {
        // Consume response data to free up memory
        res.resume();
        reject(error);
        return;
      }

      res.setEncoding("utf8");
      let rawData = "";
      res.on("data", (chunk) => {
        rawData += chunk;
      });
      res.on("end", () => {
        console.log(rawData);
        resolve(rawData);
      });
    });
  });
}

function getAdvisoryFromAllowlistPath(allowlist: string | number) {
  if (typeof allowlist === "number") {
    return allowlist;
  } else if (Number.isInteger(allowlist)) {
    const advisory = Number.parseInt(allowlist);
    return advisory;
  } else if (allowlist.includes("|")) {
    const advisory = allowlist.split("|")[0];
    if (Number.isInteger(advisory)) {
      // NPM advisory
      return advisory;
    } else {
      // GitHub advisory
      return undefined;
    }
  } else {
    return undefined;
  }
}

async function mapAdvisoryToGitHubAdvisoryId(allowlist: AuditCiConfig["allowlist"]) {
  const result = new Map<number, string>();
  const advisoriesToFetch = new Set(
    (allowlist?.map(getAdvisoryFromAllowlistPath) ?? []).filter(
      (advisory): advisory is number => advisory !== undefined,
    ),
  );
  const promises = Array.from(advisoriesToFetch).map(async (advisory) => {
    const githubAdvisory = await getGitHubAdvisoryIdFromAdvisory(advisory);
    result.set(advisory, githubAdvisory);
    return githubAdvisory;
  });
  await Promise.allSettled(promises);
  // TODO Error handling and retrying failed promises
  return result;
}

export async function transformAdvisoryToGitHubAdvisoryId(config: AuditCiConfig) {
  const map = await mapAdvisoryToGitHubAdvisoryId(config.allowlist);
  const allowlist = config.allowlist ?? [];
  const newConfig: AuditCiConfig = {
    ...config,
    allowlist: allowlist.map((entry) => {
      if (typeof entry === "number") {
        return map.get(entry) || entry;
      } else if (Number.isInteger(entry)) {
        const advisory = Number.parseInt(entry);
        return map.get(advisory) || advisory;
      } else if (entry.includes("|")) {
        const [advisory, ...rest] = entry.split("|");
        const potentiallyAnNpmAdvisory = Number.parseInt(advisory, 10);
        if (Number.isInteger(potentiallyAnNpmAdvisory) && !Number.isNaN(potentiallyAnNpmAdvisory)) {
          return (map.get(potentiallyAnNpmAdvisory) || advisory) + "|" + rest.join("");
        } else {
          // GitHub advisory
          return entry;
        }
      } else {
        return entry;
      }
    }),
  };
  return newConfig;
}

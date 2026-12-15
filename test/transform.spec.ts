import { EventEmitter } from "events";
import type { ClientRequest, IncomingMessage } from "http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuditCiConfig } from "../src/audit-ci";
import {
  getGitHubAdvisoryIdFromAdvisory,
  transformAdvisoryToGitHubAdvisoryId,
} from "../src/transforms/advisory-to-github";
import { transformAdvisoriesAndWhitelistToAllowlist } from "../src/transforms/whitelist-to-allowlist";
import {
  deprecatedWhitelistWithInvalidAdvisoryIdsConfig,
  fullAdvisoryToGitHubAdvisoryConfig,
} from "./configs";

const httpsGet = vi.hoisted(() =>
  vi.fn<
    (
      url: string | URL,
      optionsOrCallback: unknown,
      callback?: (response: IncomingMessage) => void,
    ) => ClientRequest
  >(),
);

vi.mock("https", () => ({ get: httpsGet }));

function mockAdvisoryResponses(
  responseShaper: (advisory: number) => {
    statusCode: number;
    headers: Record<string, string>;
  },
) {
  httpsGet.mockImplementation((url, optionsOrCallback, callback) => {
    const respond = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    const advisory = Number(String(url).split("/").pop());
    const response = Object.assign(new EventEmitter(), responseShaper(advisory), {
      resume: vi.fn(),
    }) as unknown as IncomingMessage;
    respond?.(response);
    return new EventEmitter() as unknown as ClientRequest;
  });
}

afterEach(() => {
  httpsGet.mockReset();
});

describe("transformAdvisoriesAndWhitelistToAllowlist", () => {
  it("merges the deprecated properties into allowlist", () => {
    const result = transformAdvisoriesAndWhitelistToAllowlist(
      deprecatedWhitelistWithInvalidAdvisoryIdsConfig,
    );
    expect(result.whitelist).toBeUndefined();
    expect(result["path-whitelist"]).toBeUndefined();
    expect(result.advisories).toBeUndefined();

    const expectedSort = [
      4,
      "jest",
      "6|mocha",
      "axios",
      "audit-ci",
      "1234|axios",
      "2345|audit-ci",
      1,
      2,
      3,
    ].sort((a, b) => `${a}`.localeCompare(`${b}`));
    const resultedSort = [...(result.allowlist ?? [])].sort((a, b) => `${a}`.localeCompare(`${b}`));
    expect(resultedSort).toEqual(expectedSort);
  });
});

describe("mapAdvisoryToGitHubAdvisoryId", () => {
  const githubAdvisories = new Map([
    [1064664, "GHSA-74fj-2j2h-c42q"],
    [1065494, "GHSA-4w2v-q235-vp99"],
    [1064917, "GHSA-cph5-m8f7-6c5x"],
  ]);

  it("maps NPM advisory ids to GitHub advisory ids from the redirect location", async () => {
    mockAdvisoryResponses((advisory) => ({
      statusCode: 301,
      headers: {
        location: `https://github.com/advisories/${githubAdvisories.get(advisory)}`,
      },
    }));

    const config = await transformAdvisoryToGitHubAdvisoryId(fullAdvisoryToGitHubAdvisoryConfig);
    const desired: Readonly<AuditCiConfig> = {
      low: true,
      allowlist: [
        "GHSA-74fj-2j2h-c42q|axios>follow-redirects",
        "GHSA-74fj-2j2h-c42q|github-build>axios>follow-redirects",
        "GHSA-74fj-2j2h-c42q",
        "GHSA-4w2v-q235-vp99",
        "GHSA-4w2v-q235-vp99|axios",
        "GHSA-4w2v-q235-vp99|github-build>axios",
        "GHSA-cph5-m8f7-6c5x",
        "GHSA-cph5-m8f7-6c5x|axios",
        "GHSA-cph5-m8f7-6c5x|github-build>axios",
        "axios",
        "github-build",
        "*|jest",
      ],
    };
    expect(config).toEqual(desired);
  });

  it("rejects when npm no longer responds with a redirect", async () => {
    mockAdvisoryResponses(() => ({ statusCode: 404, headers: {} }));

    await expect(getGitHubAdvisoryIdFromAdvisory(1064664)).rejects.toThrow("Request Failed");
  });
});

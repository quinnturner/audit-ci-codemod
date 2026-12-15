# audit-ci-codemod

Ensure that your `audit-ci` config is up to date with a codemod!

```sh
npx @quinnturner/audit-ci-codemod
```

## Requirements

Runs on Node.js `>=12.9.0` so it can migrate configs in legacy CI environments.
Development tooling (build, tests, linting) requires Node.js `>=22.13.0`.

## Examples

```jsonc
{
  // This is a comment, whoa
  "low": true,
  "advisories": [1064917],
  "whitelist": ["axios"],
  "path-whitelist": ["1064664|axios>follow-redirects"],
  "allowlist": [
    // GHSA-74fj-2j2h-c42q
    "1064664|github-build>axios>follow-redirects",
    1064664,
    // GHSA-4w2v-q235-vp99
    1065494,
    "1065494|axios",
    "1065494|github-build>axios",
    // GHSA-cph5-m8f7-6c5x
    "1064917|axios",
    "1064917|github-build>axios",
    // Others to ensure modules and wildcards are supported
    "github-build",
    "*|jest",
  ],
}
```

Turns into

```jsonc
{
  // This is a comment, whoa
  "low": true,
  "allowlist": [
    // GHSA-74fj-2j2h-c42q
    "GHSA-74fj-2j2h-c42q|github-build>axios>follow-redirects",
    "GHSA-74fj-2j2h-c42q",
    // GHSA-4w2v-q235-vp99
    "GHSA-4w2v-q235-vp99",
    "GHSA-4w2v-q235-vp99|axios",
    "GHSA-4w2v-q235-vp99|github-build>axios",
    // GHSA-cph5-m8f7-6c5x
    "GHSA-cph5-m8f7-6c5x|axios",
    "GHSA-cph5-m8f7-6c5x|github-build>axios",
    // Others to ensure modules and wildcards are supported
    "github-build",
    "*|jest",
    "GHSA-cph5-m8f7-6c5x",
    "axios",
    "GHSA-74fj-2j2h-c42q|axios>follow-redirects",
  ],
}
```

## Development

```sh
pnpm install
pnpm build         # compile src/ to dist/ with tsc
pnpm test          # vitest (watch mode)
pnpm coverage      # vitest run --coverage
pnpm check-types   # type-check with tsc
pnpm check         # lint + format with oxlint and oxfmt
pnpm test:package  # smoke test the built dist/ on the current Node.js
```

## Releasing

Releases use npm [staged publishing](https://docs.npmjs.com/cli/v11/commands/npm-stage), so a maintainer reviews every release before it goes live:

1. Bump `version` in `package.json` on `main` (prerelease versions such as `1.2.0-beta.0` are staged under the `next` tag).
2. Run the **Validate and stage npm release** workflow (Actions → Run workflow, enable `stage`). The `validate` job re-runs all checks and packs the tarball; the `stage` job submits it to npm staging over OIDC trusted publishing — no publish tokens are used.
3. Review the staged release and approve it with your 2FA: `npm stage list`, then `npm stage approve <stage-id>` (or approve it on the npm website). Approving publishes the package with its `latest`/`next` tag.

One-time setup: add a **GitHub Actions trusted publisher** for `@quinnturner/audit-ci-codemod` on npmjs.com (package settings) pointing at this repository, workflow `npmpublish.yml`, environment `npm`, with **stage publish** permission — or equivalently:

```sh
npm trust github @quinnturner/audit-ci-codemod \
  --repo quinnturner/audit-ci-codemod \
  --file npmpublish.yml \
  --env npm \
  --allow-stage-publish
```

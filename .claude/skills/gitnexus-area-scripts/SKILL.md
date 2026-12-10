---
name: gitnexus-area-scripts
description: "Skill for the Scripts area of helpbutton.qs. 13 symbols across 5 files."
---

# Scripts

13 symbols | 5 files | Cohesion: 100%

## When to Use

- Working with code in `scripts/`
- Understanding how bumpVersion, highestChangeTypeFromCommits, main work
- Modifying scripts-related functionality

## Key Files

| File | Symbols |
|------|---------|
| `scripts/rc-version-helper.mjs` | bumpVersion, highestChangeTypeFromCommits, main, parseSemver, run (+1) |
| `scripts/post-build.mjs` | jsFiles, main, tokensLeft |
| `scripts/generate-readme-pdf.mjs` | detectChrome, main |
| `scripts/build-date.cjs` | buildDateString |
| `scripts/build-tokens.cjs` | buildTokens |

## Key Symbols

| Symbol | Type | File | Line |
|--------|------|------|------|
| `bumpVersion` | Function | `scripts/rc-version-helper.mjs` | 53 |
| `highestChangeTypeFromCommits` | Function | `scripts/rc-version-helper.mjs` | 74 |
| `main` | Function | `scripts/rc-version-helper.mjs` | 98 |
| `parseSemver` | Function | `scripts/rc-version-helper.mjs` | 26 |
| `run` | Function | `scripts/rc-version-helper.mjs` | 9 |
| `semverToString` | Function | `scripts/rc-version-helper.mjs` | 42 |
| `jsFiles` | Function | `scripts/post-build.mjs` | 38 |
| `main` | Function | `scripts/post-build.mjs` | 75 |
| `tokensLeft` | Function | `scripts/post-build.mjs` | 57 |
| `buildDateString` | Function | `scripts/build-date.cjs` | 10 |
| `buildTokens` | Function | `scripts/build-tokens.cjs` | 28 |
| `detectChrome` | Function | `scripts/generate-readme-pdf.mjs` | 15 |
| `main` | Function | `scripts/generate-readme-pdf.mjs` | 58 |

## Execution Flows

| Flow | Type | Steps |
|------|------|-------|
| `Main → ParseSemver` | intra_community | 3 |
| `Main → SemverToString` | intra_community | 3 |

## How to Explore

1. `context({name: "bumpVersion"})` — see callers and callees
2. `query({search_query: "scripts"})` — find related execution flows
3. Read key files listed above for implementation details
4. `explain({target: "<file or symbol>"})` — persisted taint findings (source→sink data flows), when indexed with `--pdg`

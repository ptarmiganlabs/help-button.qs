---
name: gitnexus-area-platform
description: "Skill for the Platform area of helpbutton.qs. 19 symbols across 5 files."
---

# Platform

19 symbols | 5 files | Cohesion: 93%

## When to Use

- Working with code in `src/`
- Understanding how getCurrentSheetId, getObjectSelector, getSheetObjects work
- Modifying platform-related functionality

## Key Files

| File | Symbols |
|------|---------|
| `src/platform/client-managed.js` | getCurrentSheetId, getObjectSelector, getSheetObjects, getToolbarAnchor, getToolbarAnchorSelector (+3) |
| `src/platform/cloud.js` | getObjectSelector, getToolbarAnchor, getToolbarAnchorSelector, getCurrentSheetId, getSheetObjects |
| `src/platform/index.js` | detectPlatform, detectPlatformType, getPlatformAdapter |
| `src/util/product-info.js` | fetchSenseVersionInfo, parseProductInfoText |
| `src/platform/selectors.js` | getSelectors |

## Entry Points

Start here when exploring this area:

- **`getCurrentSheetId`** (Function) — `src/platform/client-managed.js:166`
- **`getObjectSelector`** (Function) — `src/platform/client-managed.js:305`
- **`getSheetObjects`** (Function) — `src/platform/client-managed.js:222`
- **`getToolbarAnchor`** (Function) — `src/platform/client-managed.js:85`
- **`getToolbarAnchorSelector`** (Function) — `src/platform/client-managed.js:96`

## Key Symbols

| Symbol | Type | File | Line |
|--------|------|------|------|
| `getCurrentSheetId` | Function | `src/platform/client-managed.js` | 166 |
| `getObjectSelector` | Function | `src/platform/client-managed.js` | 305 |
| `getSheetObjects` | Function | `src/platform/client-managed.js` | 222 |
| `getToolbarAnchor` | Function | `src/platform/client-managed.js` | 85 |
| `getToolbarAnchorSelector` | Function | `src/platform/client-managed.js` | 96 |
| `getObjectSelector` | Function | `src/platform/cloud.js` | 219 |
| `getToolbarAnchor` | Function | `src/platform/cloud.js` | 27 |
| `getToolbarAnchorSelector` | Function | `src/platform/cloud.js` | 38 |
| `getSelectors` | Function | `src/platform/selectors.js` | 86 |
| `getSenseVersion` | Function | `src/platform/client-managed.js` | 20 |
| `resolveCodePath` | Function | `src/platform/client-managed.js` | 60 |
| `detectPlatform` | Function | `src/platform/index.js` | 28 |
| `detectPlatformType` | Function | `src/platform/index.js` | 17 |
| `getPlatformAdapter` | Function | `src/platform/index.js` | 59 |
| `fetchSenseVersionInfo` | Function | `src/util/product-info.js` | 60 |
| `parseProductInfoText` | Function | `src/util/product-info.js` | 23 |
| `getCurrentSheetId` | Function | `src/platform/cloud.js` | 113 |
| `getSheetObjects` | Function | `src/platform/cloud.js` | 138 |
| `compareVersions` | Function | `src/platform/client-managed.js` | 44 |

## Execution Flows

| Flow | Type | Steps |
|------|------|-------|
| `GatherContextData → ParseProductInfoText` | cross_community | 5 |
| `GatherContextData → ParseProductInfoText` | cross_community | 5 |
| `Component → ParseProductInfoText` | cross_community | 5 |
| `GatherContextData → FetchSenseVersionInfo` | cross_community | 4 |
| `Component → CompareVersions` | cross_community | 4 |
| `GatherContextData → FetchSenseVersionInfo` | cross_community | 4 |
| `Component → FetchSenseVersionInfo` | cross_community | 4 |
| `Component → DetectPlatformType` | cross_community | 3 |
| `DetectPlatform → FetchSenseVersionInfo` | intra_community | 3 |

## How to Explore

1. `context({name: "getCurrentSheetId"})` — see callers and callees
2. `query({search_query: "platform"})` — find related execution flows
3. Read key files listed above for implementation details
4. `explain({target: "<file or symbol>"})` — persisted taint findings (source→sink data flows), when indexed with `--pdg`

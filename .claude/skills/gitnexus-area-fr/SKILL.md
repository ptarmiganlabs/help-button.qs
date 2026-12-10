---
name: gitnexus-area-fr
description: "Skill for the Fr area of helpbutton.qs. 47 symbols across 2 files."
---

# Fr

47 symbols | 2 files | Cohesion: 72%

## When to Use

- Working with code in `legacy/`
- Understanding how closePopup, openPopup, togglePopup work
- Modifying fr-related functionality

## Key Files

| File | Symbols |
|------|---------|
| `legacy/variants/bug-report/fr/helpbutton-qs.js` | closePopup, openPopup, togglePopup, fetchTemplateContext, gatherContext (+25) |
| `legacy/variants/basic/fr/helpbutton-qs.js` | buildStyles, createHelpButton, escapeHtml, cleanup, onMutation (+12) |

## Key Symbols

| Symbol | Type | File | Line |
|--------|------|------|------|
| `closePopup` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 1434 |
| `openPopup` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 1428 |
| `togglePopup` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 1440 |
| `fetchTemplateContext` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 531 |
| `gatherContext` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 462 |
| `getAppAndSheetId` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 389 |
| `getSenseVersion` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 436 |
| `getUrlPath` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 401 |
| `getUserInfo` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 409 |
| `init` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 1562 |
| `log` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 353 |
| `resolveTemplateFields` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 562 |
| `submitBugReport` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 933 |
| `watchForRemoval` | Function | `legacy/variants/bug-report/fr/helpbutton-qs.js` | 1630 |
| `buildStyles` | Function | `legacy/variants/basic/fr/helpbutton-qs.js` | 375 |
| `createHelpButton` | Function | `legacy/variants/basic/fr/helpbutton-qs.js` | 497 |
| `escapeHtml` | Function | `legacy/variants/basic/fr/helpbutton-qs.js` | 290 |
| `cleanup` | Function | `legacy/variants/basic/fr/helpbutton-qs.js` | 708 |
| `onMutation` | Function | `legacy/variants/basic/fr/helpbutton-qs.js` | 701 |
| `poll` | Function | `legacy/variants/basic/fr/helpbutton-qs.js` | 687 |

## Execution Flows

| Flow | Type | Steps |
|------|------|-------|
| `WatchForRemoval → BuildStyles` | cross_community | 4 |
| `WatchForRemoval → EscapeHtml` | cross_community | 4 |
| `WatchForRemoval → Log` | cross_community | 4 |
| `WatchForRemoval → MakeSvg` | cross_community | 4 |
| `WatchForRemoval → BuildStyles` | cross_community | 4 |
| `WatchForRemoval → EscapeHtml` | cross_community | 4 |
| `WatchForRemoval → Log` | cross_community | 4 |
| `WatchForRemoval → MakeSvg` | cross_community | 4 |
| `OnMutation → BuildStyles` | intra_community | 3 |
| `OnMutation → EscapeHtml` | intra_community | 3 |

## How to Explore

1. `context({name: "closePopup"})` — see callers and callees
2. `query({search_query: "fr"})` — find related execution flows
3. Read key files listed above for implementation details
4. `explain({target: "<file or symbol>"})` — persisted taint findings (source→sink data flows), when indexed with `--pdg`

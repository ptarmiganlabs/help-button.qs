---
name: gitnexus-area-i18n
description: "Skill for the I18n area of helpbutton.qs. 5 symbols across 4 files."
---

# I18n

5 symbols | 4 files | Cohesion: 47%

## When to Use

- Working with code in `src/`
- Understanding how setForceLocale, classify, applyPresetToNewTooltips work
- Modifying i18n-related functionality

## Key Files

| File | Symbols |
|------|---------|
| `src/index.js` | classify, component |
| `src/i18n/index.js` | setForceLocale |
| `src/theme/presets.js` | applyPresetToNewTooltips |
| `src/util/template-fields.js` | fetchTemplateContext |

## Entry Points

Start here when exploring this area:

- **`setForceLocale`** (Function) — `src/i18n/index.js:42`
- **`classify`** (Function) — `src/index.js:151`
- **`applyPresetToNewTooltips`** (Function) — `src/theme/presets.js:377`
- **`fetchTemplateContext`** (Function) — `src/util/template-fields.js:34`
- **`component`** (Method) — `src/index.js:52`

## Key Symbols

| Symbol | Type | File | Line |
|--------|------|------|------|
| `setForceLocale` | Function | `src/i18n/index.js` | 42 |
| `classify` | Function | `src/index.js` | 151 |
| `applyPresetToNewTooltips` | Function | `src/theme/presets.js` | 377 |
| `fetchTemplateContext` | Function | `src/util/template-fields.js` | 34 |
| `component` | Method | `src/index.js` | 52 |

## Execution Flows

| Flow | Type | Steps |
|------|------|-------|
| `Component → ParseProductInfoText` | cross_community | 5 |
| `Component → CompareVersions` | cross_community | 4 |
| `Component → FetchSenseVersionInfo` | cross_community | 4 |
| `Component → DetectPlatformType` | cross_community | 3 |

## How to Explore

1. `context({name: "setForceLocale"})` — see callers and callees
2. `query({search_query: "i18n"})` — find related execution flows
3. Read key files listed above for implementation details
4. `explain({target: "<file or symbol>"})` — persisted taint findings (source→sink data flows), when indexed with `--pdg`

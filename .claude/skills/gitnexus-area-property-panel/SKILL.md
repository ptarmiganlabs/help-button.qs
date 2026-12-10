---
name: gitnexus-area-property-panel
description: "Skill for the Property-panel area of helpbutton.qs. 16 symbols across 6 files."
---

# Property-panel

16 symbols | 6 files | Cohesion: 96%

## When to Use

- Working with code in `src/`
- Understanding how evaluateStringExpression, isExpressionText, writeStringProperty work
- Modifying property-panel-related functionality

## Key Files

| File | Symbols |
|------|---------|
| `src/property-panel/tooltips-section.js` | resolvePreviewSource, persistTooltipProperty, onSave, openTooltipContentEditor, action (+2) |
| `src/util/string-expression.js` | evaluateStringExpression, isExpressionText, writeStringProperty, readStringProperty |
| `src/property-panel/object-list.js` | getObjectList, getCurrentSheetId |
| `src/property-panel/theme-section.js` | change |
| `src/theme/presets.js` | applyPreset |
| `src/util/color.js` | toPickerObj |

## Entry Points

Start here when exploring this area:

- **`evaluateStringExpression`** (Function) — `src/util/string-expression.js:90`
- **`isExpressionText`** (Function) — `src/util/string-expression.js:36`
- **`writeStringProperty`** (Function) — `src/util/string-expression.js:71`
- **`readStringProperty`** (Function) — `src/util/string-expression.js:46`
- **`applyPreset`** (Function) — `src/theme/presets.js:314`

## Key Symbols

| Symbol | Type | File | Line |
|--------|------|------|------|
| `evaluateStringExpression` | Function | `src/util/string-expression.js` | 90 |
| `isExpressionText` | Function | `src/util/string-expression.js` | 36 |
| `writeStringProperty` | Function | `src/util/string-expression.js` | 71 |
| `readStringProperty` | Function | `src/util/string-expression.js` | 46 |
| `applyPreset` | Function | `src/theme/presets.js` | 314 |
| `tooltipsSection` | Function | `src/property-panel/tooltips-section.js` | 34 |
| `toPickerObj` | Function | `src/util/color.js` | 16 |
| `action` | Method | `src/property-panel/tooltips-section.js` | 285 |
| `action` | Method | `src/property-panel/tooltips-section.js` | 344 |
| `resolvePreviewSource` | Function | `src/property-panel/tooltips-section.js` | 433 |
| `persistTooltipProperty` | Function | `src/property-panel/tooltips-section.js` | 454 |
| `openTooltipContentEditor` | Function | `src/property-panel/tooltips-section.js` | 401 |
| `getObjectList` | Function | `src/property-panel/object-list.js` | 16 |
| `getCurrentSheetId` | Function | `src/property-panel/object-list.js` | 32 |
| `change` | Function | `src/property-panel/theme-section.js` | 28 |
| `onSave` | Method | `src/property-panel/tooltips-section.js` | 435 |

## Execution Flows

| Flow | Type | Steps |
|------|------|-------|
| `Action → EscapeHtml` | cross_community | 9 |
| `Action → EscapeHtml` | cross_community | 9 |
| `Action → VimeoId` | cross_community | 8 |
| `Action → YoutubeId` | cross_community | 8 |
| `Action → VimeoId` | cross_community | 8 |
| `Action → YoutubeId` | cross_community | 8 |
| `Action → Wrap` | cross_community | 6 |
| `Action → RenderPreviewNotice` | cross_community | 6 |
| `Action → Wrap` | cross_community | 6 |
| `Action → RenderPreviewNotice` | cross_community | 6 |

## How to Explore

1. `context({name: "evaluateStringExpression"})` — see callers and callees
2. `query({search_query: "property-panel"})` — find related execution flows
3. Read key files listed above for implementation details
4. `explain({target: "<file or symbol>"})` — persisted taint findings (source→sink data flows), when indexed with `--pdg`

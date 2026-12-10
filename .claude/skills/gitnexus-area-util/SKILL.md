---
name: gitnexus-area-util
description: "Skill for the Util area of helpbutton.qs. 36 symbols across 8 files."
---

# Util

36 symbols | 8 files | Cohesion: 84%

## When to Use

- Working with code in `src/`
- Understanding how renderPreview, renderPreviewNotice, updatePreview work
- Modifying util-related functionality

## Key Files

| File | Symbols |
|------|---------|
| `src/util/markdown-shortcuts.js` | applyBold, applyCode, applyItalic, applyLink, attachMarkdownShortcuts (+7) |
| `src/util/markdown.js` | escapeHtml, filterMediaUris, iframeHtml, isAllowedUri, markdownToHtml (+4) |
| `src/util/timestamp-formats.js` | ampm, formatTimestamp, hours12, pad2, tzOffsetString |
| `src/util/menu-item-merge.js` | getMenuItemMergeKey, isMenuItemVisible, mergeMenuItems, normalizeMenuItemMergeMode |
| `src/ui/markdown-toolbar.js` | renderPreview, renderPreviewNotice, updatePreview |
| `src/util/markdown.test.js` | render |
| `src/ui/bug-report-dialog.js` | buildPayload |
| `src/ui/feedback-dialog.js` | buildPayload |

## Entry Points

Start here when exploring this area:

- **`renderPreview`** (Function) — `src/ui/markdown-toolbar.js:276`
- **`renderPreviewNotice`** (Function) — `src/ui/markdown-toolbar.js:282`
- **`updatePreview`** (Function) — `src/ui/markdown-toolbar.js:293`
- **`markdownToHtml`** (Function) — `src/util/markdown.js:310`
- **`applyBold`** (Function) — `src/util/markdown-shortcuts.js:168`

## Key Symbols

| Symbol | Type | File | Line |
|--------|------|------|------|
| `renderPreview` | Function | `src/ui/markdown-toolbar.js` | 276 |
| `renderPreviewNotice` | Function | `src/ui/markdown-toolbar.js` | 282 |
| `updatePreview` | Function | `src/ui/markdown-toolbar.js` | 293 |
| `markdownToHtml` | Function | `src/util/markdown.js` | 310 |
| `applyBold` | Function | `src/util/markdown-shortcuts.js` | 168 |
| `applyCode` | Function | `src/util/markdown-shortcuts.js` | 176 |
| `applyItalic` | Function | `src/util/markdown-shortcuts.js` | 172 |
| `applyLink` | Function | `src/util/markdown-shortcuts.js` | 180 |
| `attachMarkdownShortcuts` | Function | `src/util/markdown-shortcuts.js` | 205 |
| `formatTimestamp` | Function | `src/util/timestamp-formats.js` | 131 |
| `applyBlockquote` | Function | `src/util/markdown-shortcuts.js` | 192 |
| `applyOrderedList` | Function | `src/util/markdown-shortcuts.js` | 184 |
| `applyUnorderedList` | Function | `src/util/markdown-shortcuts.js` | 188 |
| `isMenuItemVisible` | Function | `src/util/menu-item-merge.js` | 28 |
| `mergeMenuItems` | Function | `src/util/menu-item-merge.js` | 109 |
| `normalizeMenuItemMergeMode` | Function | `src/util/menu-item-merge.js` | 18 |
| `escapeHtml` | Function | `src/util/markdown.js` | 29 |
| `filterMediaUris` | Function | `src/util/markdown.js` | 244 |
| `iframeHtml` | Function | `src/util/markdown.js` | 81 |
| `isAllowedUri` | Function | `src/util/markdown.js` | 221 |

## Execution Flows

| Flow | Type | Steps |
|------|------|-------|
| `Action → EscapeHtml` | cross_community | 9 |
| `Action → EscapeHtml` | cross_community | 9 |
| `Action → VimeoId` | cross_community | 8 |
| `Action → YoutubeId` | cross_community | 8 |
| `Action → VimeoId` | cross_community | 8 |
| `Action → YoutubeId` | cross_community | 8 |
| `Action → RenderPreviewNotice` | cross_community | 6 |
| `Action → RenderPreviewNotice` | cross_community | 6 |
| `OpenMarkdownEditorDialog → Notify` | cross_community | 5 |
| `RegisterHelpConfig → GetMenuItemMergeKey` | cross_community | 5 |

## How to Explore

1. `context({name: "renderPreview"})` — see callers and callees
2. `query({search_query: "util"})` — find related execution flows
3. Read key files listed above for implementation details
4. `explain({target: "<file or symbol>"})` — persisted taint findings (source→sink data flows), when indexed with `--pdg`

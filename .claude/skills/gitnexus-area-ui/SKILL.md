---
name: gitnexus-area-ui
description: "Skill for the Ui area of helpbutton.qs. 114 symbols across 21 files."
---

# Ui

114 symbols | 21 files | Cohesion: 74%

## When to Use

- Working with code in `src/`
- Understanding how detectLocale, getEffectiveLocale, getTranslation work
- Modifying ui-related functionality

## Key Files

| File | Symbols |
|------|---------|
| `src/ui/tooltip-injector.js` | applyPosition, enableDrag, mountTooltipIcon, onPointerMove, destroyTooltips (+12) |
| `src/ui/feedback-dialog.js` | buildAuthHeaders, highlightStars, makeReadonlyField, openFeedbackDialog, closeDialog (+7) |
| `src/ui/toolbar-injector.js` | injectHelpButton, waitAndInject, cleanup, tryInject, destroyHelpButton (+5) |
| `src/ui/bug-report-dialog.js` | buildAuthHeaders, makeReadonlyField, openBugReportDialog, closeDialog, updateSubmitState (+5) |
| `src/ui/markdown-editor-dialog.js` | openMarkdownEditorDialog, updateCounter, closeMarkdownEditorDialog, confirmDiscardChanges, cleanup (+4) |
| `src/ui/popup-menu.js` | togglePopup, destroy, createPopupMenu, closePopup, onClickOutside (+4) |
| `src/ui/payload-viewer.js` | buildHeaderDisplay, formatHeaderValue, isSensitiveHeader, showPayloadViewer, closeViewer (+2) |
| `src/i18n/index.js` | detectLocale, getEffectiveLocale, getTranslation, normalizeLocale, resolveText |
| `src/index.js` | openAboutModal, close, onKey, renderAnalysisPlaceholder, renderEditPlaceholder |
| `src/ui/tooltip-hover.js` | cancelHide, hideHover, positionPopup, scheduleHide, showHover |

## Entry Points

Start here when exploring this area:

- **`detectLocale`** (Function) — `src/i18n/index.js:74`
- **`getEffectiveLocale`** (Function) — `src/i18n/index.js:56`
- **`getTranslation`** (Function) — `src/i18n/index.js:127`
- **`resolveText`** (Function) — `src/i18n/index.js:152`
- **`openFeedbackDialog`** (Function) — `src/ui/feedback-dialog.js:97`

## Key Symbols

| Symbol | Type | File | Line |
|--------|------|------|------|
| `detectLocale` | Function | `src/i18n/index.js` | 74 |
| `getEffectiveLocale` | Function | `src/i18n/index.js` | 56 |
| `getTranslation` | Function | `src/i18n/index.js` | 127 |
| `resolveText` | Function | `src/i18n/index.js` | 152 |
| `openFeedbackDialog` | Function | `src/ui/feedback-dialog.js` | 97 |
| `closeDialog` | Function | `src/ui/feedback-dialog.js` | 516 |
| `updateSubmitState` | Function | `src/ui/feedback-dialog.js` | 440 |
| `resolveFieldToggle` | Function | `src/ui/feedback-dialog.js` | 127 |
| `makeSvg` | Function | `src/ui/icons.js` | 156 |
| `openMarkdownEditorDialog` | Function | `src/ui/markdown-editor-dialog.js` | 120 |
| `updateCounter` | Function | `src/ui/markdown-editor-dialog.js` | 184 |
| `createTabbedMarkdownEditor` | Function | `src/ui/markdown-toolbar.js` | 222 |
| `buildHeaderDisplay` | Function | `src/ui/payload-viewer.js` | 72 |
| `showPayloadViewer` | Function | `src/ui/payload-viewer.js` | 191 |
| `closeViewer` | Function | `src/ui/payload-viewer.js` | 218 |
| `handleEscapeKey` | Function | `src/ui/payload-viewer.js` | 211 |
| `syntaxHighlightJson` | Function | `src/ui/payload-viewer.js` | 136 |
| `togglePopup` | Function | `src/ui/popup-menu.js` | 241 |
| `injectHelpButton` | Function | `src/ui/toolbar-injector.js` | 164 |
| `normalizeAuthStrategy` | Function | `src/util/auth-strategy.js` | 16 |

## Execution Flows

| Flow | Type | Steps |
|------|------|-------|
| `RegisterHelpConfig → NormalizeLocale` | cross_community | 9 |
| `Action → EscapeHtml` | cross_community | 9 |
| `Action → EscapeHtml` | cross_community | 9 |
| `Action → VimeoId` | cross_community | 8 |
| `Action → YoutubeId` | cross_community | 8 |
| `Action → VimeoId` | cross_community | 8 |
| `Action → YoutubeId` | cross_community | 8 |
| `RegisterHelpConfig → Cleanup` | cross_community | 7 |
| `RegisterHelpConfig → Destroy` | cross_community | 6 |
| `UnregisterTooltips → SafeCssColor` | cross_community | 6 |

## How to Explore

1. `context({name: "detectLocale"})` — see callers and callees
2. `query({search_query: "ui"})` — find related execution flows
3. Read key files listed above for implementation details
4. `explain({target: "<file or symbol>"})` — persisted taint findings (source→sink data flows), when indexed with `--pdg`

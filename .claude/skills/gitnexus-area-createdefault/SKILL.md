---
name: gitnexus-area-createdefault
description: "Skill for the CreateDefault area of helpbutton.qs. 4 symbols across 1 files."
---

# CreateDefault

4 symbols | 1 files | Cohesion: 100%

## When to Use

- Working with code in `src/`
- Understanding how createDefaultBugReport, createDefaultFeedback, createDefaultFields work
- Modifying createdefault-related functionality

## Key Files

| File | Symbols |
|------|---------|
| `src/object-properties.js` | createDefaultBugReport, createDefaultFeedback, createDefaultFields, createDefaultPayloadKeyNames |

## Key Symbols

| Symbol | Type | File | Line |
|--------|------|------|------|
| `createDefaultBugReport` | Function | `src/object-properties.js` | 75 |
| `createDefaultFeedback` | Function | `src/object-properties.js` | 97 |
| `createDefaultFields` | Function | `src/object-properties.js` | 25 |
| `createDefaultPayloadKeyNames` | Function | `src/object-properties.js` | 50 |

## How to Explore

1. `context({name: "createDefaultBugReport"})` — see callers and callees
2. `query({search_query: "createdefault"})` — find related execution flows
3. Read key files listed above for implementation details
4. `explain({target: "<file or symbol>"})` — persisted taint findings (source→sink data flows), when indexed with `--pdg`

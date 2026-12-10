---
name: gitnexus-area-demo-server
description: "Skill for the Demo-server area of helpbutton.qs. 17 symbols across 1 files."
---

# Demo-server

17 symbols | 1 files | Cohesion: 87%

## When to Use

- Working with code in `shared/`
- Understanding how broadcastDashboardEvent, createDashboardSnapshot, registerDashboardClient work
- Modifying demo-server-related functionality

## Key Files

| File | Symbols |
|------|---------|
| `shared/demo-server/server.js` | broadcastDashboardEvent, createDashboardSnapshot, registerDashboardClient, renderBugList, renderDashboard (+12) |

## Key Symbols

| Symbol | Type | File | Line |
|--------|------|------|------|
| `broadcastDashboardEvent` | Function | `shared/demo-server/server.js` | 268 |
| `createDashboardSnapshot` | Function | `shared/demo-server/server.js` | 254 |
| `registerDashboardClient` | Function | `shared/demo-server/server.js` | 456 |
| `renderBugList` | Function | `shared/demo-server/server.js` | 242 |
| `renderDashboard` | Function | `shared/demo-server/server.js` | 399 |
| `renderDashboardScript` | Function | `shared/demo-server/server.js` | 279 |
| `renderFeedbackList` | Function | `shared/demo-server/server.js` | 248 |
| `renderNoData` | Function | `shared/demo-server/server.js` | 209 |
| `writeSseEvent` | Function | `shared/demo-server/server.js` | 263 |
| `escapeHtml` | Function | `shared/demo-server/server.js` | 163 |
| `formatContextFields` | Function | `shared/demo-server/server.js` | 139 |
| `formatContextLabel` | Function | `shared/demo-server/server.js` | 171 |
| `renderAuthHtml` | Function | `shared/demo-server/server.js` | 200 |
| `renderBugCard` | Function | `shared/demo-server/server.js` | 213 |
| `renderContextTable` | Function | `shared/demo-server/server.js` | 175 |
| `renderFeedbackCard` | Function | `shared/demo-server/server.js` | 229 |
| `renderStars` | Function | `shared/demo-server/server.js` | 188 |

## Execution Flows

| Flow | Type | Steps |
|------|------|-------|
| `RenderFeedbackCard → EscapeHtml` | intra_community | 3 |
| `RenderFeedbackCard → FormatContextLabel` | intra_community | 3 |

## How to Explore

1. `context({name: "broadcastDashboardEvent"})` — see callers and callees
2. `query({search_query: "demo-server"})` — find related execution flows
3. Read key files listed above for implementation details
4. `explain({target: "<file or symbol>"})` — persisted taint findings (source→sink data flows), when indexed with `--pdg`

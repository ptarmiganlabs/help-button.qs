# GitNexus — Code Intelligence

This section is written by hand. `.gitnexusrc` sets `indexOnly`, so `gitnexus analyze` writes the
index and nothing else: no generated block in this file or in `AGENTS.md`, and no skills in
`.claude/skills/`. The standard GitNexus skills come from `gitnexus setup` on the machine. The same
section is in `CLAUDE.md` and `AGENTS.md`; change both together. The house rules for GitNexus are in
`plabs-house-rules`, `rules/agents/gitnexus.md`.

## Which index is which

- **`helpbutton.qs`** is the main checkout's index, the shared one. It describes the main checkout,
  which is usually on `main`, and knows nothing a branch added or moved.
- **`helpbutton.qs--<worktree>`** is a linked worktree's own index (`.claude/worktrees/*`), named
  after git's name for the worktree, the last part of `git rev-parse --git-dir`. It exists only once
  it has been built in that worktree.

Pass the index name as `repo` on every MCP call, and as `-r <name>` on every CLI command: many
indexes are registered on this machine, and GitNexus does not guess. `--repo .` does not work.

## Building and refreshing an index

Re-index only through the npm scripts, which run `scripts/gitnexus.sh`: the global `gitnexus` (the
build the MCP server runs) or the pinned version, always with `--index-only --force`. `--force`
rebuilds the graph in full, because in GitNexus 1.6.12 incremental runs damage the database. A run
takes about 10–12.5 s here.

```bash
npm run gitnexus:index
```

In the main checkout that rebuilds the shared index. In a worktree it builds or updates the
worktree's own, under its own name; do that before `detect_changes`, or `impact` on code the branch
changed. `sh scripts/gitnexus.sh name` prints the name of this checkout's index.

The index is kept current for you. The husky hooks after a commit, merge, branch checkout and
rebase re-index any checkout that already has an index, and a Claude Code hook in `.claude/hooks/`
re-indexes a stale index when a session starts. Another checks the addressed index against the diff
before `detect_changes`, `impact` and `context`, and says so when it does not hold it.

When a worktree is removed, remove its index entry too, or a later worktree of the same name cannot
register:

```bash
gitnexus remove --force helpbutton.qs--<worktree>
```

The tests are in the graph: they sit next to the code as `*.test.js`, not in `__tests__`, so
`impact` lists the test files that call a symbol. Run the whole suite all the same.

`docs/gitnexus.md` explains the set-up file by file.

## Always Do

- **MUST run impact analysis before editing any symbol.** Before modifying a function, class, or
  method, run `impact({target: "symbolName", direction: "upstream", repo: "<name>"})` and report
  the blast radius (direct callers, affected processes, risk level) to the user.
- **MUST run `detect_changes()` before committing**, against the worktree's own index, to verify
  your changes only affect expected symbols and execution flows.
- **MUST warn the user** if impact analysis returns HIGH or CRITICAL risk before proceeding with
  edits.
- When exploring unfamiliar code, use `query({search_query: "concept"})` to find execution flows
  instead of grepping.
- When you need full context on a specific symbol — callers, callees, which execution flows it
  participates in — use `context({name: "symbolName"})`.

## Never Do

- NEVER edit a function, class, or method without first running `impact` on it.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis.
- NEVER rename symbols with find-and-replace — use `rename`, which understands the call graph.
- NEVER commit changes without running `detect_changes()` to check affected scope.
- NEVER re-index with a bare `gitnexus analyze` or `npx gitnexus`, which fetches whatever version
  the registry serves: use `npm run gitnexus:index`.
- NEVER set `GITNEXUS_EMBEDDING_URL` to another machine, run `gitnexus wiki` with a remote model,
  or use `gitnexus serve`'s chat or `gitnexus publish`: each sends code off this machine.

## Resources

| Resource                                       | Use for                                  |
| ---------------------------------------------- | ---------------------------------------- |
| `gitnexus://repo/helpbutton.qs/context`        | Codebase overview, check index freshness |
| `gitnexus://repo/helpbutton.qs/clusters`       | All functional areas                     |
| `gitnexus://repo/helpbutton.qs/processes`      | All execution flows                      |
| `gitnexus://repo/helpbutton.qs/process/{name}` | Step-by-step execution trace             |

## Pull requests and merging

Read the section of the same name in `AGENTS.md` before you merge a pull request. In short: pull
request titles are plain sentences, and Dependabot, Renovate and release-please pull requests are
merged with `gh pr merge <n> --merge --body ""`, so that release-please lists each change once.

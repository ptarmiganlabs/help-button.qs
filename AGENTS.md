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

Use the global `gitnexus` binary, the build the MCP server runs, and always `--index-only --force`.
`--force` rebuilds the graph in full: in GitNexus 1.6.12 incremental runs damage the database. It
keeps the embeddings an index already has and computes the new ones.

In the main checkout:

```bash
gitnexus analyze --index-only --force
```

In a worktree, before `detect_changes`, or `impact` on code the branch changed:

```bash
gitnexus analyze --index-only --force --name "helpbutton.qs--$(basename "$(git rev-parse --git-dir)")"
```

When a worktree is removed, remove its index entry too, or a later worktree of the same name cannot
register:

```bash
gitnexus remove --force helpbutton.qs--<worktree>
```

Nothing re-indexes automatically yet: there are no git hooks or Claude Code hooks for it here. Check
freshness with `gitnexus status -r <name>` and re-index when it is behind.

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
- NEVER run `gitnexus analyze` without `--index-only --force`, or `npx gitnexus`, which fetches
  whatever version the registry serves.

## Resources

| Resource                                       | Use for                                  |
| ---------------------------------------------- | ---------------------------------------- |
| `gitnexus://repo/helpbutton.qs/context`        | Codebase overview, check index freshness |
| `gitnexus://repo/helpbutton.qs/clusters`       | All functional areas                     |
| `gitnexus://repo/helpbutton.qs/processes`      | All execution flows                      |
| `gitnexus://repo/helpbutton.qs/process/{name}` | Step-by-step execution trace             |

## Pull requests and merging

The ruleset `protect_main` requires these checks on `main`, each pinned to GitHub Actions
(integration 15368):

- `Lint and unit tests` (`.github/workflows/test.yaml`): `npm run lint`, `npm run format:check`
  and `npm test`.
- `conventional-title` (`.github/workflows/pr-title.yaml`): fails a pull request whose title is a
  Conventional Commit.

Commit subjects are Conventional Commits. Pull request titles are plain sentences. GitHub copies
the title into the merge commit's body, and release-please reads that body as one more commit, so a
conventional title lists the change twice in the release notes.

Dependabot, Renovate and release-please write conventional titles that nobody can change. Merge
those pull requests with an empty body, then check that the body really is empty:

```bash
gh pr merge <n> --repo ptarmiganlabs/help-button.qs --merge --body ""
git fetch origin
git log -1 --format=%b "$(gh pr view <n> --repo ptarmiganlabs/help-button.qs --json mergeCommit --jq .mergeCommit.oid)"
```

If the bot's commit is older than the last release, rebase the pull request first
(`@dependabot rebase`), or the change is left out of the release notes. The rules and the reasons
are in `plabs-house-rules`: `rules/git/merging.md`, section "A merge commit carries no pull request
title", and `templates/pr-title/`.

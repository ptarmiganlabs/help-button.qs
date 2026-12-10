<!-- prettier-ignore-start -->
<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **helpbutton.qs** (3543 symbols, 8582 relationships, 308 execution flows).

> Index stale? Run `node .gitnexus/run.cjs analyze --index-only` from the project root — it auto-selects an available runner. No `.gitnexus/run.cjs` yet? Bootstrap with `npx`, `bunx`, or `pnpm dlx` — e.g. `bunx gitnexus@latest analyze` (npm 11 npx crash; #1939).

## Always Do

- **MUST run impact before editing.** Use `impact({target: "symbolName", direction: "upstream"})` or `node .gitnexus/run.cjs impact "symbolName" --direction upstream --repo .`; report callers, processes, and risk. Never substitute grep for graph analysis.
- **MUST analyze graph changes before committing.** Use `detect_changes({scope: "all"})` (MCP) or `node .gitnexus/run.cjs detect-changes --scope all --repo .` (CLI fallback). `partial: true` or `truncated: true` is not a clean check — a zero means unseen, not unaffected; re-run it. For regression review: `detect_changes({scope: "compare", base_ref: "main"})` or `node .gitnexus/run.cjs detect-changes --scope compare --base-ref "main" --repo .`.
- MUST warn on HIGH/CRITICAL `risk` pre-edit; never use `riskSharedAxes` to waive a HIGH/CRITICAL `risk` warning. Compare File/symbol: MCP File omits axes; Graph-RAG expands File.
- **MUST treat `risk: UNKNOWN` as unresolved, not as low.** An empty caller set is not evidence the symbol is unused — it can also mean the callers are not resolvable by the index (plain-object property access, dynamic dispatch, cross-language calls). `impact` pairs `UNKNOWN` with a `riskNote` saying so. Confirm with a text search before treating the symbol as safe to change or delete; do not proceed on the strength of a zero.
- **MUST use `query({search_query: "concept"})` for concepts/flows, `context({name: "symbolName"})` for a named symbol, or `impact` for blast radius, on read-only callers, dependencies, imports, or execution flow.** Graph first; text search only for empty/`UNKNOWN`/literals.
- For security review, `explain({target: "fileOrSymbol"})` lists taint findings (source→sink flows; needs `analyze --pdg`).

## Never Do

- NEVER edit a function, class, or method before MCP/CLI impact analysis.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis, and never read `UNKNOWN` as an all-clear — it means the walk could not answer, which is the one verdict that requires confirming by other means.
- NEVER rename symbols with find-and-replace — use `rename` which understands the call graph.
- NEVER commit before MCP/CLI graph change analysis.

## Resources

| Resource | Use for |
| --- | --- |
| `gitnexus://repo/helpbutton.qs/context` | Codebase overview, check index freshness |
| `gitnexus://repo/helpbutton.qs/clusters` | All functional areas |
| `gitnexus://repo/helpbutton.qs/processes` | All execution flows |
| `gitnexus://repo/helpbutton.qs/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
| --- | --- |
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus-cli/SKILL.md` |
| Work in the Ui area (114 symbols) | `.claude/skills/gitnexus-area-ui/SKILL.md` |
| Work in the Da area (47 symbols) | `.claude/skills/gitnexus-area-da/SKILL.md` |
| Work in the De area (47 symbols) | `.claude/skills/gitnexus-area-de/SKILL.md` |
| Work in the En area (47 symbols) | `.claude/skills/gitnexus-area-en/SKILL.md` |
| Work in the Es area (47 symbols) | `.claude/skills/gitnexus-area-es/SKILL.md` |
| Work in the Fi area (47 symbols) | `.claude/skills/gitnexus-area-fi/SKILL.md` |
| Work in the Fr area (47 symbols) | `.claude/skills/gitnexus-area-fr/SKILL.md` |
| Work in the No area (47 symbols) | `.claude/skills/gitnexus-area-no/SKILL.md` |
| Work in the Pl area (47 symbols) | `.claude/skills/gitnexus-area-pl/SKILL.md` |
| Work in the Sv area (47 symbols) | `.claude/skills/gitnexus-area-sv/SKILL.md` |
| Work in the Util area (36 symbols) | `.claude/skills/gitnexus-area-util/SKILL.md` |
| Work in the Platform area (19 symbols) | `.claude/skills/gitnexus-area-platform/SKILL.md` |
| Work in the Demo-server area (17 symbols) | `.claude/skills/gitnexus-area-demo-server/SKILL.md` |
| Work in the Property-panel area (16 symbols) | `.claude/skills/gitnexus-area-property-panel/SKILL.md` |
| Work in the Scripts area (13 symbols) | `.claude/skills/gitnexus-area-scripts/SKILL.md` |
| Work in the I18n area (5 symbols) | `.claude/skills/gitnexus-area-i18n/SKILL.md` |
| Work in the CreateDefault area (4 symbols) | `.claude/skills/gitnexus-area-createdefault/SKILL.md` |

<!-- gitnexus:end -->
<!-- prettier-ignore-end -->

## GitNexus in this repository

`gitnexus analyze` rewrites everything between the `gitnexus:start` and `gitnexus:end` markers
above, so this repository's own GitNexus rules live here, outside them.

- **Always pass `-r helpbutton.qs`** to GitNexus CLI commands, for example
  `npx gitnexus impact "symbolName" --direction upstream -r helpbutton.qs`, in place of the
  `--repo .` the block shows. This is a multi-repo workspace, and the worktrees under
  `.claude/worktrees/` are not registered with GitNexus, so `--repo .` finds no index there.
- **Rebuild the index with `npx gitnexus analyze --embeddings --skills` from the main checkout.**
  The repo name comes from `.gitnexusrc`. `--skills` regenerates the
  `.claude/skills/gitnexus-area-*` skills and their rows in the CLI table above; without it,
  analyze drops those rows. `--embeddings` keeps semantic search current. The block's
  `analyze --index-only` refreshes only the graph and leaves the committed files alone.
- **`node .gitnexus/run.cjs` exists only where an index was built.** Analyze writes it into the
  gitignored `.gitnexus/` folder of the main checkout. In a worktree or a fresh clone, use
  `npx gitnexus <command> -r helpbutton.qs` instead.
- **Don't edit the generated files by hand.** The block above and `.claude/skills/gitnexus-*/` are
  analyze's output, kept byte for byte: Prettier skips them (the `prettier-ignore` markers around
  the block, and `.prettierignore`), so a fresh analyze changes nothing but the symbol counts.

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

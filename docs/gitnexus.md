# GitNexus in HelpButton.qs

GitNexus builds a knowledge graph of this repository's code: every function, class and constant,
what calls what, and the execution flows through them. Its MCP server lets a coding agent ask the
graph instead of grepping: what calls `positionPopup`, what breaks if a property-panel definition
changes, which symbols a diff touches. Everything happens on this machine.

This file covers how the index is set up here, how it is kept current, and what GitNexus may and
may not do with the source. The rule it follows is plabs-house-rules
[`rules/agents/gitnexus.md`](https://github.com/ptarmiganlabs/plabs-house-rules/blob/main/rules/agents/gitnexus.md).
`CLAUDE.md` and `AGENTS.md` have the short version for agents.

## Contents

- [What is set up where](#what-is-set-up-where)
- [Setting up a machine and a clone](#setting-up-a-machine-and-a-clone)
- [Two kinds of index](#two-kinds-of-index)
- [How the index is kept current](#how-the-index-is-kept-current)
- [A full rebuild every time, and repairing a damaged index](#a-full-rebuild-every-time-and-repairing-a-damaged-index)
- [Commands](#commands)
- [What GitNexus may do with the source](#what-gitnexus-may-do-with-the-source)
- [What is indexed](#what-is-indexed)
- [The pinned version, and the one install script](#the-pinned-version-and-the-one-install-script)
- [Where this came from](#where-this-came-from)

## What is set up where

Some of GitNexus belongs to the machine and some to this repository.

| Per machine (`gitnexus setup`)                                                                    | In this repository                                                                                        |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| The global `gitnexus` binary, and the MCP server Claude Code starts from it                       | `.gitnexusrc`: the index's name, and `indexOnly`                                                          |
| GitNexus's standard skills in `~/.claude/skills/`                                                 | `scripts/gitnexus.sh`: the one place GitNexus is run from, and its pinned version                         |
| Claude Code hooks in `~/.claude/hooks/gitnexus/`: graph context on searches, a stale-index notice | `.husky/gitnexus-reindex.sh`, run by four husky hooks after git changes the working tree                  |
| The registry of indexes, `~/.gitnexus/registry.json`                                              | `.claude/hooks/`: a SessionStart refresh and a check before `detect_changes`, `impact` and `context`      |
|                                                                                                   | The index itself, `.gitnexus/`, in each checkout that has one; gitignored, never committed                |
|                                                                                                   | `scripts/gitnexus-pin.test.js` and `scripts/gitnexus-hooks.test.js`, which hold all of the above in place |

## Setting up a machine and a clone

**The machine.** Install GitNexus globally at the version `GITNEXUS_VERSION` in
`scripts/gitnexus.sh` names, then let it configure Claude Code:

```bash
npm install -g --allow-scripts=@ladybugdb/core gitnexus@<GITNEXUS_VERSION>
```

```bash
gitnexus setup
```

npm 12 needs `--allow-scripts` for the reason under
[the one install script](#the-pinned-version-and-the-one-install-script); npm 11 runs the script
regardless. `gitnexus setup` writes a stock stale-index hook that suggests a re-index without
`--force`; plabs-house-rules `templates/gitnexus-machine-hook/` replaces its advice with
`npm run gitnexus:index`.

On a machine without the global binary, `npm run gitnexus:install` puts the pinned version in npx's
cache instead, and everything here runs that copy. The MCP server, though, comes from
`gitnexus setup`.

**The clone.** `npm install` runs husky (the `prepare` script), which sets `core.hooksPath` to
`.husky/_`. That covers the `pre-commit` hook and the four re-index hooks.

**Worktrees run the main checkout's hooks.** A worktree the desktop app creates has its own
`core.hooksPath`, in `.git/worktrees/<worktree>/config.worktree`, set to the main checkout's
`.husky/_`. husky's wrappers there run the hook script beside them, so a commit in a worktree runs
the main checkout's `.husky/post-commit`, which hands over to the main checkout's
`gitnexus-reindex.sh`. That script re-indexes the checkout git runs it in, the worktree, under the
worktree's own name. The upshot: a change to a hook reaches the worktrees only once the main checkout
has it, after a pull.

Then build the shared index, once, in the main checkout:

```bash
npm run gitnexus:index
```

From then on the hooks keep it current.

## Two kinds of index

| Index            | Registered as                                                                     | Built from                                | Exists                                               |
| ---------------- | --------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------- |
| Shared           | `helpbutton.qs`                                                                   | The main checkout, `~/code/helpbutton.qs` | Once `npm run gitnexus:index` has run there          |
| A worktree's own | `helpbutton.qs--<worktree>`, for example `helpbutton.qs--gracious-feynman-91605f` | That worktree, under `.claude/worktrees/` | Only after `npm run gitnexus:index` in that worktree |

GitNexus refuses a second path under a name given with `--name`, and the plain name belongs to the
main checkout, so a worktree registers under a name of its own. (Without `--name`, two paths can
end up sharing a name, and then `repo` cannot tell them apart.) `scripts/gitnexus.sh` derives the
worktree's name from `.gitnexusrc` and git's name for the worktree, the last part of
`git rev-parse --git-dir`, and passes it every time. `npm run gitnexus:index` prints it, and so does
the SessionStart hook; `sh scripts/gitnexus.sh name` prints it without indexing.

**Removing a worktree leaves its entry behind.** Deleting the worktree deletes its `.gitnexus/`,
but not its line in `~/.gitnexus/registry.json`, so `gitnexus list` keeps showing the dead path.
Git reuses a removed worktree's name, and GitNexus will not register that name at a new path while
the old entry is there: a later worktree of the same name at another place then fails every
re-index, and the hook reports only `index refresh failed twice`. Remove the entry when you remove
the worktree, giving its name or its old path:

```bash
gitnexus remove --force helpbutton.qs--<worktree>
```

**Which to use.** The shared index describes the main checkout, which usually sits on `main`, often
some commits behind. It answers "what calls this" and "how does this work" well enough for most
reading. It cannot see what a branch added or moved, and `detect_changes` in a worktree goes wrong
against it: GitNexus takes each hunk's new line numbers from the worktree's diff and asks the index
which symbols span them. Against an index of other content, that names symbols nobody edited and
misses the ones that were.

So before `detect_changes`, or `impact` on code the branch changed, build the worktree's own index
(10–12.5 s here, measured on 2026-12-10) and pass its name as `repo`. The graph-check hook says so
whenever a call is about to read a diff against an index that does not hold it.

GitNexus tools take a `repo` argument. Pass it on every call: with more than one index registered,
GitNexus does not guess.

## How the index is kept current

### After git changes the working tree

`.husky/post-commit`, `post-merge`, `post-checkout` and `post-rewrite` each run
`.husky/gitnexus-reindex.sh`, which re-indexes the checkout it runs in, if that checkout has an
index. Each run rebuilds the graph in full
([why](#a-full-rebuild-every-time-and-repairing-a-damaged-index)), which takes 10–12.5 s here
whatever changed. It runs synchronously, because two writers at once would fight over the database,
so a commit, merge or checkout waits for it. It never fails one: every path exits 0. What it skips:

| Git operation                             | Hooks git runs                               | Re-indexes                                              |
| ----------------------------------------- | -------------------------------------------- | ------------------------------------------------------- |
| `git commit`                              | post-commit                                  | once                                                    |
| `git commit --amend`                      | post-commit, post-rewrite                    | twice: `--force` rebuilds even an index already at HEAD |
| `git switch`, `git checkout <branch>`     | post-checkout                                | once, unless HEAD stays where it was (`git switch -c`)  |
| `git checkout -- <file>`, `git stash pop` | post-checkout, file checkout                 | never                                                   |
| `git merge`, `git pull`                   | post-merge                                   | once                                                    |
| `git rebase` of n commits                 | post-checkout, n × post-commit, post-rewrite | once, at post-rewrite                                   |
| `git worktree add`                        | post-checkout, in the new worktree           | never: a new worktree has no index                      |
| `git reset --hard`, `git am`              | none that re-indexes                         | never: run `npm run gitnexus:index`                     |

The decisions about checkouts are made in `.husky/post-checkout`, from the arguments git passes it.
During a rebase, git runs post-checkout and post-commit while its state directory is still there,
and post-rewrite once at the end; `.husky/post-rewrite` hands its trigger on, and the re-index waits
for the rebase's closing post-rewrite rather than running for every replayed commit.

Its notices:

- `no index in this checkout` — the main checkout has none: run `npm run gitnexus:index`. A worktree
  without an index of its own says nothing; that is its normal state.
- `not installed` — no global `gitnexus`, and no pinned copy in npx's cache: install one as above.
- `index refresh failed twice` — run `npm run gitnexus:index` to see why. A second writer holding the
  database, such as a session's refresh, is the usual cause, and the hook already retries once. The
  MCP servers open the index read-only and do not block it.

CI runs no git hooks, so the re-index never runs there.

### When a session starts

Git does not run a hook for every way a checkout moves. The desktop app has fast-forwarded the main
checkout's `main` with git hooks switched off, and it pools worktrees and hands them to new sessions
on new branches. So `.claude/hooks/gitnexus-session-start.cjs` compares each index this session
could use (the shared one, and this worktree's own if it has one) with its checkout's HEAD, and
re-indexes any that are behind, through the same `.husky/gitnexus-reindex.sh`. It waits at most
30 s, and lets a longer refresh finish in the background. It tells the session which name its own
index has, and says so when an index could not be brought up to date.

### Before a graph call

`.claude/hooks/gitnexus-graph-check.cjs` runs before `detect_changes`, `impact` and `context`.
Before `detect_changes` it compares, file by file, what the diff ends in with what the addressed
index holds (GitNexus keeps each indexed file's SHA-256 in `meta.json`), and says so when they
differ. Before `impact` and `context` it notes, once per session, when the index is behind the
worktree. It advises and never refuses a call.

Both hooks are wired in `.claude/settings.json`, and share `.claude/hooks/gitnexus-lib.cjs`.

## A full rebuild every time, and repairing a damaged index

`scripts/gitnexus.sh` passes `--force` to every analyze. `--force` rebuilds the graph and its search
indexes from scratch, and still reuses the parser output of files that did not change.

**Why.** GitNexus 1.6.12's incremental analyze damages the database once a file changes in two
incremental runs in a row: node rows lose their text columns (`id` first, then `name` and
`filePath`), every later run writes the relationships again, pointing at the emptied nodes, and the
damage only grows. `context`, `impact` and `detect_changes` then miss most symbols, and their
answers still look right. The house rule has the measurements.

**Checking an index.** Read-only; on a healthy index both counts are 0:

```bash
gitnexus cypher -r <index name> "MATCH (n) RETURN count(n) AS nodes, sum(CASE WHEN n.id = '' OR n.id IS NULL THEN 1 ELSE 0 END) AS emptyIds, sum(CASE WHEN label(n) = 'Function' AND n.name = '' THEN 1 ELSE 0 END) AS namelessFunctions"
```

**Repairing one.** Run `npm run gitnexus:index` in the checkout the index belongs to. With `--force`
it rebuilds even an index that is up to date with HEAD, and brings a damaged index back to exactly
what a fresh build gives.

**Embeddings.** With `--force`, GitNexus 1.6.12 keeps the embeddings an index already has, and
computes them for new or changed nodes on every run, even without `--embeddings`. So after one
`npm run gitnexus:refresh`, every re-index, the git hook's after each commit included, runs the
local embedding model as well, and takes longer. `npm run gitnexus:index` does not take them out
again, and the runner never passes `--drop-embeddings`: dropping them is a decision, not something a
hook should do. To be rid of them, remove the index (`gitnexus remove --force <index name>`) and
build it again with `npm run gitnexus:index`.

**When it can go.** Once a GitNexus release fixes incremental analyze. Before dropping `--force`,
check it: build an index without the flag, commit two changes to the same file with an incremental
run after each, and run the check above. `scripts/gitnexus-pin.test.js` holds the flag in place
until then.

## Commands

| Command                    | Does                                                                                                                                                        |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run gitnexus:index`   | Rebuilds the index of this checkout in full; builds it the first time, and repairs a damaged one. In a worktree, builds or updates the worktree's own index |
| `npm run gitnexus:refresh` | The same, with embeddings for semantic search. Once an index has them, every re-index keeps them and computes new ones, and takes longer                    |
| `npm run gitnexus:status`  | Whether this checkout's index matches its HEAD                                                                                                              |
| `npm run gitnexus:install` | Puts the pinned version in npx's cache, for a machine without the global binary. The one command that fetches                                               |

Every one of them goes through `scripts/gitnexus.sh`, and so do the git hooks and the Claude Code
hooks, so the version, the flags and the index name are each written once. The runner takes one
mode and nothing more: `npm run gitnexus:index -- --anything` is refused, not passed on.

On Windows, npm runs scripts through `cmd.exe`, which has no `sh` unless Git for Windows put its Unix
tools on `PATH`. Run the npm scripts from Git Bash there.

## What GitNexus may do with the source

This repository is public, but a working tree holds more than what is pushed: unpushed branches,
local changes, files git ignores. GitNexus keeps everything on this machine, with exceptions that
are all settings or commands, so each is shut off here:

- **The index is the source.** `.gitnexus/` holds the full text of every indexed file. It is
  gitignored, by `.gitignore` and by the `*` file GitNexus writes into it, and the extension zip is
  built from `helpbutton-qs-ext/`, which never contains it.
- **No remote embeddings.** With `GITNEXUS_EMBEDDING_URL` set, GitNexus sends code to that endpoint
  to be embedded. `scripts/gitnexus.sh` refuses to index with it pointing anywhere but `localhost`,
  `127.0.0.1` or `::1`, and a test keeps an embeddings endpoint out of `.gitnexusrc`. The local
  model GitNexus uses by default downloads its weights once and sends nothing.
- **No `gitnexus wiki` with a model on another machine.** It writes documentation by sending the
  graph and code to the LLM `~/.gitnexus/config.json` names.
- **No `gitnexus serve` with the web UI's chat**, which sends what it reads to the chat's provider,
  and **no `gitnexus publish`**, which tells an outside registry about the index.
- **Nothing written into the checkout but the index.** `indexOnly` in `.gitnexusrc` stops every
  analyze, a bare one included, from writing a GitNexus block into `CLAUDE.md` or `AGENTS.md` or
  skill files under `.claude/skills/`. `scripts/gitnexus.sh` passes `--index-only` as well, because
  the SessionStart hook can index the main checkout while it is on a commit from before
  `.gitnexusrc` said so. Run analyze through the npm scripts all the same.

## What is indexed

161 files on 2026-12-10: the source under `src/` and `scripts/`, the configuration files, and the
Markdown under `docs/`. GitNexus leaves out build output and whatever `.gitignore` names, and every
dot-folder and dot-file, so `.github/`, `.husky/`, `.claude/` and `.gitnexusrc` are not in the
graph. The graph-check hook knows these rules, and does not count a changed file it leaves out as
missing from the index.

GitNexus also leaves out `__tests__` and `fixtures` directories, but this repository has neither:
its tests sit next to the code they test, as `*.test.js`, and are in the graph. So `impact` on a
symbol does list the test files that call it. Run the whole suite before a commit all the same
(`npm test`): a test that reaches a symbol through the DOM or a mocked module is not a call the graph
sees.

## The pinned version, and the one install script

`GITNEXUS_VERSION` in `scripts/gitnexus.sh` is the only place the version is written;
`scripts/gitnexus-pin.test.js` fails on a second copy. The global binary is used when there is one,
because it is the build the MCP server runs, so the index written and the graph read come from the
same version. Keep the two the same: upgrade the global binary when the pin moves.

Nothing runs `npx --yes`, which would fetch whatever the registry serves, except
`npm run gitnexus:install`, run by hand. Every other path runs `npx --no-install`, which uses a copy
already in the cache and never fetches one. A hook that installed a package after every commit
would turn routine git work into an unreviewed install.

**The install script.** npm 12 blocks dependency install scripts by default. One of GitNexus's
needs its script: `@ladybugdb/core`, the graph database, copies the native binary for this platform
into place. `npm run gitnexus:install` allows that script and no other (`ALLOW_SCRIPTS` in
`scripts/gitnexus.sh`), and the global install above does the same. Without it the install looks
healthy, and `--version` and `npm run gitnexus:status` succeed, but every analyze fails with
`LadybugDB native binary (lbugjs.node) is missing`. Installing again does not help, because npx
reuses its cache folder for a version it already holds. Find that folder, then either run the
skipped script or delete the folder and install again:

```bash
grep -H '"gitnexus@' "$(npm config get cache)"/_npx/*/package.json
```

```bash
node <folder>/node_modules/@ladybugdb/core/install.js
```

Confirm with `npm run gitnexus:index`, not `gitnexus:status`, which succeeds either way.

**Bumping the pin.** Change `GITNEXUS_VERSION`, upgrade the global binary to match, and run
`npm run gitnexus:index`. A new version can rebuild the index from scratch on its first run. Where
`~/.npmrc` sets `min-release-age`, as Göran's does, a release younger than that cannot be installed
with `npm run gitnexus:install` either.

## Where this came from

network.qs's set-up, which is husky's like this repository's, taken with four changes: this
repository's paths and timings, the guard tests in `scripts/` with vitest's `test` rather than in
`test/guards/` with `it`, the npm scripts calling the runner through `sh` (the house rule's form,
from Butler SOS Plus), and the remote-embeddings refusal worded for a public repository. The Claude
Code hooks are network.qs's, with the timings in their notices changed. Until it came in, this
repository had GitNexus's generated files committed and nothing that re-indexed; pull request #281
removed those files.

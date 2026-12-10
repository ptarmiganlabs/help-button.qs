#!/bin/sh
#
# Refresh the GitNexus knowledge-graph index after git changes the working tree.
#
# Why a hook rather than documentation: CLAUDE.md tells agents to re-index when
# the index goes stale, and instructions are a backstop. This is the mechanism.
# post-commit, post-merge, post-checkout and post-rewrite each exec this file.
#
# It runs SYNCHRONOUSLY, and that costs about 10-13 s: scripts/gitnexus.sh
# makes every analyze a full rebuild with --force (10-12.5 s here, GitNexus
# 1.6.12, measured 2026-12-10), because 1.6.12's incremental runs damage the
# index. Backgrounding it would let two writers meet in the same database. That fails cleanly rather than corrupting anything — the
# second writer cannot take the file lock and exits 1 — but a re-index would be
# lost without anyone seeing it.
#
# It NEVER blocks a git operation: every path below ends in exit 0. Note the
# absence of `set -e` — a failure to re-index must not fail the commit that
# triggered it.
#
# What to run lives in scripts/gitnexus.sh, so this file and
# `npm run gitnexus:index` cannot drift apart. The session-start hook in
# .claude/hooks runs this file too, for the re-indexing git never triggers: the
# desktop app moves the main checkout with hooks switched off.
set -u

# A rebase in progress. A rebase runs post-checkout once and post-commit for
# every commit it replays, then post-rewrite once at the end, all while its
# state directory is still there. Re-indexing once per replayed commit would make
# a ten-commit rebase much slower for nothing, so everything but the closing
# post-rewrite is skipped. .husky/post-rewrite hands its trigger on as
# post-rewrite-rebase or post-rewrite-amend; the other hooks pass nothing. An
# `--amend` outside a rebase still re-indexes, as there is no state directory
# then; one at an `edit` stop inside a rebase waits for the rebase's end.
if [ "${1:-}" != post-rewrite-rebase ]; then
    for state in rebase-merge rebase-apply; do
        if [ -d "$(git rev-parse --path-format=absolute --git-path "$state" 2>/dev/null)" ]; then
            exit 0
        fi
    done
fi

# Work in this repository often happens in linked worktrees under
# .claude/worktrees/, which are created per task and are not indexed until
# `npm run gitnexus:index` is run in one — an unindexed worktree is the intended
# state, not a mistake. Once it is, scripts/gitnexus.sh registers it under a name
# of its own. A worktree has its own git dir while sharing the common one, so the
# two paths differing identifies one.
COMMON_DIR="$(git rev-parse --git-common-dir 2>/dev/null)" || exit 0
GIT_DIR="$(git rev-parse --git-dir 2>/dev/null)" || exit 0

# A missing index means a FULL build, which is too slow to run inside a hook.
# Leave that to the developer, and mention it in the main checkout only.
if [ ! -d ".gitnexus" ]; then
    if [ "$COMMON_DIR" = "$GIT_DIR" ]; then
        echo "gitnexus: no index in this checkout — run 'npm run gitnexus:index' to build one." >&2
    fi
    exit 0
fi

# Resolved from this script's own location rather than the working directory,
# so the path holds wherever the hook is run from.
RUNNER="$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)/scripts/gitnexus.sh"

# Checked here rather than left to the runner: a missing GitNexus must not fail
# a git operation, and this file owns that guarantee. `check` fetches nothing:
# the runner never installs GitNexus on its own, so a machine without it gets
# one line saying how, not a download in the middle of a commit.
if ! sh "$RUNNER" check >/dev/null 2>&1; then
    echo "gitnexus: not installed — run 'npm run gitnexus:install' to keep the index current." >&2
    exit 0
fi

# Retried once. The case that remains is a second writer, such as another
# session's refresh, holding the file lock. It is not the MCP servers: they open
# the index read-only, and an analyze succeeds while one holds it. On GitNexus
# 1.6.9, pinned until 2026-09-27, the retry was also what kept the index
# current: every second incremental analyze in a row failed ("FTS index
# 'file_fts' is inconsistent", upstream #2589, fixed in 1.6.10), and the run
# after a failure rebuilt from scratch and succeeded. A silently stale index
# defeats the point of the hook, so give it a second try before giving up.
reindex() {
    sh "$RUNNER" index >/dev/null 2>&1
}

if ! reindex; then
    sleep 2
    if ! reindex; then
        echo "gitnexus: index refresh failed twice; run 'npm run gitnexus:index' manually." >&2
        exit 0
    fi
fi

exit 0

#!/bin/sh
#
# Invoke the GitNexus CLI. Everything that runs GitNexus automatically — the
# gitnexus:* npm scripts, and the re-index git hook that the session-start hook
# in .claude/hooks also runs — goes through this file. plabs-house-rules
# rules/agents/gitnexus.md is the standard it follows.
#
# It prefers the globally installed binary. That is the same build the GitNexus
# MCP server runs, so the index a hook writes and the graph an agent queries can
# never be produced by two different versions of the tool. The pin below is the
# fallback for a machine where GitNexus is not installed globally.
#
# NOTHING IS FETCHED except by hand. The fallback runs the pinned version from
# npx's cache with --no-install, never `npx --yes`: the re-index runs after every
# commit, and a fallback that fetched would turn routine git activity into an
# install from the registry that nobody reviewed, install scripts and all
# (SonarCloud shell:S6505). A missing copy says so and stops. `install`, run by
# hand as `npm run gitnexus:install`, is the one mode that fetches, and it lets
# exactly one dependency run its install script (ALLOW_SCRIPTS below). `check`
# answers, by its exit code alone and without fetching, whether a re-index
# could run; the re-index hook asks it first.
#
# Bumping GITNEXUS_VERSION to a release younger than seven days will be
# quarantined by min-release-age in ~/.npmrc, so `npm run gitnexus:install`
# refuses it until then.
#
# WHAT ANALYZE WRITES: the index, and nothing else. `indexOnly` in .gitnexusrc
# keeps every analyze — this file's, a bare `gitnexus analyze`, the MCP
# server's, the gitnexus-cli skill's — from writing into the checkout: no
# GitNexus block in CLAUDE.md or AGENTS.md, no copies of the standard skills, no
# per-area skills. index and refresh pass --index-only as well, on purpose a
# second time: the session-start hook re-indexes the main checkout with this
# worktree's copy of this file, and the main checkout can be on a commit from
# before .gitnexusrc said indexOnly, where an analyze without the flag would
# write all of that into it.
#
# scripts/gitnexus-pin.test.js fails if a second copy of the version appears
# in package.json, scripts/, .husky/ or .claude/hooks/, if anything but
# `install` runs `npx --yes`, or if an analyze leaves out --index-only or
# --force. docs/gitnexus.md explains the set-up as a whole.
#
# Taken from network.qs, with this repository's paths and timings, and the
# wording of the remote-embeddings refusal changed for a public repository.
#
# A linked worktree (.claude/worktrees/*) is indexed under a name of its own:
# .gitnexusrc's name followed by git's name for the worktree. The registry holds
# one path per name and the plain name belongs to the main checkout, so an index
# built in a worktree could not register under it, and the re-index hook would
# report a failure after every commit there. The name is derived from
# .gitnexusrc rather than written here, so it still has a single owner. `name`
# prints what this checkout registers as, so the hooks in .claude/hooks ask here
# instead of knowing the rule themselves.
#
# Usage: gitnexus.sh install|check|status|index|refresh|name
set -eu

GITNEXUS_VERSION=1.6.12

# The dependencies whose install scripts `install` lets run, and nothing else.
# npm 12 blocks dependency install scripts by default, and GitNexus's graph
# database needs its script: it copies the native binary for this platform into
# place. Without it the install looks fine, and `--version` and `status`
# succeed, but every analyze fails, including every re-index the git hook runs.
ALLOW_SCRIPTS=@ladybugdb/core

# WHERE THE CODE MAY GO: nowhere off this machine. This repository is public,
# but a working tree holds more than what is pushed: unpushed branches, local
# changes, files git ignores. GitNexus keeps all of it on the machine except in
# one configuration: embeddings computed by a remote endpoint, which receives
# the code to embed. index and refresh refuse to run with one set
# (plabs-house-rules rules/agents/gitnexus.md, "Source that must not leave the
# machine", which keeps the refusal in public repositories too: it costs nothing).

# The host of a URL, without scheme, user, port, path or IPv6 brackets. The
# port is taken off a name with one colon only, so an IPv6 address out of its
# brackets keeps its colons.
host_of() {
    printf '%s' "$1" | sed -E \
        -e 's#^[A-Za-z][A-Za-z0-9+.-]*://##' \
        -e 's#[/?\#].*$##' \
        -e 's#^.*@##' \
        -e 's#^\[([^]]*)\](:[0-9]*)?$#\1#' \
        -e 's#^([^:]*):[0-9]*$#\1#'
}

# Refuse an embeddings endpoint on another machine. GITNEXUS_EMBEDDING_URL is
# the one setting that sends code to one; the CLI flag for it cannot reach
# GitNexus through this file, and scripts/gitnexus-pin.test.js keeps the
# .gitnexusrc key for it out.
refuse_remote_embeddings() {
    url="${GITNEXUS_EMBEDDING_URL:-}"
    [ -n "$url" ] || return 0
    case "$(host_of "$url")" in
        localhost | 127.0.0.1 | ::1) return 0 ;;
    esac
    echo "gitnexus.sh: GITNEXUS_EMBEDDING_URL is set to $url, which would send this" >&2
    echo "working tree's source, unpushed work included, to another machine to be" >&2
    echo "embedded. Its source stays on this one: unset it for this command, or point" >&2
    echo "it at localhost." >&2
    return 1
}

MODE="${1:-}"

# One mode and nothing after it. The modes set GitNexus's arguments themselves, so anything more,
# such as `npm run gitnexus:index -- --force`, would be dropped without a word, and the run that
# follows would not be the one asked for. Refusing says so.
if [ "$#" -gt 1 ]; then
    shift
    echo "gitnexus.sh: takes a mode and nothing else; not passed on: $*" >&2
    echo "usage: gitnexus.sh install|check|status|index|refresh|name" >&2
    exit 2
fi

case "$MODE" in
    install)
        exec npx --yes --allow-scripts="$ALLOW_SCRIPTS" "gitnexus@${GITNEXUS_VERSION}" --version
        ;;
    check)
        # Whether a re-index could run, answered by the exit code alone.
        # Nothing is fetched.
        if command -v gitnexus >/dev/null 2>&1; then
            exit 0
        fi
        command -v npx >/dev/null 2>&1 || exit 1
        exec npx --no-install "gitnexus@${GITNEXUS_VERSION}" --version >/dev/null 2>&1
        ;;
    name)
        ;;
    status)
        set -- status
        ;;
    index)
        # --force: a full rebuild every time. It still reuses the parser
        # output of files that did not change. GitNexus 1.6.12's incremental
        # analyze damages the database once a file changes in two incremental
        # runs in a row: node ids, then names and file paths, go empty, and
        # every later run writes the edges again, so context, impact and
        # detect_changes miss most symbols. --force also rebuilds an index that
        # is up to date, so `npm run gitnexus:index` repairs a damaged one. It
        # keeps embeddings an index already has, and computes them for new or
        # changed nodes. Take it out once a GitNexus release fixes incremental
        # analyze: plabs-house-rules rules/agents/gitnexus.md, "Every analyze
        # rebuilds the graph in full", says how to check first.
        set -- analyze --index-only --force
        ;;
    refresh)
        # --embeddings is the slow part of an index, so `index` does not ask
        # for it. But with --force (see `index`), an index that has embeddings
        # keeps them and has them computed for new or changed nodes on every
        # re-index, the git hook's included. Per-area skills are not asked
        # for: index-only analyzes write none, and the graph answers the same
        # questions live, through `query` and the clusters resource.
        set -- analyze --index-only --force --embeddings
        ;;
    *)
        echo "usage: gitnexus.sh install|check|status|index|refresh|name" >&2
        exit 2
        ;;
esac

# Checked before anything runs: an analyze with a remote endpoint set would have
# sent the code by the time it failed.
case "$MODE" in
    index | refresh) refuse_remote_embeddings || exit 1 ;;
esac

# A worktree's git dir is .git/worktrees/<name> under the common one; in the
# main checkout the two are the same directory.
GIT_DIR="$(git rev-parse --path-format=absolute --git-dir 2>/dev/null || true)"
COMMON_DIR="$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null || true)"
LINKED=false
if [ -n "$GIT_DIR" ] && [ "$GIT_DIR" != "$COMMON_DIR" ]; then
    LINKED=true
fi

registry_name() {
    base="$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).name ?? ""' \
        "$(git rev-parse --show-toplevel)/.gitnexusrc")"
    if [ -z "$base" ]; then
        echo "gitnexus.sh: .gitnexusrc has no name to register this checkout under" >&2
        return 1
    fi
    if [ "$LINKED" = true ]; then
        echo "${base}--$(basename "$GIT_DIR")"
    else
        echo "$base"
    fi
}

if [ "$MODE" = name ]; then
    registry_name
    exit
fi

# In a worktree, register under the worktree's own name, so the worktree's
# index and the main checkout's never share a name in the registry.
if [ "$MODE" != status ] && [ "$LINKED" = true ]; then
    NAME="$(registry_name)"
    echo "gitnexus.sh: indexing this worktree as ${NAME}" >&2
    set -- "$@" --name "$NAME"
fi

if command -v gitnexus >/dev/null 2>&1; then
    exec gitnexus "$@"
fi

exec npx --no-install "gitnexus@${GITNEXUS_VERSION}" "$@"

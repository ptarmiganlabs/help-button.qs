import { describe, expect, test } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Guards what keeps the GitNexus graph honest when work happens in linked
 * worktrees.
 *
 * - The desktop app fast-forwards the main checkout's main with git hooks
 *   switched off, so .husky never sees main move. A SessionStart hook refreshes
 *   the index instead: through the same re-index script, detached, and within a
 *   wait shorter than its own timeout.
 * - detect_changes places a diff's new line numbers on the addressed index's
 *   symbol ranges, so from a worktree against the shared index it names symbols
 *   nobody edited. A PreToolUse hook says so before the call, and never refuses.
 * - A worktree's own index registers under a name of its own. That is
 *   exercised here against a throwaway repository, with a stand-in gitnexus
 *   that prints the arguments it was given.
 *
 * Taken from network.qs's test/guards/gitnexus-hooks.test.js; docs/gitnexus.md
 * explains the set-up.
 */

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOOKS = '.claude/hooks';
const SESSION_START = `${HOOKS}/gitnexus-session-start.cjs`;
const GRAPH_CHECK = `${HOOKS}/gitnexus-graph-check.cjs`;
const LIB = `${HOOKS}/gitnexus-lib.cjs`;

const read = (relative) => readFileSync(join(REPO_ROOT, relative), 'utf8');
const hookSettings = () => JSON.parse(read('.claude/settings.json')).hooks ?? {};
const lib = createRequire(import.meta.url)(join(REPO_ROOT, LIB));

const hasPosixShell =
    process.platform !== 'win32' && spawnSync('sh', ['-c', 'exit 0']).status === 0;

describe('the runner registers a linked worktree under a name of its own', () => {
    test.skipIf(!hasPosixShell)('names a worktree, and leaves the main checkout alone', () => {
        const dir = mkdtempSync(join(tmpdir(), 'gitnexus-runner-'));
        // Run from inside a git hook, GIT_DIR and friends would point every
        // command below at this repository instead of the throwaway one.
        const clean = Object.fromEntries(
            Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))
        );
        const run = (cmd, args, cwd, env = {}) =>
            execFileSync(cmd, args, {
                cwd,
                env: { ...clean, ...env },
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'pipe'],
            }).trim();
        try {
            const main = join(dir, 'main');
            const worktree = join(dir, 'wt-one');
            mkdirSync(main);
            writeFileSync(join(main, '.gitnexusrc'), JSON.stringify({ name: 'demo' }));
            run('git', ['init', '--quiet'], main);
            run('git', ['add', '.gitnexusrc'], main);
            const identity = ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid'];
            run('git', [...identity, 'commit', '--quiet', '-m', 'init'], main);
            run('git', ['worktree', 'add', '--quiet', '--detach', worktree], main);

            const bin = join(dir, 'bin');
            mkdirSync(bin);
            writeFileSync(join(bin, 'gitnexus'), '#!/bin/sh\necho "$@"\n', { mode: 0o755 });
            const env = { PATH: `${bin}${delimiter}${process.env.PATH}` };
            const runner = join(REPO_ROOT, 'scripts', 'gitnexus.sh');

            expect(run('sh', [runner, 'name'], main, env)).toBe('demo');
            expect(run('sh', [runner, 'name'], worktree, env)).toBe('demo--wt-one');
            expect(run('sh', [runner, 'index'], main, env)).toBe('analyze --index-only --force');
            expect(run('sh', [runner, 'index'], worktree, env)).toBe(
                'analyze --index-only --force --name demo--wt-one'
            );
            expect(run('sh', [runner, 'refresh'], worktree, env)).toBe(
                'analyze --index-only --force --embeddings --name demo--wt-one'
            );
            expect(run('sh', [runner, 'status'], worktree, env)).toBe('status');
            // check answers by its exit code alone, and says nothing.
            expect(run('sh', [runner, 'check'], worktree, env)).toBe('');
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});

describe('the runner keeps the source on this machine', () => {
    test.skipIf(!hasPosixShell)(
        'refuses a remote embeddings endpoint before gitnexus runs, and lets a local one through',
        () => {
            const dir = mkdtempSync(join(tmpdir(), 'gitnexus-embeddings-'));
            const clean = Object.fromEntries(
                Object.entries(process.env).filter(
                    ([key]) => !key.startsWith('GIT_') && key !== 'GITNEXUS_EMBEDDING_URL'
                )
            );
            try {
                const repo = join(dir, 'repo');
                mkdirSync(repo);
                writeFileSync(join(repo, '.gitnexusrc'), JSON.stringify({ name: 'demo' }));
                spawnSync('git', ['init', '--quiet'], { cwd: repo, env: clean });

                // The stand-in records that it ran, so a refusal can be told from a
                // gitnexus that failed after the code had already gone.
                const bin = join(dir, 'bin');
                const ran = join(dir, 'ran');
                mkdirSync(bin);
                writeFileSync(join(bin, 'gitnexus'), `#!/bin/sh\necho "$@" >> "${ran}"\n`, {
                    mode: 0o755,
                });
                const runner = join(REPO_ROOT, 'scripts', 'gitnexus.sh');
                const run = (mode, url) =>
                    spawnSync('sh', [runner, mode], {
                        cwd: repo,
                        encoding: 'utf8',
                        env: {
                            ...clean,
                            PATH: `${bin}${delimiter}${process.env.PATH}`,
                            GITNEXUS_EMBEDDING_URL: url,
                        },
                    });

                for (const mode of ['index', 'refresh']) {
                    for (const url of [
                        'https://embeddings.example.com/v1',
                        'http://localhost.example.com:8080/',
                        'http://[2001:db8::1]:8080/',
                    ]) {
                        const result = run(mode, url);
                        expect(result.status, `${mode} with ${url}`).not.toBe(0);
                        expect(result.stderr).toMatch(/GITNEXUS_EMBEDDING_URL/);
                        expect(existsSync(ran), `${mode} with ${url} ran gitnexus`).toBe(false);
                    }
                }

                for (const url of [
                    'http://localhost:8080/v1',
                    'http://127.0.0.1:11434',
                    'http://[::1]:8080/',
                ]) {
                    expect(run('index', url).status, url).toBe(0);
                }
                expect(readFileSync(ran, 'utf8').trim().split('\n')).toHaveLength(3);
            } finally {
                rmSync(dir, { recursive: true, force: true });
            }
        }
    );
});

describe('a rebase re-indexes once, at its closing post-rewrite', () => {
    const HUSKY = [
        'post-commit',
        'post-merge',
        'post-checkout',
        'post-rewrite',
        'gitnexus-reindex.sh',
    ];

    /**
     * Runs the real husky hooks in a throwaway repository that has an index, with a
     * stand-in scripts/gitnexus.sh that logs each mode it is asked for.
     *
     * @param {string|null} state - rebase-merge, rebase-apply, or null for no rebase.
     * @param {(hook: (name: string, ...args: string[]) => void) => void} body - Runs hooks.
     * @returns {number} How many times the runner was asked to re-index.
     */
    function indexRuns(state, body) {
        const dir = mkdtempSync(join(tmpdir(), 'gitnexus-rebase-'));
        const clean = Object.fromEntries(
            Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))
        );
        try {
            execFileSync('git', ['init', '--quiet'], { cwd: dir, env: clean });
            mkdirSync(join(dir, '.husky'));
            for (const name of HUSKY) {
                writeFileSync(join(dir, '.husky', name), read(`.husky/${name}`), { mode: 0o755 });
            }
            mkdirSync(join(dir, 'scripts'));
            const log = join(dir, 'runner.log');
            writeFileSync(
                join(dir, 'scripts', 'gitnexus.sh'),
                `#!/bin/sh\necho "$1" >> "${log}"\nexit 0\n`,
                { mode: 0o755 }
            );
            mkdirSync(join(dir, '.gitnexus'));
            if (state) mkdirSync(join(dir, '.git', state));

            body((name, ...args) => {
                const result = spawnSync('sh', [join(dir, '.husky', name), ...args], {
                    cwd: dir,
                    env: clean,
                    encoding: 'utf8',
                });
                expect(result.status, `${name} ${args.join(' ')}`).toBe(0);
            });

            return existsSync(log)
                ? readFileSync(log, 'utf8')
                      .split('\n')
                      .filter((line) => line === 'index').length
                : 0;
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    }

    const FROM = 'a'.repeat(40);
    const TO = 'b'.repeat(40);

    for (const state of ['rebase-merge', 'rebase-apply']) {
        test.skipIf(!hasPosixShell)(
            `during a rebase (${state}), the hooks for replayed commits and an amend re-index nothing`,
            () => {
                expect(indexRuns(state, (hook) => hook('post-commit'))).toBe(0);
                expect(indexRuns(state, (hook) => hook('post-checkout', FROM, TO, '1'))).toBe(0);
                expect(indexRuns(state, (hook) => hook('post-merge', '0'))).toBe(0);
                expect(indexRuns(state, (hook) => hook('post-rewrite', 'amend'))).toBe(0);
            }
        );

        test.skipIf(!hasPosixShell)(
            `a rebase (${state}) re-indexes once, at its closing post-rewrite`,
            () => {
                const runs = indexRuns(state, (hook) => {
                    hook('post-checkout', FROM, TO, '1');
                    for (let i = 0; i < 3; i += 1) hook('post-commit');
                    hook('post-rewrite', 'rebase');
                });
                expect(runs).toBe(1);
            }
        );
    }

    test.skipIf(!hasPosixShell)('outside a rebase, an amend and a commit each re-index', () => {
        expect(indexRuns(null, (hook) => hook('post-rewrite', 'amend'))).toBe(1);
        expect(indexRuns(null, (hook) => hook('post-commit'))).toBe(1);
    });

    test('post-rewrite hands its trigger on as post-rewrite-$1', () => {
        expect(read('.husky/post-rewrite')).toMatch(
            /exec "\$\(dirname "\$0"\)\/gitnexus-reindex\.sh" "post-rewrite-\$\{1:-\}"/
        );
    });
});

describe('the session-start hook refreshes the index, detached and within its time', () => {
    const source = read(SESSION_START);
    const entry = (hookSettings().SessionStart ?? []).find((e) => /startup/.test(e.matcher ?? ''));

    test('is wired for new and resumed sessions, through $CLAUDE_PROJECT_DIR', () => {
        expect(entry).toBeDefined();
        expect(entry.matcher).toMatch(/resume/);
        expect(entry.hooks[0].command).toMatch(
            /\$CLAUDE_PROJECT_DIR\/\.claude\/hooks\/gitnexus-session-start\.cjs/
        );
    });

    test('waits less than the timeout it is given', () => {
        // A session holds its first request until SessionStart hooks finish.
        // If the timeout fired first, the hook would be killed before saying
        // that an index could not be brought up to date.
        const wait = Number(/const WAIT_MS = (\d+);/.exec(source)?.[1]);
        expect(wait).toBeGreaterThan(0);
        expect((entry.hooks[0].timeout ?? 600) * 1000).toBeGreaterThanOrEqual(wait + 15000);
    });

    test('re-indexes through the husky re-index script, never with analyze of its own', () => {
        expect(source).toMatch(/'\.husky', 'gitnexus-reindex\.sh'/);
        expect(existsSync(join(REPO_ROOT, '.husky', 'gitnexus-reindex.sh'))).toBe(true);
        expect(source).not.toMatch(/['"`]analyze['"`]/);
    });

    test('detaches the re-index and never holds a session back', () => {
        expect(source).toMatch(/detached: true/);
        expect(source).not.toMatch(/permissionDecision|"decision"|continue: false/);
        expect(source).toMatch(/process\.exit\(0\)/);
    });
});

describe('the graph check advises before detect_changes, impact and context', () => {
    const entry = (hookSettings().PreToolUse ?? []).find((e) =>
        /mcp__gitnexus__detect_changes/.test(e.matcher ?? '')
    );

    test('is wired to the graph tools, through $CLAUDE_PROJECT_DIR', () => {
        expect(entry).toBeDefined();
        expect(entry.matcher).toMatch(/mcp__gitnexus__impact/);
        expect(entry.matcher).toMatch(/mcp__gitnexus__context/);
        expect(entry.hooks[0].command).toMatch(
            /\$CLAUDE_PROJECT_DIR\/\.claude\/hooks\/gitnexus-graph-check\.cjs/
        );
    });

    test('advises and never refuses', () => {
        const source = read(GRAPH_CHECK);
        expect(source).not.toMatch(/permissionDecision/);
        expect(source).toMatch(/process\.exit\(0\)/);
    });
});

describe('every GitNexus hook takes where the index is, and what it is called, from one place', () => {
    test.each([SESSION_START, GRAPH_CHECK])('%s requires the shared module', (file) => {
        expect(read(file)).toMatch(/require\('\.\/gitnexus-lib\.cjs'\)/);
    });

    test("finds the index through the common git dir, the alias in .gitnexusrc, and a worktree's name through the runner", () => {
        const source = read(LIB);
        expect(source).toMatch(/--git-common-dir/);
        expect(source).toMatch(/\.gitnexusrc/);
        expect(source).toMatch(/'scripts', 'gitnexus\.sh'/);
    });
});

describe('the shared module', () => {
    test('holds a diff only when the index holds every changed file as it is now', () => {
        const fileHashes = { 'src/a.js': 'hash-a', 'docs/b.md': 'hash-b' };
        expect(
            lib.unindexedChanges(fileHashes, [
                { path: 'src/a.js', hash: 'hash-a' },
                { path: 'docs/b.md', hash: 'edited' },
                { path: 'src/new.js', hash: 'hash-new' },
                // Nothing of this kind is indexed, so its absence says nothing.
                { path: 'assets/logo.png', hash: 'hash-png' },
                // Deleted: a deletion has no new line numbers to misplace.
                { path: 'src/gone.js', hash: null },
            ])
        ).toEqual({ differ: ['docs/b.md'], absent: ['src/new.js'] });
        expect(lib.unindexedChanges(fileHashes, [{ path: 'src/a.js', hash: 'hash-a' }])).toEqual({
            differ: [],
            absent: [],
        });
        expect(lib.unindexedChanges(undefined, [{ path: 'src/a.js', hash: 'hash-a' }])).toEqual({
            differ: [],
            absent: [],
        });
    });
    test('does not count a file GitNexus leaves out by its own rules as missing', () => {
        // Kinds the index holds, so only the rules below keep these out of `absent`.
        const fileHashes = { 'src/a.js': 'hash-a', 'docs/b.md': 'hash-b', 'conf/c.yaml': 'hash-c' };
        const changed = [
            '.github/workflows/ci.yaml',
            '.github/copilot-instructions.md',
            '.pre-commit-config.yaml',
            'src/.hidden/x.js',
            'src/__tests__/a.test.js',
            'test/fixtures/data.js',
            'src/new.js',
        ].map((path) => ({ path, hash: `hash-${path}` }));

        expect(lib.unindexedChanges(fileHashes, changed)).toEqual({
            differ: [],
            absent: ['src/new.js'],
        });
        // A file already in the tree at the indexed commit, yet not indexed, was left out on
        // purpose; one added since is what a re-index would pick up.
        const existed = (file) => file === 'src/new.js';
        expect(lib.unindexedChanges(fileHashes, changed, existed)).toEqual({
            differ: [],
            absent: [],
        });
    });

    test("matches a tool call's repo argument to the index it addresses, and only to ours", () => {
        const main = resolve('/repo');
        const worktree = resolve('/repo/.claude/worktrees/wt');
        const loc = { repoRoot: worktree, mainRoot: main, linked: true, alias: 'demo', own: false };
        const nameOf = (dir) => (dir === worktree ? 'demo--wt' : null);
        const at = (repo, where = loc) => lib.addressedIndex(repo, where, nameOf);

        expect(at('demo')).toEqual({ root: main, shared: true });
        expect(at(main)).toEqual({ root: main, shared: true });
        expect(at('demo--wt')).toEqual({ root: worktree, shared: false });
        expect(at(worktree)).toEqual({ root: worktree, shared: false });
        // Another worktree's index, another repository, or no repo at all (which
        // GitNexus rejects by itself) are not this check's to judge.
        expect(at('demo--other')).toBeNull();
        expect(at('butler')).toBeNull();
        expect(at(undefined)).toBeNull();
        // The main checkout has no worktree index to address.
        expect(at('demo--wt', { ...loc, repoRoot: main, linked: false })).toBeNull();
    });

    test("consults a worktree's own index when it has one", () => {
        const main = resolve('/repo');
        const worktree = resolve('/repo/.claude/worktrees/wt');
        const loc = { repoRoot: worktree, mainRoot: main, linked: true, alias: 'demo' };
        expect(lib.consulted({ ...loc, own: true })).toEqual({
            root: worktree,
            repo: worktree,
            own: true,
        });
        expect(lib.consulted({ ...loc, own: false })).toEqual({
            root: main,
            repo: 'demo',
            own: false,
        });
    });
});

describe('the runner takes a mode and nothing else', () => {
    test.skipIf(!hasPosixShell)('refuses arguments after the mode instead of dropping them', () => {
        // A PATH without any gitnexus or npx, so a refusal that broke could not run one.
        const result = spawnSync(
            'sh',
            [join(REPO_ROOT, 'scripts', 'gitnexus.sh'), 'index', '--force'],
            {
                cwd: tmpdir(),
                encoding: 'utf8',
                env: { PATH: '/usr/bin:/bin', HOME: tmpdir() },
            }
        );
        expect(result.status).toBe(2);
        expect(result.stderr).toMatch(/not passed on: --force/);
    });
});

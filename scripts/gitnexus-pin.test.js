import { describe, expect, test } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Guards the single owner of each GitNexus fact.
 *
 * - The CLI version is pinned in scripts/gitnexus.sh and nowhere else. In a
 *   sibling repository the pin once lived in four places, held together by a
 *   "keep this in sync" comment that did not survive a version bump.
 * - Nothing is fetched from the registry except by `npm run gitnexus:install`,
 *   run by hand. The re-index runs after every commit; a runner that fell back
 *   to `npx --yes` would turn routine git activity into an unreviewed package
 *   install.
 * - analyze writes the index and nothing else: no GitNexus block in an agent
 *   file, no skill files. `indexOnly` in .gitnexusrc says so for every caller,
 *   and the runner passes --index-only again for a checkout from before
 *   .gitnexusrc said so.
 * - The index name lives there too. A linked worktree registers under a name the
 *   runner derives from it, because the registry holds one path per name and the
 *   plain name belongs to the main checkout.
 *
 * Scope is what runs unattended: package.json, scripts/, .husky/, and the Claude
 * Code hooks in .claude/hooks/, which run before an agent's tool calls and when
 * a session starts. The tests in scripts/ are left out: they name the very
 * packages and flags they forbid.
 *
 * Taken from network.qs's test/guards/gitnexus-pin.test.js, with Butler SOS
 * Plus's check of the npm scripts (plabs-house-rules rules/agents/gitnexus.md,
 * "Guard tests"). docs/gitnexus.md explains the set-up.
 */

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUNNER = 'scripts/gitnexus.sh';
const HOOK = '.husky/gitnexus-reindex.sh';

/** Read a repository file as text. */
function read(relative) {
    return readFileSync(join(REPO_ROOT, relative), 'utf8');
}

/** Every file that runs automatically, listed from disk so new hooks are covered. */
function automatedFiles() {
    const files = ['package.json'];
    for (const dir of ['.husky', 'scripts', '.claude/hooks']) {
        for (const entry of readdirSync(join(REPO_ROOT, dir), { withFileTypes: true })) {
            if (entry.isFile() && !entry.name.endsWith('.test.js')) {
                files.push(`${dir}/${entry.name}`);
            }
        }
    }
    return files;
}

/**
 * A shell file without its comments, which explain the hazards guarded here by
 * naming the very commands this file forbids.
 */
function shellCode(relative) {
    return read(relative).replace(/^\s*#.*$/gm, '');
}

/** Files among the automated ones whose content matches a pattern. */
function filesMatching(pattern) {
    return automatedFiles().filter((file) => pattern.test(read(file)));
}

describe('the pinned GitNexus version has exactly one owner', () => {
    test(`only ${RUNNER} names a gitnexus package version`, () => {
        expect(filesMatching(/gitnexus@/)).toEqual([RUNNER]);
    });

    test('the runner interpolates the version rather than hardcoding it', () => {
        const runner = read(RUNNER);
        expect(runner).toMatch(/npx --no-install "gitnexus@\$\{GITNEXUS_VERSION\}"/);
        expect(runner).not.toMatch(/gitnexus@\d/);
    });

    test('GITNEXUS_VERSION is assigned exactly once, to an exact version', () => {
        expect(filesMatching(/^GITNEXUS_VERSION=/m)).toEqual([RUNNER]);
        const assignments = read(RUNNER).match(/^GITNEXUS_VERSION=.*$/gm) ?? [];
        expect(assignments).toHaveLength(1);
        expect(assignments[0]).toMatch(/^GITNEXUS_VERSION=\d+\.\d+\.\d+$/);
    });

    test('the runner and the hook are executable', () => {
        for (const file of [RUNNER, HOOK]) {
            expect(statSync(join(REPO_ROOT, file)).mode & 0o111, file).not.toBe(0);
        }
    });
});

describe('nothing fetches GitNexus except `npm run gitnexus:install`', () => {
    const runner = shellCode(RUNNER);

    test('the runner fetches in its install mode alone, with the one install script it needs', () => {
        const fetching = runner.split('\n').filter((line) => /npx\s+--yes/.test(line));

        expect(fetching).toHaveLength(1);
        expect(fetching[0]).toMatch(
            /exec npx --yes --allow-scripts="\$ALLOW_SCRIPTS" "gitnexus@\$\{GITNEXUS_VERSION\}" --version/
        );
        expect(runner).toMatch(/^ALLOW_SCRIPTS=@ladybugdb\/core$/m);
        // The install mode is the only branch that reaches it.
        expect(runner.slice(runner.indexOf('install)'), runner.indexOf('check)'))).toContain(
            fetching[0].trim()
        );
    });

    test('every other npx in the runner runs a copy already there', () => {
        const npx = runner
            .split('\n')
            .filter((line) => /\bnpx\b/.test(line) && !/--yes/.test(line));

        expect(npx.length).toBeGreaterThan(0);
        for (const line of npx) {
            if (/command -v npx/.test(line)) continue;
            expect(line).toMatch(/npx --no-install "gitnexus@\$\{GITNEXUS_VERSION\}"/);
        }
    });

    test('no other automated file runs npx on gitnexus', () => {
        const others = automatedFiles().filter((file) => file !== RUNNER);
        const code = (file) => (file.endsWith('.sh') ? shellCode(file) : read(file));

        expect(others.filter((file) => /npx[^\n]*gitnexus/i.test(code(file)))).toEqual([]);
    });
});

describe('analyze writes the index and nothing else', () => {
    const config = JSON.parse(read('.gitnexusrc'));

    test('.gitnexusrc names the repository and turns every file GitNexus would write off', () => {
        expect(config).toEqual({ name: 'helpbutton.qs', indexOnly: true });
    });

    test('.gitnexusrc sets no embeddings endpoint, which would send the source off this machine', () => {
        expect(JSON.stringify(config)).not.toMatch(/embedding/i);
    });

    test('the runner checks for a remote embeddings endpoint before it runs anything', () => {
        const runner = shellCode(RUNNER);
        const check = runner.indexOf('index | refresh) refuse_remote_embeddings || exit 1');

        expect(runner).toMatch(/GITNEXUS_EMBEDDING_URL/);
        expect(check).toBeGreaterThan(-1);
        expect(check).toBeLessThan(runner.indexOf('exec gitnexus "$@"'));
        expect(check).toBeLessThan(
            runner.indexOf('exec npx --no-install "gitnexus@${GITNEXUS_VERSION}" "$@"')
        );
    });

    test('every analyze the runner starts passes --index-only as well', () => {
        const analyze = shellCode(RUNNER)
            .split('\n')
            .filter((line) => /\banalyze\b/.test(line));

        expect(analyze.length).toBeGreaterThan(0);
        for (const line of analyze) {
            expect(line).toMatch(/set -- analyze --index-only\b/);
        }
    });

    // GitNexus 1.6.12's incremental analyze damages the database (the runner's
    // comment on `index`). Drop this test with --force, once a release fixes it.
    test('every analyze the runner starts rebuilds the graph in full, with --force', () => {
        const analyze = shellCode(RUNNER)
            .split('\n')
            .filter((line) => /\banalyze\b/.test(line));

        expect(analyze.length).toBeGreaterThan(0);
        for (const line of analyze) {
            expect(line).toMatch(/set -- analyze --index-only --force\b/);
        }
    });

    test('no automated file uses the skip flags that indexOnly replaces, or --skills', () => {
        expect(filesMatching(/--(skip-agents-md|no-stats|skip-skills|skills)\b/)).toEqual([]);
    });
});

describe('a linked worktree is indexed under a name of its own', () => {
    const runner = read(RUNNER);

    test('no script or hook writes the index name, which .gitnexusrc owns', () => {
        // package.json is left out: its repository URLs contain the name.
        const notOurs = ['package.json'];
        const scriptsAndHooks = automatedFiles().filter((file) => !notOurs.includes(file));
        expect(scriptsAndHooks.filter((file) => /helpbutton\.qs/.test(read(file)))).toEqual([]);
    });

    test("the runner derives it from .gitnexusrc and git's name for the worktree", () => {
        expect(runner).toMatch(/\.gitnexusrc/);
        expect(runner).toMatch(/--git-common-dir/);
        expect(runner).toMatch(/--name "\$NAME"/);
    });

    test('the hook leaves the naming to the runner', () => {
        expect(read(HOOK)).not.toMatch(/--name/);
    });
});

describe('the gitnexus npm scripts delegate rather than duplicate', () => {
    const scripts = JSON.parse(read('package.json')).scripts;
    const names = Object.keys(scripts).filter((name) => name.startsWith('gitnexus:'));

    test('all four modes are wired up', () => {
        expect(names.sort()).toEqual([
            'gitnexus:index',
            'gitnexus:install',
            'gitnexus:refresh',
            'gitnexus:status',
        ]);
    });

    // `sh` by name: npm starts scripts through cmd.exe on Windows, which cannot run a .sh file.
    test.each(names)('%s hands its mode to the runner, and nothing more', (name) => {
        expect(scripts[name]).toBe(`sh ${RUNNER} ${name.slice('gitnexus:'.length)}`);
    });
});

describe('the re-index hook delegates and never blocks git', () => {
    const hook = read(HOOK);

    test('re-indexes through the runner, resolved from its own location', () => {
        expect(hook).toMatch(/"\$RUNNER" index/);
        expect(hook).toMatch(/dirname -- "\$0"/);
    });

    test('asks the runner whether GitNexus is there before it re-indexes', () => {
        const guard = hook.indexOf('"$RUNNER" check');
        const delegation = hook.indexOf('"$RUNNER" index');
        expect(guard).toBeGreaterThan(-1);
        expect(guard).toBeLessThan(delegation);
    });

    test('does not use set -e, so a failed re-index cannot fail the git operation', () => {
        expect(hook).not.toMatch(/^\s*set\s+-[a-z]*e/m);
    });

    test.each(['post-commit', 'post-merge', 'post-checkout', 'post-rewrite'])(
        '%s hands off to the re-index hook',
        (name) => {
            expect(read(`.husky/${name}`)).toMatch(
                /exec "\$\(dirname "\$0"\)\/gitnexus-reindex\.sh"/
            );
        }
    );
});

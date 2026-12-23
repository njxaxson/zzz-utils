/**
 * lib/test-harness.js
 *
 * Shared by test-mechanics.mjs and test-rankings.mjs: flag parsing, run(), the ID guard and the
 * KNOWN_RED exit rules. Each runner keeps its own KNOWN_RED map and suite list.
 *
 * Flags: `-RP03` runs one test (repeatable); `--suite partners` runs one file (repeatable).
 *
 * Exit code: 0 if the failing set is exactly KNOWN_RED, 1 otherwise or if nothing ran.
 */

function parseArgs(argv, suiteNames) {
    const onlyTests = new Set();
    const onlySuites = new Set();
    for (let i = 0; i < argv.length; i++) {
        const id = /^-([A-Za-z]{2}\d{2,})$/.exec(argv[i]);
        if (id) {
            onlyTests.add(id[1].toUpperCase());
        } else if (argv[i] === '--suite' && suiteNames.includes(argv[i + 1])) {
            onlySuites.add(argv[++i]);
        } else {
            console.error(`Unknown argument "${argv[i]}". Use -<ID> (e.g. -RP03) or --suite <${suiteNames.join('|')}>.`);
            process.exit(1);
        }
    }
    return { onlyTests, onlySuites };
}

const testId = name => /^([A-Z]{2}\d{2,})\b/.exec(name)?.[1] ?? null;

/**
 * @param {object} opts
 * @param {{ name: string, prefix: string, register: Function }[]} opts.suites
 * @param {Map<string, string>} opts.knownRed - test ID to reason
 * @param {object} opts.context - passed to every suite, alongside its run()
 */
export function runSuites({ suites, knownRed, context, argv = process.argv.slice(2) }) {
    const { onlyTests, onlySuites } = parseArgs(argv, suites.map(s => s.name));
    const seen = new Set();
    const failures = [];
    let ran = 0;

    const runnerFor = prefix => (name, fn) => {
        const id = testId(name);
        if (!id || !id.startsWith(prefix)) throw new Error(`Test "${name}" needs an ID starting with ${prefix}`);
        if (seen.has(id)) throw new Error(`Duplicate test ID ${id}`);
        seen.add(id);
        if (onlyTests.size > 0 && !onlyTests.has(id)) return;
        ran++;
        try {
            fn();
            console.log(`PASS: ${name}`);
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            console.log(`FAIL: ${name}`);
            console.log(`      ${msg}`);
            failures.push({ name, msg });
        }
    };

    for (const { name, prefix, register } of suites) {
        if (onlySuites.size > 0 && !onlySuites.has(name)) continue;
        register({ ...context, run: runnerFor(prefix) });
    }

    console.log('');
    if (ran === 0) {
        console.log('No test matched.');
        process.exit(1);
    }

    const failedIds = new Set(failures.map(f => testId(f.name)));
    // Under a filter only some tests ran, so a KNOWN_RED entry that did not run is not stale.
    const filtering = onlyTests.size > 0 || onlySuites.size > 0;
    const expectedRed = [...knownRed.keys()].filter(id => !filtering || seen.has(id) && (onlyTests.size === 0 || onlyTests.has(id)));
    const unexpectedFails = failures.filter(f => !knownRed.has(testId(f.name)));
    const staleEntries = expectedRed.filter(id => !failedIds.has(id));

    if (failures.length === 0 && staleEntries.length === 0) {
        console.log('All tests passed.');
        process.exit(0);
    }

    console.log(`${failures.length} test(s) failed.`);

    const red = failures.filter(f => knownRed.has(testId(f.name)));
    if (red.length > 0) {
        console.log(`\n${red.length} of those are KNOWN_RED (expected):`);
        for (const f of red) console.log(`  - ${testId(f.name)}: ${knownRed.get(testId(f.name))}`);
    }
    if (staleEntries.length > 0) {
        console.log(`\nSTALE KNOWN_RED: test(s) ${staleEntries.join(', ')} are listed as expected-red but did not fail.`);
        console.log('Remove the entry so the list keeps meaning something.');
    }
    if (unexpectedFails.length > 0) {
        console.log(`\n${unexpectedFails.length} UNEXPECTED failure(s):`);
        for (const f of unexpectedFails) console.log(`  - ${f.name}`);
    }
    if (unexpectedFails.length === 0 && staleEntries.length === 0) {
        console.log('\nNo unexpected failures. Exiting 0.');
        process.exit(0);
    }
    process.exit(1);
}

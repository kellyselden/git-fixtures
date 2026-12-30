// Fixture bin for the processBin tests.
// Stands in for the kind of git CLI that consumers run against a fixture repo:
// it makes a commit, which processExit then verifies.
import { execa } from 'execa';

let message = process.argv[2];

await execa('git', ['add', '-A']);
await execa('git', ['commit', '--allow-empty', '-m', message]);

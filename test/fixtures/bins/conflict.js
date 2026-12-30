// Fixture bin for the processBin stdin tests.
// Stands in for a mergetool session: it reports a conflict, then waits for the
// editor commands git-fixtures writes to stdin before finishing.
import os from 'node:os';
import fs from 'fs-extra';
import { execa } from 'execa';

let message = process.argv[2];

process.stdout.write(`Normal merge conflict${os.EOL}`);

let commands = '';

await new Promise((resolve) => {
  // bound the wait so a missed handshake fails the test instead of hanging it
  let timer = setTimeout(resolve, 5e3);

  process.stdin.setEncoding('utf8');

  process.stdin.on('data', (chunk) => {
    commands += chunk;

    if (commands.includes(':wqa')) {
      clearTimeout(timer);
      resolve();
    }
  });
});

// git-fixtures never ends our stdin, so release the handle or we outlive the test
process.stdin.pause();
process.stdin.unref();

// record what we were driven with, so the test can assert on the handshake
await fs.writeFile('stdin-commands.txt', commands);

await execa('git', ['add', '-A']);
await execa('git', ['commit', '--allow-empty', '-m', message]);

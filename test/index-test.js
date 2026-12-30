import { describe, beforeEach } from './helpers/mocha.js';
import { expect } from './helpers/chai.js';
import {
  gitInit,
  cloneRemote,
  postCommit,
  processBin,
} from '../src/index.js';
import { createTmpDir } from '../src/tmp.js';
import { toLines } from './helpers/to-lines.js';
import { execa } from 'execa';
import os from 'node:os';
import path from 'node:path';
import fs from 'fs-extra';

describe(function() {
  describe(gitInit, function() {
    it('works with cwd', async function() {
      let cwd = await createTmpDir();

      await gitInit({
        cwd,
      });

      let { stdout } = await execa('git', ['status'], { cwd });

      expect(stdout).to.include('nothing to commit');
    });

    it('works without cwd', async function() {
      let cwd = await gitInit();

      let { stdout } = await execa('git', ['status'], { cwd });

      expect(stdout).to.include('nothing to commit');

      expect(cwd).to.startWith(os.tmpdir());
    });
  });

  describe(cloneRemote, function() {
    beforeEach(async function() {
      this.localPath = await gitInit();
    });

    it('works with remotePath', async function() {
      let remotePath = await createTmpDir();

      await cloneRemote({
        localPath: this.localPath,
        remotePath,
      });

      let localCommit = (await execa('git', ['rev-list', '-n', '1', 'HEAD'], { cwd: this.localPath })).stdout;
      let remoteCommit = (await execa('git', ['rev-list', '-n', '1', 'HEAD'], { cwd: remotePath })).stdout;

      expect(remoteCommit).to.equal(localCommit);
    });

    it('works without remotePath', async function() {
      let remotePath = await cloneRemote({
        localPath: this.localPath,
      });

      let localCommit = (await execa('git', ['rev-list', '-n', '1', 'HEAD'], { cwd: this.localPath })).stdout;
      let remoteCommit = (await execa('git', ['rev-list', '-n', '1', 'HEAD'], { cwd: remotePath })).stdout;

      expect(remoteCommit).to.equal(localCommit);

      expect(remotePath).to.startWith(os.tmpdir());
    });
  });

  describe(processBin, function() {
    beforeEach(async function() {
      this.cwd = await gitInit();

      // processExit verifies the working branch is `foo` with `master` behind it
      await postCommit({
        cwd: this.cwd,
      });

      this.binsDir = path.join(process.cwd(), 'test/fixtures/bins');
    });

    it('resolves after the bin exits', async function() {
      let commitMessage = 'a commit from the bin';

      let { promise } = processBin({
        bin: 'node',
        args: [
          path.join(this.binsDir, 'commit.js'),
          commitMessage,
        ],
        cwd: this.cwd,
        commitMessage,
        expect,
      });

      let obj = await promise;

      // processExit always routes through the accumulated stderr,
      // so a clean run resolves with an empty string
      expect(obj.stderr).to.equal('');

      // the bin's commit landed on the working branch
      let { stdout } = await execa('git', ['log', '-1', '--format=%s'], { cwd: this.cwd });
      expect(stdout.trim()).to.equal(commitMessage);

      // and the repo is clean afterwards
      expect(obj.status).to.equal('');
    });

    it('drives stdin when the bin reports a merge conflict', async function() {
      let commitMessage = 'a commit from the conflict bin';

      let { promise } = processBin({
        bin: 'node',
        args: [
          path.join(this.binsDir, 'conflict.js'),
          commitMessage,
        ],
        cwd: this.cwd,
        commitMessage,
        expect,
      });

      let obj = await promise;

      expect(obj.stderr).to.equal('');

      // the vim commands processIo writes for a normal conflict reached the bin
      let commands = await fs.readFile(path.join(this.cwd, 'stdin-commands.txt'), 'utf8');
      expect(toLines(commands)).to.deep.equal([':%diffg 3', ':wqa']);
    });
  });
});

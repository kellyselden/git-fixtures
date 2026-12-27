import { promisify } from 'node:util';
import tmp from 'tmp';

const createTmpDir = promisify(tmp.dir);

export {
  createTmpDir,
};

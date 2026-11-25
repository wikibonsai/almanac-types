import assert from 'node:assert/strict';

import { resolve } from '../../../src/lib/ontology/resolve';
import type { DocOptsIndex } from '../../../src/lib/types';

interface PathCase {
  uri: string;
  wsDir: string;
  expected: string;
}

describe('resolve by path', () => {

  const typeOpts: DocOptsIndex = {
    scifi: { path: '/books/scifi/' },
    book:  { path: '/books/' },
    bare:  { path: 'bare/' },
  };

  const testPath = (cse: PathCase) => (): void => {
    assert.strictEqual(resolve(typeOpts, 'dune', cse.uri, cse.wsDir), cse.expected);
  };

  it('a workspace root with a trailing slash', testPath({
    uri: '/vault/books/dune.md',
    wsDir: '/vault/',
    expected: 'book',
  }));

  it('a path with no leading slash', testPath({
    uri: '/vault/bare/dune.md',
    wsDir: '/vault',
    expected: 'bare',
  }));

  it('the deeper path wins when it is declared first', testPath({
    uri: '/vault/books/scifi/dune.md',
    wsDir: '/vault',
    expected: 'scifi',
  }));

  it('a uri outside the workspace root', testPath({
    uri: '/other/books/dune.md',
    wsDir: '/vault',
    expected: 'doc',
  }));

});

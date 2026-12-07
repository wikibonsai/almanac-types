import assert from 'node:assert/strict';

import { resolve } from '../../../src/lib/ontology/resolve';
import type { DocOptsIndex } from '../../../src/lib/types';

interface PathCase {
  uri: string;
  wsDir: string;
  expected: string;
}

interface PrecedenceCase {
  typeOpts: DocOptsIndex;
  filename: string;
  uri?: string;
  wsDir?: string;
  attrs?: Record<string, string>;
  expected: string;
}

describe('resolve by path', () => {

  const typeOpts: DocOptsIndex = {
    scifi: { path: '/books/scifi/' },
    book:  { path: '/books/' },
    bare:  { path: 'bare/' },
  };

  const testPath = (cse: PathCase) => (): void => {
    assert.strictEqual(resolve(typeOpts, 'dune', { uri: cse.uri, wsDir: cse.wsDir }), cse.expected);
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

describe('resolve: precedence across doctypes', () => {

  const testPrecedence = (cse: PrecedenceCase) => (): void => {
    const type: string = resolve(cse.typeOpts, cse.filename, {
      uri: cse.uri,
      wsDir: cse.wsDir,
      attrs: cse.attrs,
    });
    assert.strictEqual(type, cse.expected);
  };

  it('a prefix match beats an attr match on a doctype listed before it', testPrecedence({
    typeOpts: { tagged: { attr: 'type' }, entry: { prefix: 'e.' } },
    filename: 'e.my-entry',
    attrs: { type: 'tagged' },
    expected: 'entry',
  }));

  it('a prefix match beats a path match on a doctype listed before it', testPrecedence({
    typeOpts: { note: { path: '/notes' }, entry: { prefix: 'e.' } },
    filename: 'e.my-entry',
    uri: '/ws/notes/e.my-entry',
    wsDir: '/ws',
    expected: 'entry',
  }));

  it('an attr match beats a path match on a doctype listed before it', testPrecedence({
    typeOpts: { note: { path: '/notes' }, tagged: { attr: 'type' } },
    filename: 'my-note',
    uri: '/ws/notes/my-note',
    wsDir: '/ws',
    attrs: { type: 'tagged' },
    expected: 'tagged',
  }));

});

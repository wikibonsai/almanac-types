import assert from 'node:assert/strict';

import { dumpAttrs } from '../../../src/index';
import type { AttrValue, DumpAttrsOpts } from '../../../src/index';


interface DumpCase {
  attrs: Record<string, AttrValue>;
  opts?: DumpAttrsOpts;
  expected: string;
}

// the attr block alone: what scaffold puts above the body, and what a writer puts
// above a new doc's body
describe('dumpAttrs', () => {

  const testDump = (cse: DumpCase) => (): void => {
    assert.strictEqual(dumpAttrs(cse.attrs, cse.opts), cse.expected);
  };

  it('caml (default); one simple line per attr, a blank value a bare `: key ::`', testDump({
    attrs: { title: 'foo', tldr: '' },
    expected: ': title :: foo\n'
            + ': tldr ::',
  }));

  it('caml (default); a list joins with commas', testDump({
    attrs: { tags: ['x', 'y'] },
    expected: ': tags :: x, y',
  }));

  it('camlFormat; serializes via caml.dump (pretty aligns keys, lines trimmed)', testDump({
    attrs: { title: 'foo', tldr: '' },
    opts: { camlFormat: { format: 'pretty', prefix: true } },
    expected: ': title :: foo\n'
            + ': tldr  ::',
  }));

  it('camlFormat; a list serializes as a caml list', testDump({
    attrs: { tags: ['x', 'y'] },
    opts: { camlFormat: { format: 'pretty', prefix: true } },
    expected: ': tags ::\n'
            + '          - x\n'
            + '          - y',
  }));

  it('camlFormat; an empty list ends its line, the next attr on its own', testDump({
    attrs: { tags: [], title: 'x' },
    opts: { camlFormat: { format: 'pretty', prefix: true } },
    expected: ': tags  ::\n'
            + ': title :: x',
  }));

  it('yaml; a `---` frontmatter block, a blank value a bare `key:`', testDump({
    attrs: { title: 'Foo', tldr: '' },
    opts: { engine: 'yaml' },
    expected: '---\n'
            + 'title: Foo\n'
            + 'tldr:\n'
            + '---',
  }));

  it('yaml; a list is a block sequence, ambiguous items quoted', testDump({
    attrs: { tags: ['x', 'a: b'] },
    opts: { engine: 'yaml' },
    expected: '---\n'
            + 'tags:\n'
            + '  - x\n'
            + '  - "a: b"\n'
            + '---',
  }));

  it('yaml; camlFormat is ignored', testDump({
    attrs: { title: 'Foo' },
    opts: { engine: 'yaml', camlFormat: { format: 'pretty', prefix: true } },
    expected: '---\n'
            + 'title: Foo\n'
            + '---',
  }));

  it('no attrs; caml → the empty string', testDump({
    attrs: {},
    expected: '',
  }));

  it('no attrs; yaml → the empty string (no empty frontmatter)', testDump({
    attrs: {},
    opts: { engine: 'yaml' },
    expected: '',
  }));

});

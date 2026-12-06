import assert from 'node:assert/strict';

import {
  getVal,
  setVal,
  updateVal,
  renameKey,
  initAttrs,
  setAttrs,
} from '../../../src/index';
import type { MutateOpts } from '../../../src/index';
import { hasYamlFrontmatter } from '../../../src/lib/attr/yaml';


// fixtures

const CAML_DOC: string =
    ': type :: entry\n'
  + ': ctime ::\n'
  + '\n'
  + 'body text';
const YAML_DOC: string =
    '---\n'
  + 'type: entry\n'
  + 'ctime:\n'
  + '---\n'
  + 'body text';
// a doc that declares `type` in BOTH engines, with distinct values
const BOTH_DOC: string =
    '---\n'
  + 'type: yentry\n'
  + '---\n'
  + ': type :: centry\n'
  + '\n'
  + 'body text';
const PLAIN_DOC: string = 'plain body, no attrs';


interface GetValCase {
  content: string;
  key: string;
  opts?: MutateOpts;
  expected: string | string[] | undefined;
}

interface WriteValCase {
  key: string;
  value: string;
  content: string;
  opts?: MutateOpts;
  expected: string | null;
}

interface RenameKeyCase {
  oldKey: string;
  newKey: string;
  content: string;
  opts?: MutateOpts;
  expected: string;
}

interface SetAttrsCase {
  values: Record<string, string>;
  content: string;
  expected: string | null;
}

describe('mutations', () => {

  describe('hasYamlFrontmatter', () => {

    it('true for a closed frontmatter block', () => {
      assert.strictEqual(hasYamlFrontmatter(YAML_DOC), true);
    });

    it('false without frontmatter', () => {
      assert.strictEqual(hasYamlFrontmatter(CAML_DOC), false);
      assert.strictEqual(hasYamlFrontmatter(PLAIN_DOC), false);
    });

    it('false for an unclosed opener', () => {
      assert.strictEqual(
        hasYamlFrontmatter(
          '---\n'
          + 'type: entry\n'
          + 'body',
        ),
        false,
      );
    });

  });

  describe('getVal', () => {

    const testGetVal = (cse: GetValCase) => (): void => {
      assert.strictEqual(getVal(cse.content, cse.key, cse.opts), cse.expected);
    };

    describe('caml', () => {

      it('present scalar', testGetVal({
        content: CAML_DOC,
        key: 'type',
        expected: 'entry',
      }));

      it('absent key → undefined', testGetVal({
        content: CAML_DOC,
        key: 'nope',
        expected: undefined,
      }));

    });

    describe('yaml', () => {

      it('present scalar (auto-detect falls back to yaml)', testGetVal({
        content: YAML_DOC,
        key: 'type',
        expected: 'entry',
      }));

      it('absent key → undefined', testGetVal({
        content: YAML_DOC,
        key: 'nope',
        expected: undefined,
      }));

      it('blank declared key → empty string', testGetVal({
        content: YAML_DOC,
        key: 'ctime',
        expected: '',
      }));

      it('double-quoted value unquotes', testGetVal({
        content: '---\n'
               + 'title: "a: b"\n'
               + '---\n',
        key: 'title',
        expected: 'a: b',
      }));

      it('pseudo-quoted value that is NOT valid quoting stays literal', testGetVal({
        // looks quoted (leading + trailing `"`) but the interior quote makes it
        // invalid; it must fall back to the raw scalar, not throw or mangle.
        content: '---\n'
               + 'title: "a"b"\n'
               + '---\n',
        key: 'title',
        expected: '"a"b"',
      }));

    });

    describe('cross-engine', () => {

      it('default auto-detect reads caml first', testGetVal({
        content: BOTH_DOC,
        key: 'type',
        expected: 'centry',
      }));

      it('engine: caml reads only caml', testGetVal({
        content: BOTH_DOC,
        key: 'type',
        opts: { engine: 'caml' },
        expected: 'centry',
      }));

      it('engine: yaml reads only yaml', testGetVal({
        content: BOTH_DOC,
        key: 'type',
        opts: { engine: 'yaml' },
        expected: 'yentry',
      }));

      it('engine: yaml on a caml-only doc → undefined', testGetVal({
        content: CAML_DOC,
        key: 'type',
        opts: { engine: 'yaml' },
        expected: undefined,
      }));

      it('engine: caml on a yaml-only doc → undefined', testGetVal({
        content: YAML_DOC,
        key: 'type',
        opts: { engine: 'caml' },
        expected: undefined,
      }));

    });

  });

  describe('setVal', () => {

    const testSetVal = (cse: WriteValCase) => (): void => {
      assert.strictEqual(setVal(cse.key, cse.value, cse.content, cse.opts), cse.expected);
    };

    describe('caml', () => {

      it('fills a declared key, format-preserving', testSetVal({
        key: 'type',
        value: 'note',
        content: CAML_DOC,
        expected: ': type :: note\n'
                + ': ctime ::\n'
                + '\n'
                + 'body text',
      }));

      it('fills a declared BLANK key (no ifEmpty needed)', testSetVal({
        key: 'ctime',
        value: '2026-01-01',
        content: CAML_DOC,
        expected: ': type :: entry\n'
                + ': ctime :: 2026-01-01\n'
                + '\n'
                + 'body text',
      }));

      it('ifEmpty: fills a blank value', testSetVal({
        key: 'ctime',
        value: '2026-01-01',
        content: CAML_DOC,
        opts: { ifEmpty: true },
        expected: ': type :: entry\n'
                + ': ctime :: 2026-01-01\n'
                + '\n'
                + 'body text',
      }));

      it('ifEmpty: a filled value is preserved → null', testSetVal({
        key: 'type',
        value: 'note',
        content: CAML_DOC,
        opts: { ifEmpty: true },
        expected: null,
      }));

    });

    describe('yaml', () => {

      it('sets a declared key', testSetVal({
        key: 'type',
        value: 'note',
        content: YAML_DOC,
        expected: '---\n'
                + 'type: note\n'
                + 'ctime:\n'
                + '---\n'
                + 'body text',
      }));

      it('ifEmpty: fills a blank value', testSetVal({
        key: 'ctime',
        value: '2026-01-01',
        content: YAML_DOC,
        opts: { ifEmpty: true },
        expected: '---\n'
                + 'type: entry\n'
                + 'ctime: 2026-01-01\n'
                + '---\n'
                + 'body text',
      }));

      it('ifEmpty: a filled value is preserved → null', testSetVal({
        key: 'type',
        value: 'note',
        content: YAML_DOC,
        opts: { ifEmpty: true },
        expected: null,
      }));

      it('ambiguous value gets quoted', testSetVal({
        key: 'title',
        value: 'a: b',
        content: '---\n'
               + 'title: x\n'
               + '---\n'
               + 'body',
        expected: '---\n'
                + 'title: "a: b"\n'
                + '---\n'
                + 'body',
      }));

      it('a replacement pattern in the value is written literally', testSetVal({
        key: 'title',
        value: 'a $& b',
        content: '---\n'
               + 'title: x\n'
               + '---\n'
               + 'body',
        expected: '---\n'
                + 'title: a $& b\n'
                + '---\n'
                + 'body',
      }));

      it('a value with a line break is quoted', testSetVal({
        key: 'title',
        value: 'a\n'
             + 'b',
        content: '---\n'
               + 'title: x\n'
               + '---\n'
               + 'body',
        expected: '---\n'
                + 'title: "a\\nb"\n'
                + '---\n'
                + 'body',
      }));

      it('windows line endings stay', testSetVal({
        key: 'title',
        value: 'y',
        content: '---\r\n'
               + 'title: x\r\n'
               + '---\r\n'
               + 'body',
        expected: '---\r\n'
                + 'title: y\r\n'
                + '---\r\n'
                + 'body',
      }));

      it('ifEmpty: windows line endings stay', testSetVal({
        key: 'ctime',
        value: '2026-01-01',
        content: '---\r\n'
               + 'ctime:\r\n'
               + '---\r\n'
               + 'body',
        opts: { ifEmpty: true },
        expected: '---\r\n'
                + 'ctime: 2026-01-01\r\n'
                + '---\r\n'
                + 'body',
      }));

    });

    describe('never injects', () => {

      it('key declared in neither engine → null', () => {
        assert.strictEqual(setVal('nope', 'v', CAML_DOC), null);
        assert.strictEqual(setVal('nope', 'v', YAML_DOC), null);
        assert.strictEqual(setVal('nope', 'v', PLAIN_DOC), null);
      });

    });

    describe('cross-engine', () => {

      it('default auto-detect writes BOTH engines that declare the key', testSetVal({
        key: 'type',
        value: 'note',
        content: BOTH_DOC,
        expected: '---\n'
                + 'type: note\n'
                + '---\n'
                + ': type :: note\n'
                + '\n'
                + 'body text',
      }));

      it('engine: caml touches only caml', testSetVal({
        key: 'type',
        value: 'note',
        content: BOTH_DOC,
        opts: { engine: 'caml' },
        expected: '---\n'
                + 'type: yentry\n'
                + '---\n'
                + ': type :: note\n'
                + '\n'
                + 'body text',
      }));

      it('engine: yaml touches only yaml', testSetVal({
        key: 'type',
        value: 'note',
        content: BOTH_DOC,
        opts: { engine: 'yaml' },
        expected: '---\n'
                + 'type: note\n'
                + '---\n'
                + ': type :: centry\n'
                + '\n'
                + 'body text',
      }));

      it('engine: yaml on a caml-only doc → null (no injection)', testSetVal({
        key: 'type',
        value: 'note',
        content: CAML_DOC,
        opts: { engine: 'yaml' },
        expected: null,
      }));

      it('engine: caml on a yaml-only doc → null (no injection)', testSetVal({
        key: 'type',
        value: 'note',
        content: YAML_DOC,
        opts: { engine: 'caml' },
        expected: null,
      }));

    });

    // A well-formed note declares a key at most once PER engine (yaml mappings require
    // unique keys; caml reads a repeated `: key ::` as last-wins scalar, not a list). The
    // both-engines guarantee is CROSS-engine (caml + yaml), not intra-engine. These pin the
    // defined behavior on the malformed duplicate-in-one-engine case: the FIRST occurrence
    // is written (a full multi-occurrence rewrite would be a @wikibonsai/caml / yaml-writer change).
    describe('duplicate key within one engine (malformed input: defined, not relied upon)', () => {

      it('caml: writes the first `: key ::` line, leaves later duplicates', testSetVal({
        key: 'mtime',
        value: 'c',
        content: ': mtime :: a\n'
               + ': mtime :: b\n'
               + '\n'
               + 'body',
        expected: ': mtime :: c\n'
                + ': mtime :: b\n'
                + '\n'
                + 'body',
      }));

      it('yaml: writes the first `key:` line, leaves later duplicates', testSetVal({
        key: 'mtime',
        value: 'c',
        content: '---\n'
               + 'mtime: a\n'
               + 'mtime: b\n'
               + '---\n'
               + 'body',
        expected: '---\n'
                + 'mtime: c\n'
                + 'mtime: b\n'
                + '---\n'
                + 'body',
      }));

    });

  });

  describe('updateVal', () => {

    const testUpdateVal = (cse: WriteValCase) => (): void => {
      assert.strictEqual(updateVal(cse.key, cse.value, cse.content, cse.opts), cse.expected);
    };

    describe('caml', () => {

      it('writes when the value changes', testUpdateVal({
        key: 'type',
        value: 'note',
        content: CAML_DOC,
        expected: ': type :: note\n'
                + ': ctime ::\n'
                + '\n'
                + 'body text',
      }));

      it('null when unchanged (save-loop-safe)', testUpdateVal({
        key: 'type',
        value: 'entry',
        content: CAML_DOC,
        expected: null,
      }));

      it('null when unchanged even when caml types the value (datetime)', testUpdateVal({
        // caml reads `2026-01-01` as a Date; the write would round-trip to
        // byte-identical content; updateVal must still report "no change".
        key: 'mtime',
        value: '2026-01-01',
        content: ': mtime :: 2026-01-01\n'
               + '\n'
               + 'body',
        expected: null,
      }));

      it('null when absent', testUpdateVal({
        key: 'nope',
        value: 'v',
        content: CAML_DOC,
        expected: null,
      }));

    });

    describe('yaml', () => {

      it('writes when the value changes', testUpdateVal({
        key: 'type',
        value: 'note',
        content: YAML_DOC,
        expected: '---\n'
                + 'type: note\n'
                + 'ctime:\n'
                + '---\n'
                + 'body text',
      }));

      it('writes a blank declared key (blank → value IS a change)', testUpdateVal({
        key: 'ctime',
        value: '2026-01-01',
        content: YAML_DOC,
        expected: '---\n'
                + 'type: entry\n'
                + 'ctime: 2026-01-01\n'
                + '---\n'
                + 'body text',
      }));

      it('null when unchanged', testUpdateVal({
        key: 'type',
        value: 'entry',
        content: YAML_DOC,
        expected: null,
      }));

      it('null when absent', testUpdateVal({
        key: 'nope',
        value: 'v',
        content: YAML_DOC,
        expected: null,
      }));

    });

    describe('cross-engine', () => {

      it('engine: caml compares + writes only caml', testUpdateVal({
        key: 'type',
        value: 'note',
        content: BOTH_DOC,
        opts: { engine: 'caml' },
        expected: '---\n'
                + 'type: yentry\n'
                + '---\n'
                + ': type :: note\n'
                + '\n'
                + 'body text',
      }));

      it('engine: yaml compares + writes only yaml', testUpdateVal({
        key: 'type',
        value: 'note',
        content: BOTH_DOC,
        opts: { engine: 'yaml' },
        expected: '---\n'
                + 'type: note\n'
                + '---\n'
                + ': type :: centry\n'
                + '\n'
                + 'body text',
      }));

      it('engine: yaml with an unchanged yaml value → null even when caml differs', testUpdateVal({
        key: 'type',
        value: 'yentry',
        content: BOTH_DOC,
        opts: { engine: 'yaml' },
        expected: null,
      }));

      it('default auto-detect updates BOTH engines when both differ', testUpdateVal({
        key: 'type',
        value: 'note',
        content: BOTH_DOC,
        expected: '---\n'
                + 'type: note\n'
                + '---\n'
                + ': type :: note\n'
                + '\n'
                + 'body text',
      }));

      it('default auto-detect updates the DIFFERING engine even when the other already matches', testUpdateVal({
        // caml already 'note', yaml still 'yentry' → yaml must still update
        key: 'type',
        value: 'note',
        content: '---\n'
               + 'type: yentry\n'
               + '---\n'
               + ': type :: note\n'
               + '\n'
               + 'body text',
        expected: '---\n'
                + 'type: note\n'
                + '---\n'
                + ': type :: note\n'
                + '\n'
                + 'body text',
      }));

      it('default auto-detect → null when both engines already match (save-loop-safe)', testUpdateVal({
        key: 'type',
        value: 'note',
        content: '---\n'
               + 'type: note\n'
               + '---\n'
               + ': type :: note\n'
               + '\n'
               + 'body text',
        expected: null,
      }));

    });

  });

  describe('renameKey', () => {

    const testRenameKey = (cse: RenameKeyCase) => (): void => {
      assert.strictEqual(renameKey(cse.oldKey, cse.newKey, cse.content, cse.opts), cse.expected);
    };

    describe('caml', () => {

      it('renames the key, value preserved', testRenameKey({
        oldKey: 'type',
        newKey: 'kind',
        content: CAML_DOC,
        expected: ': kind :: entry\n'
                + ': ctime ::\n'
                + '\n'
                + 'body text',
      }));

    });

    describe('yaml', () => {

      it('renames the key, value preserved', testRenameKey({
        oldKey: 'type',
        newKey: 'kind',
        content: YAML_DOC,
        expected: '---\n'
                + 'kind: entry\n'
                + 'ctime:\n'
                + '---\n'
                + 'body text',
      }));

      it('a replacement pattern in the new key is written literally', testRenameKey({
        oldKey: 'type',
        newKey: 'kind$&',
        content: YAML_DOC,
        expected: '---\n'
                + 'kind$&: entry\n'
                + 'ctime:\n'
                + '---\n'
                + 'body text',
      }));

    });

    it('no match → returns content unchanged', () => {
      assert.strictEqual(renameKey('nope', 'kind', CAML_DOC), CAML_DOC);
      assert.strictEqual(renameKey('nope', 'kind', YAML_DOC), YAML_DOC);
      assert.strictEqual(renameKey('nope', 'kind', PLAIN_DOC), PLAIN_DOC);
    });

    describe('cross-engine', () => {

      it('default renames in BOTH engines', testRenameKey({
        oldKey: 'type',
        newKey: 'kind',
        content: BOTH_DOC,
        expected: '---\n'
                + 'kind: yentry\n'
                + '---\n'
                + ': kind :: centry\n'
                + '\n'
                + 'body text',
      }));

      it('engine: caml renames only caml', testRenameKey({
        oldKey: 'type',
        newKey: 'kind',
        content: BOTH_DOC,
        opts: { engine: 'caml' },
        expected: '---\n'
                + 'type: yentry\n'
                + '---\n'
                + ': kind :: centry\n'
                + '\n'
                + 'body text',
      }));

      it('engine: yaml renames only yaml', testRenameKey({
        oldKey: 'type',
        newKey: 'kind',
        content: BOTH_DOC,
        opts: { engine: 'yaml' },
        expected: '---\n'
                + 'kind: yentry\n'
                + '---\n'
                + ': type :: centry\n'
                + '\n'
                + 'body text',
      }));

    });

  });

});

describe('initAttrs (create-time seed of declared-blank attrs)', () => {

  it('fills multiple declared-blank caml attrs, preserving filled ones (write-once)', () => {
    const doc: string =
        ': id ::\n'
      + ': ctime ::\n'
      + ': title :: Hello\n'
      + '\n'
      + 'body';
    const out: string = initAttrs({ id: 'abc', ctime: '2026-01-01', title: 'IGNORED' }, doc);
    assert.ok(out.includes(': id :: abc'));
    assert.ok(out.includes(': ctime :: 2026-01-01'));
    assert.ok(out.includes(': title :: Hello'));   // already filled → untouched
  });

  it('fills multiple declared-blank yaml keys, preserving filled ones', () => {
    const doc: string =
        '---\n'
      + 'id:\n'
      + 'ctime:\n'
      + 'title: Hello\n'
      + '---\n'
      + 'body';
    assert.strictEqual(
      initAttrs({ id: 'abc', ctime: '2026-01-01', title: 'IGNORED' }, doc),
      '---\n'
      + 'id: abc\n'
      + 'ctime: 2026-01-01\n'
      + 'title: Hello\n'
      + '---\n'
      + 'body',
    );
  });

  it('skips keys the note does not declare (never injects)', () => {
    const doc: string =
        ': id ::\n'
      + '\n'
      + 'body';
    const out: string = initAttrs({ id: 'abc', ctime: '2026-01-01' }, doc);
    assert.ok(out.includes(': id :: abc'));
    assert.ok(!out.includes('ctime'));
  });

  it('auto-detects the engine per key (deals with whatever is given)', () => {
    const doc: string =
        '---\n'
      + 'id:\n'
      + '---\n'
      + ': ctime ::\n'
      + '\n'
      + 'body';
    const out: string = initAttrs({ id: 'abc', ctime: '2026-01-01' }, doc);
    assert.ok(out.includes('id: abc'));                 // yaml key filled
    assert.ok(out.includes(': ctime :: 2026-01-01'));   // caml key filled
  });

  it('returns content unchanged when nothing is declared', () => {
    const doc: string = 'plain body, no attrs';
    assert.strictEqual(initAttrs({ id: 'abc', ctime: '2026-01-01' }, doc), doc);
  });

});

describe('setAttrs (change-only overwrite of declared attrs)', () => {

  const testSetAttrs = (cse: SetAttrsCase) => (): void => {
    assert.strictEqual(setAttrs(cse.values, cse.content), cse.expected);
  };

  it('overwrites every declared caml key, filled or blank', testSetAttrs({
    values: { mtime: '2026-01-02', vtime: '2026-01-03' },
    content: ': mtime :: 2026-01-01\n'
           + ': vtime ::\n'
           + '\n'
           + 'body',
    expected: ': mtime :: 2026-01-02\n'
            + ': vtime :: 2026-01-03\n'
            + '\n'
            + 'body',
  }));

  it('overwrites declared yaml keys', testSetAttrs({
    values: { mtime: '2026-01-02' },
    content: '---\n'
           + 'mtime: 2026-01-01\n'
           + '---\n'
           + 'body',
    expected: '---\n'
            + 'mtime: 2026-01-02\n'
            + '---\n'
            + 'body',
  }));

  it('auto-detects the engine per key', testSetAttrs({
    values: { mtime: '2026-01-02', vtime: '2026-01-03' },
    content: '---\n'
           + 'mtime: 2026-01-01\n'
           + '---\n'
           + ': vtime :: 2026-01-01\n'
           + '\n'
           + 'body',
    expected: '---\n'
            + 'mtime: 2026-01-02\n'
            + '---\n'
            + ': vtime :: 2026-01-03\n'
            + '\n'
            + 'body',
  }));

  it('skips undeclared keys (never injects) while writing the declared ones', testSetAttrs({
    values: { mtime: '2026-01-02', ctime: '2026-01-02' },
    content: ': mtime :: 2026-01-01\n'
           + '\n'
           + 'body',
    expected: ': mtime :: 2026-01-02\n'
            + '\n'
            + 'body',
  }));

  it('null when no key is declared', testSetAttrs({
    values: { mtime: '2026-01-02' },
    content: 'plain body, no attrs',
    expected: null,
  }));

  it('null when every declared value is already equal (save-loop-safe)', testSetAttrs({
    values: { mtime: '2026-01-01', vtime: '2026-01-01' },
    content: ': mtime :: 2026-01-01\n'
           + ': vtime :: 2026-01-01\n'
           + '\n'
           + 'body',
    expected: null,
  }));

  it('a mix of equal and changed values writes only the changed one', testSetAttrs({
    values: { mtime: '2026-01-01', vtime: '2026-01-03' },
    content: ': mtime :: 2026-01-01\n'
           + ': vtime :: 2026-01-01\n'
           + '\n'
           + 'body',
    expected: ': mtime :: 2026-01-01\n'
            + ': vtime :: 2026-01-03\n'
            + '\n'
            + 'body',
  }));

  it('null for an empty value map', testSetAttrs({
    values: {},
    content: ': mtime :: 2026-01-01\n'
           + '\n'
           + 'body',
    expected: null,
  }));

});

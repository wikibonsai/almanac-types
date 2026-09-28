import assert from 'node:assert/strict';

import {
  getVal,
  setVal,
  updateVal,
  renameKey,
  seedAttrIfEmpty,
  initAttrs,
} from '../../../src/index';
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


describe('attrs', () => {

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

    describe('caml', () => {

      it('present scalar', () => {
        assert.strictEqual(getVal(CAML_DOC, 'type'), 'entry');
      });

      it('absent key → undefined', () => {
        assert.strictEqual(getVal(CAML_DOC, 'nope'), undefined);
      });

    });

    describe('yaml', () => {

      it('present scalar (auto-detect falls back to yaml)', () => {
        assert.strictEqual(getVal(YAML_DOC, 'type'), 'entry');
      });

      it('absent key → undefined', () => {
        assert.strictEqual(getVal(YAML_DOC, 'nope'), undefined);
      });

      it('blank declared key → empty string', () => {
        assert.strictEqual(getVal(YAML_DOC, 'ctime'), '');
      });

      it('double-quoted value unquotes', () => {
        assert.strictEqual(
          getVal(
              '---\n'
            + 'title: "a: b"\n'
            + '---\n',
            'title',
          ),
          'a: b',
        );
      });

      it('pseudo-quoted value that is NOT valid quoting stays literal', () => {
        // looks quoted (leading + trailing `"`) but the interior quote makes it
        // invalid — must fall back to the raw scalar, not throw or mangle.
        assert.strictEqual(
          getVal(
              '---\n'
            + 'title: "a"b"\n'
            + '---\n',
            'title',
          ),
          '"a"b"',
        );
      });

    });

    describe('cross-engine', () => {

      it('default auto-detect reads caml first', () => {
        assert.strictEqual(getVal(BOTH_DOC, 'type'), 'centry');
      });

      it('engine: caml reads only caml', () => {
        assert.strictEqual(getVal(BOTH_DOC, 'type', { engine: 'caml' }), 'centry');
      });

      it('engine: yaml reads only yaml', () => {
        assert.strictEqual(getVal(BOTH_DOC, 'type', { engine: 'yaml' }), 'yentry');
      });

      it('engine: yaml on a caml-only doc → undefined', () => {
        assert.strictEqual(getVal(CAML_DOC, 'type', { engine: 'yaml' }), undefined);
      });

      it('engine: caml on a yaml-only doc → undefined', () => {
        assert.strictEqual(getVal(YAML_DOC, 'type', { engine: 'caml' }), undefined);
      });

    });

  });

  describe('setVal', () => {

    describe('caml', () => {

      it('fills a declared key, format-preserving', () => {
        assert.strictEqual(
          setVal(CAML_DOC, 'type', 'note'),
            ': type :: note\n'
          + ': ctime ::\n'
          + '\n'
          + 'body text',
        );
      });

      it('fills a declared BLANK key (no ifEmpty needed)', () => {
        assert.strictEqual(
          setVal(CAML_DOC, 'ctime', '2026-01-01'),
            ': type :: entry\n'
          + ': ctime :: 2026-01-01\n'
          + '\n'
          + 'body text',
        );
      });

      it('ifEmpty: fills a blank value', () => {
        assert.strictEqual(
          setVal(CAML_DOC, 'ctime', '2026-01-01', { ifEmpty: true }),
            ': type :: entry\n'
          + ': ctime :: 2026-01-01\n'
          + '\n'
          + 'body text',
        );
      });

      it('ifEmpty: a filled value is preserved → null', () => {
        assert.strictEqual(setVal(CAML_DOC, 'type', 'note', { ifEmpty: true }), null);
      });

    });

    describe('yaml', () => {

      it('sets a declared key', () => {
        assert.strictEqual(
          setVal(YAML_DOC, 'type', 'note'),
            '---\n'
          + 'type: note\n'
          + 'ctime:\n'
          + '---\n'
          + 'body text',
        );
      });

      it('ifEmpty: fills a blank value', () => {
        assert.strictEqual(
          setVal(YAML_DOC, 'ctime', '2026-01-01', { ifEmpty: true }),
            '---\n'
          + 'type: entry\n'
          + 'ctime: 2026-01-01\n'
          + '---\n'
          + 'body text',
        );
      });

      it('ifEmpty: a filled value is preserved → null', () => {
        assert.strictEqual(setVal(YAML_DOC, 'type', 'note', { ifEmpty: true }), null);
      });

      it('ambiguous value gets quoted', () => {
        assert.strictEqual(
          setVal(
              '---\n'
            + 'title: x\n'
            + '---\n'
            + 'body',
            'title',
            'a: b',
          ),
            '---\n'
          + 'title: "a: b"\n'
          + '---\n'
          + 'body',
        );
      });

    });

    describe('never injects', () => {

      it('key declared in neither engine → null', () => {
        assert.strictEqual(setVal(CAML_DOC, 'nope', 'v'), null);
        assert.strictEqual(setVal(YAML_DOC, 'nope', 'v'), null);
        assert.strictEqual(setVal(PLAIN_DOC, 'nope', 'v'), null);
      });

    });

    describe('cross-engine', () => {

      it('default auto-detect writes BOTH engines that declare the key', () => {
        assert.strictEqual(
          setVal(BOTH_DOC, 'type', 'note'),
            '---\n'
          + 'type: note\n'
          + '---\n'
          + ': type :: note\n'
          + '\n'
          + 'body text',
        );
      });

      it('engine: caml touches only caml', () => {
        assert.strictEqual(
          setVal(BOTH_DOC, 'type', 'note', { engine: 'caml' }),
            '---\n'
          + 'type: yentry\n'
          + '---\n'
          + ': type :: note\n'
          + '\n'
          + 'body text',
        );
      });

      it('engine: yaml touches only yaml', () => {
        assert.strictEqual(
          setVal(BOTH_DOC, 'type', 'note', { engine: 'yaml' }),
            '---\n'
          + 'type: note\n'
          + '---\n'
          + ': type :: centry\n'
          + '\n'
          + 'body text',
        );
      });

      it('engine: yaml on a caml-only doc → null (no injection)', () => {
        assert.strictEqual(setVal(CAML_DOC, 'type', 'note', { engine: 'yaml' }), null);
      });

      it('engine: caml on a yaml-only doc → null (no injection)', () => {
        assert.strictEqual(setVal(YAML_DOC, 'type', 'note', { engine: 'caml' }), null);
      });

    });

    // A well-formed note declares a key at most once PER engine (yaml mappings require
    // unique keys; caml reads a repeated `: key ::` as last-wins scalar, not a list). The
    // both-engines guarantee is CROSS-engine (caml + yaml), not intra-engine. These pin the
    // defined behavior on the malformed duplicate-in-one-engine case: the FIRST occurrence
    // is written (a full multi-occurrence rewrite would be a caml-mkdn / yaml-writer change).
    describe('duplicate key within one engine (malformed input — defined, not relied upon)', () => {

      it('caml: writes the first `: key ::` line, leaves later duplicates', () => {
        assert.strictEqual(
          setVal(': mtime :: a\n: mtime :: b\n\nbody', 'mtime', 'c'),
          ': mtime :: c\n: mtime :: b\n\nbody',
        );
      });

      it('yaml: writes the first `key:` line, leaves later duplicates', () => {
        assert.strictEqual(
          setVal('---\nmtime: a\nmtime: b\n---\nbody', 'mtime', 'c'),
          '---\nmtime: c\nmtime: b\n---\nbody',
        );
      });

    });

  });

  describe('updateVal', () => {

    describe('caml', () => {

      it('writes when the value changes', () => {
        assert.strictEqual(
          updateVal(CAML_DOC, 'type', 'note'),
            ': type :: note\n'
          + ': ctime ::\n'
          + '\n'
          + 'body text',
        );
      });

      it('null when unchanged (save-loop-safe)', () => {
        assert.strictEqual(updateVal(CAML_DOC, 'type', 'entry'), null);
      });

      it('null when unchanged even when caml types the value (datetime)', () => {
        // caml reads `2026-01-01` as a Date; the write would round-trip to
        // byte-identical content — updateVal must still report "no change".
        assert.strictEqual(
          updateVal(
              ': mtime :: 2026-01-01\n'
            + '\n'
            + 'body',
            'mtime',
            '2026-01-01',
          ),
          null,
        );
      });

      it('null when absent', () => {
        assert.strictEqual(updateVal(CAML_DOC, 'nope', 'v'), null);
      });

    });

    describe('yaml', () => {

      it('writes when the value changes', () => {
        assert.strictEqual(
          updateVal(YAML_DOC, 'type', 'note'),
            '---\n'
          + 'type: note\n'
          + 'ctime:\n'
          + '---\n'
          + 'body text',
        );
      });

      it('writes a blank declared key (blank → value IS a change)', () => {
        assert.strictEqual(
          updateVal(YAML_DOC, 'ctime', '2026-01-01'),
            '---\n'
          + 'type: entry\n'
          + 'ctime: 2026-01-01\n'
          + '---\n'
          + 'body text',
        );
      });

      it('null when unchanged', () => {
        assert.strictEqual(updateVal(YAML_DOC, 'type', 'entry'), null);
      });

      it('null when absent', () => {
        assert.strictEqual(updateVal(YAML_DOC, 'nope', 'v'), null);
      });

    });

    describe('cross-engine', () => {

      it('engine: caml compares + writes only caml', () => {
        assert.strictEqual(
          updateVal(BOTH_DOC, 'type', 'note', { engine: 'caml' }),
            '---\n'
          + 'type: yentry\n'
          + '---\n'
          + ': type :: note\n'
          + '\n'
          + 'body text',
        );
      });

      it('engine: yaml compares + writes only yaml', () => {
        assert.strictEqual(
          updateVal(BOTH_DOC, 'type', 'note', { engine: 'yaml' }),
            '---\n'
          + 'type: note\n'
          + '---\n'
          + ': type :: centry\n'
          + '\n'
          + 'body text',
        );
      });

      it('engine: yaml — unchanged yaml value → null even when caml differs', () => {
        assert.strictEqual(updateVal(BOTH_DOC, 'type', 'yentry', { engine: 'yaml' }), null);
      });

      it('default auto-detect updates BOTH engines when both differ', () => {
        assert.strictEqual(
          updateVal(BOTH_DOC, 'type', 'note'),
            '---\n'
          + 'type: note\n'
          + '---\n'
          + ': type :: note\n'
          + '\n'
          + 'body text',
        );
      });

      it('default auto-detect updates the DIFFERING engine even when the other already matches', () => {
        // caml already 'note', yaml still 'yentry' → yaml must still update
        const doc: string =
            '---\n'
          + 'type: yentry\n'
          + '---\n'
          + ': type :: note\n'
          + '\n'
          + 'body text';
        assert.strictEqual(
          updateVal(doc, 'type', 'note'),
            '---\n'
          + 'type: note\n'
          + '---\n'
          + ': type :: note\n'
          + '\n'
          + 'body text',
        );
      });

      it('default auto-detect → null when both engines already match (save-loop-safe)', () => {
        const doc: string =
            '---\n'
          + 'type: note\n'
          + '---\n'
          + ': type :: note\n'
          + '\n'
          + 'body text';
        assert.strictEqual(updateVal(doc, 'type', 'note'), null);
      });

    });

  });

  describe('renameKey', () => {

    describe('caml', () => {

      it('renames the key, value preserved', () => {
        assert.strictEqual(
          renameKey(CAML_DOC, 'type', 'kind'),
            ': kind :: entry\n'
          + ': ctime ::\n'
          + '\n'
          + 'body text',
        );
      });

    });

    describe('yaml', () => {

      it('renames the key, value preserved', () => {
        assert.strictEqual(
          renameKey(YAML_DOC, 'type', 'kind'),
            '---\n'
          + 'kind: entry\n'
          + 'ctime:\n'
          + '---\n'
          + 'body text',
        );
      });

    });

    it('no match → returns content unchanged', () => {
      assert.strictEqual(renameKey(CAML_DOC, 'nope', 'kind'), CAML_DOC);
      assert.strictEqual(renameKey(YAML_DOC, 'nope', 'kind'), YAML_DOC);
      assert.strictEqual(renameKey(PLAIN_DOC, 'nope', 'kind'), PLAIN_DOC);
    });

    describe('cross-engine', () => {

      it('default renames in BOTH engines', () => {
        assert.strictEqual(
          renameKey(BOTH_DOC, 'type', 'kind'),
            '---\n'
          + 'kind: yentry\n'
          + '---\n'
          + ': kind :: centry\n'
          + '\n'
          + 'body text',
        );
      });

      it('engine: caml renames only caml', () => {
        assert.strictEqual(
          renameKey(BOTH_DOC, 'type', 'kind', { engine: 'caml' }),
            '---\n'
          + 'type: yentry\n'
          + '---\n'
          + ': kind :: centry\n'
          + '\n'
          + 'body text',
        );
      });

      it('engine: yaml renames only yaml', () => {
        assert.strictEqual(
          renameKey(BOTH_DOC, 'type', 'kind', { engine: 'yaml' }),
            '---\n'
          + 'kind: yentry\n'
          + '---\n'
          + ': type :: centry\n'
          + '\n'
          + 'body text',
        );
      });

    });

  });

  // seedAttrIfEmpty must remain a behavior-compatible alias for
  // setVal(content, key, value, { ifEmpty: true }) — its fuller suite
  // lives in scaffold.spec.ts (create-time seeding context).
  describe('seedAttrIfEmpty (alias)', () => {

    it('equals setVal w/ ifEmpty (caml blank)', () => {
      assert.strictEqual(
        seedAttrIfEmpty(CAML_DOC, 'ctime', '2026-01-01'),
        setVal(CAML_DOC, 'ctime', '2026-01-01', { ifEmpty: true }),
      );
    });

    it('equals setVal w/ ifEmpty (yaml filled → null)', () => {
      assert.strictEqual(
        seedAttrIfEmpty(YAML_DOC, 'type', 'note'),
        setVal(YAML_DOC, 'type', 'note', { ifEmpty: true }),
      );
      assert.strictEqual(seedAttrIfEmpty(YAML_DOC, 'type', 'note'), null);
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
    const out: string = initAttrs(doc, { id: 'abc', ctime: '2026-01-01', title: 'IGNORED' });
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
      initAttrs(doc, { id: 'abc', ctime: '2026-01-01', title: 'IGNORED' }),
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
    const out: string = initAttrs(doc, { id: 'abc', ctime: '2026-01-01' });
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
    const out: string = initAttrs(doc, { id: 'abc', ctime: '2026-01-01' });
    assert.ok(out.includes('id: abc'));                 // yaml key filled
    assert.ok(out.includes(': ctime :: 2026-01-01'));   // caml key filled
  });

  it('returns content unchanged when nothing is declared', () => {
    const doc: string = 'plain body, no attrs';
    assert.strictEqual(initAttrs(doc, { id: 'abc', ctime: '2026-01-01' }), doc);
  });

});

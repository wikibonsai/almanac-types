import assert from 'node:assert/strict';

import { formatDateTime, formatTimestamp, generateId, compute, CREATE_COMPUTES } from '../../../src/index';
import * as twine from '@wikibonsai/twine-utils';
import type { AttrType } from '../../../src/index';


describe('compute', () => {

  describe('twine.applyCase', () => {

    const src: string = 'the-quick_brown fox';
    const cases: [string, string][] = [
      ['UPPER CASE', 'THE QUICK BROWN FOX'],
      ['Title Case', 'The Quick Brown Fox'],
      ['Train-Case', 'The-Quick-Brown-Fox'],
      ['Macro_Case', 'THE_QUICK_BROWN_FOX'],
      ['lower case', 'the quick brown fox'],
      ['kebab-case', 'the-quick-brown-fox'],
      ['snake_case', 'the_quick_brown_fox'],
      ['camelCase',  'theQuickBrownFox'],
      ['PascalCase', 'TheQuickBrownFox'],
      ['none',       'the-quick_brown fox'],
    ];
    for (const [c, expected] of cases) {
      it(`${c} → ${expected}`, () => {
        assert.strictEqual(twine.applyCase(src, c as any), expected);
      });
    }

    it('Title Case / Pascal preserve an acronym (does not lowercase the rest)', () => {
      assert.strictEqual(twine.applyCase('API-docs', 'Title Case'), 'API Docs');
      assert.strictEqual(twine.applyCase('API-docs', 'PascalCase'), 'APIDocs');
    });

    it("accepts the legacy 'kabob-case' spelling as a kebab-case alias", () => {
      assert.strictEqual(twine.applyCase(src, 'kabob-case' as any), 'the-quick-brown-fox');
    });

    it('none returns the string untouched', () => {
      assert.strictEqual(twine.applyCase('Weird_Mix-Case here', 'none'), 'Weird_Mix-Case here');
    });

  });

  describe('twine.formatTitle', () => {

    it('strips the path + .md, then cases', () => {
      assert.strictEqual(twine.formatTitle('/vault/tree/entries/my-note.md', 'Title Case'), 'My Note');
      assert.strictEqual(twine.formatTitle('deep_work-notes', 'kebab-case'), 'deep-work-notes');
    });

  });

  describe('formatDateTime', () => {

    // local Date (year, monthIndex, day, hour, min, sec, ms); Jan is 0
    const d: Date = new Date(2020, 0, 5, 9, 3, 7, 42);

    it('YYYY-MM-DD → zero-padded date', () => {
      assert.strictEqual(formatDateTime(d, 'YYYY-MM-DD'), '2020-01-05');
    });

    it('YYYY-MM-DDTHH:mm:ss → zero-padded timestamp', () => {
      assert.strictEqual(formatDateTime(d, 'YYYY-MM-DDTHH:mm:ss'), '2020-01-05T09:03:07');
    });

    it('YYYY-MM-DD HH:mm:ss → space-separated (YAML) form', () => {
      assert.strictEqual(formatDateTime(d, 'YYYY-MM-DD HH:mm:ss'), '2020-01-05 09:03:07');
    });

    it('SSS → zero-padded milliseconds (3 digits)', () => {
      assert.strictEqual(formatDateTime(d, 'YYYY-MM-DDTHH:mm:ss.SSS'), '2020-01-05T09:03:07.042');
    });

    it('distinguishes MM (month) from mm (minute)', () => {
      assert.strictEqual(formatDateTime(d, 'MM/mm'), '01/03');
    });

    it('passes literal characters through', () => {
      assert.strictEqual(formatDateTime(d, 'DD.MM.YYYY'), '05.01.2020');
    });

    describe('timezone offset (local, machine-dependent → asserted against the Date itself)', () => {

      // derive the expected offset the same way the impl does, so this is deterministic
      // regardless of the CI machine's TZ.
      const off: number = -d.getTimezoneOffset();
      const sign: string = (off >= 0) ? '+' : '-';
      const hh: string = String(Math.floor(Math.abs(off) / 60)).padStart(2, '0');
      const mm: string = String(Math.abs(off) % 60).padStart(2, '0');

      it('Z → ±HH:MM', () => {
        assert.strictEqual(formatDateTime(d, 'Z'), `${sign}${hh}:${mm}`);
        assert.match(formatDateTime(d, 'Z'), /^[+-]\d{2}:\d{2}$/);
      });

      it('ZZ → ±HHMM (no colon)', () => {
        assert.strictEqual(formatDateTime(d, 'ZZ'), `${sign}${hh}${mm}`);
        assert.match(formatDateTime(d, 'ZZ'), /^[+-]\d{4}$/);
      });

      it('ZZ is Z without the colon (ZZ matched before Z)', () => {
        assert.strictEqual(formatDateTime(d, 'ZZ'), formatDateTime(d, 'Z').replace(':', ''));
      });

      it('full RFC 3339 timestamp with offset', () => {
        assert.strictEqual(formatDateTime(d, 'YYYY-MM-DDTHH:mm:ssZ'), `2020-01-05T09:03:07${sign}${hh}:${mm}`);
      });

    });

  });

  describe('generateId', () => {

    it('defaults to a 21-char url-safe id', () => {
      const id: string = generateId();
      assert.strictEqual(id.length, 21);
      assert.match(id, /^[A-Za-z0-9_-]{21}$/);
    });

    it('honors a custom size', () => {
      assert.strictEqual(generateId({ size: 8 }).length, 8);
    });

    it('honors a custom alphabet (only those chars, `size` long)', () => {
      const id: string = generateId({ alphabet: 'abc', size: 12 });
      assert.strictEqual(id.length, 12);
      assert.match(id, /^[abc]{12}$/);
    });

    it('treats an empty alphabet as the default', () => {
      const id: string = generateId({ alphabet: '', size: 10 });
      assert.strictEqual(id.length, 10);
      assert.match(id, /^[A-Za-z0-9_-]{10}$/);
    });

    it('generates unique ids', () => {
      assert.notStrictEqual(generateId(), generateId());
    });

  });

  describe('formatTimestamp', () => {

    it('canonical caml timestamp shape: YYYY-MM-DD HH:mm:ss ±HH:MM', () => {
      assert.match(formatTimestamp(new Date(2026, 8, 3, 10, 4, 5)),
        /^2026-09-03 10:04:05 [+-]\d{2}:\d{2}$/);
    });

  });

  // the registry: compute-NAME (from a t.attr.toml row's `compute =`) → value fn,
  // with the row itself as the params object (sibling keys) + a caller-supplied ctx.
  // This is the dispatch consumers (app file-ops, cli add) drive instead of
  // hand-wiring per-attr calls: schema says so, not code.
  describe('compute (the compute-fn registry)', () => {

    describe('id', () => {

      it('dispatches to generateId with defaults', () => {
        const id: string | undefined = compute('id', {});
        assert.ok(id);
        assert.match(id!, /^[A-Za-z0-9_-]{21}$/);
      });

      it('row params steer generation: an AttrType row IS assignable as the opts', () => {
        const row: AttrType = { type: 'string', compute: 'id', size: 8 } as AttrType;
        const id: string | undefined = compute('id', {}, row);   // no cast: ComputeOpts is all-optional
        assert.strictEqual(id!.length, 8);
      });

      it('custom alphabet rides the row too', () => {
        const id: string | undefined = compute('id', {}, { alphabet: 'ab', size: 12 });
        assert.match(id!, /^[ab]{12}$/);
      });

    });

    describe('timestamps (created / modified / viewed / published)', () => {

      const date: Date = new Date(2026, 8, 15, 10, 4, 5);

      for (const name of ['created', 'modified', 'viewed', 'published']) {
        it(`${name} → formatTimestamp(ctx.date)`, () => {
          assert.strictEqual(compute(name, { date }), formatTimestamp(date));
        });
      }

      it('no ctx.date → undefined (almanac never reads the clock, for determinism)', () => {
        assert.strictEqual(compute('created', {}), undefined);
      });

    });

    it('unknown compute name → undefined (caller skips the attr)', () => {
      assert.strictEqual(compute('nope', { date: new Date(2026, 0, 1) }), undefined);
      // `open` is identity-index kind (no create-time value); unregistered for now
      assert.strictEqual(compute('open', {}), undefined);
    });

    describe('CREATE_COMPUTES (the create-hook set)', () => {

      it('is the birth trio: created/modified/viewed share one instant at file creation', () => {
        assert.deepStrictEqual([...CREATE_COMPUTES].sort(), ['created', 'modified', 'viewed']);
      });

      it('excludes `published`: publishing is its own (future) event, not birth', () => {
        assert.ok(!CREATE_COMPUTES.includes('published'));
      });

    });

  });

});

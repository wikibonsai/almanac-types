import assert from 'node:assert/strict';

import * as twine from '@wikibonsai/twine-utils';

import {
  formatDateTime,
  formatTimestamp,
  generateId,
  compute,
  DEFAULT_COMPUTES,
} from '../../../src/index';
import type { AttrType, ComputeFn } from '../../../src/index';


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

  // compute: the schema's rows say WHICH attrs get a value (`compute = "<name>"`, the row
  // itself as the params); the caller says WHEN, by the registry it passes.
  describe('compute (the attr rows whose compute is in the given registry)', () => {

    const NOW: Date = new Date(2026, 0, 2, 3, 4, 5);
    const STAMP: string = formatTimestamp(NOW);
    const shout: ComputeFn = (): string => 'HI';
    const D: Readonly<Record<string, ComputeFn>> = DEFAULT_COMPUTES;
    const CREATE: Record<string, ComputeFn> = {
      created: D.created,
      modified: D.modified,
      viewed: D.viewed,
    };

    interface ComputeCase {
      name: string;
      attrTypes: Record<string, AttrType>;
      ctx?: { date?: Date };
      computes?: Record<string, ComputeFn>;
      expd: Record<string, string>;
    }

    const cases: ComputeCase[] = [
      {
        name: 'create: empty attrTypes → almanac\'s default trio',
        attrTypes: {},
        computes: CREATE,
        expd: { ctime: STAMP, mtime: STAMP, vtime: STAMP },
      },
      {
        name: 'save: a one-compute registry stamps only its rows',
        attrTypes: {},
        computes: { modified: D.modified },
        expd: { mtime: STAMP },
      },
      {
        name: 'default registry: each timestamp compute stamps formatTimestamp(ctx.date)',
        attrTypes: {
          a: { type: 'timestamp', compute: 'created' },
          b: { type: 'timestamp', compute: 'modified' },
          c: { type: 'timestamp', compute: 'viewed' },
          d: { type: 'timestamp', compute: 'published' },
        },
        expd: { a: STAMP, b: STAMP, c: STAMP, d: STAMP },
      },
      {
        name: 'no ctx.date → timestamps are skipped (almanac never reads the clock)',
        attrTypes: {},
        ctx: {},
        computes: CREATE,
        expd: {},
      },
      {
        name: 'custom keys bound to registered computes keep their names',
        attrTypes: {
          born: { type: 'timestamp', compute: 'created' },
          seen: { type: 'timestamp', compute: 'viewed' },
        },
        computes: CREATE,
        expd: { born: STAMP, seen: STAMP },
      },
      {
        name: 'rows bound to unregistered computes, or none, are skipped',
        attrTypes: {
          ptime: { type: 'timestamp', compute: 'published' },
          title: { type: 'string' },
          mtime: { type: 'timestamp', compute: 'modified' },
        },
        computes: CREATE,
        expd: { mtime: STAMP },
      },
      {
        name: 'declared attrTypes without matching rows → nothing (no default fallback)',
        attrTypes: { title: { type: 'string' } },
        computes: CREATE,
        expd: {},
      },
      {
        name: 'unregistered names are skipped (`open` resolves, it does not compute)',
        attrTypes: {
          a: { type: 'string', compute: 'nope' },
          b: { type: 'string', compute: 'open' },
          c: { type: 'string', compute: 'toString' },
        },
        expd: {},
      },
      {
        name: 'a registered fn computes its rows',
        attrTypes: { greeting: { type: 'string', compute: 'shout' } },
        computes: { ...DEFAULT_COMPUTES, shout },
        expd: { greeting: 'HI' },
      },
    ];

    for (const c of cases) {
      it(c.name, () => {
        const ctx: { date?: Date } = c.ctx ?? { date: NOW };
        assert.deepStrictEqual(compute(c.attrTypes, ctx, c.computes), c.expd);
      });
    }

    describe('id', () => {

      it('generates a 21-char nanoid by default', () => {
        const row: AttrType = { type: 'string', compute: 'id' };
        const out: Record<string, string> = compute({ id: row }, {});
        assert.match(out.id, /^[A-Za-z0-9_-]{21}$/);
      });

      it('row params steer generation: the row IS the opts', () => {
        const row: AttrType = {
          type: 'string', compute: 'id', size: 12, alphabet: 'ab',
        } as AttrType;
        const out: Record<string, string> = compute({ id: row }, {});
        assert.match(out.id, /^[ab]{12}$/);
      });

    });

    it('DEFAULT_COMPUTES registers the four timestamps and id', () => {
      assert.deepStrictEqual(
        Object.keys(DEFAULT_COMPUTES).sort(),
        ['created', 'id', 'modified', 'published', 'viewed'],
      );
    });

    it('failure: an invalid date throws instead of stamping NaN text', () => {
      assert.throws(
        () => compute({}, { date: new Date(NaN) }, CREATE),
        /invalid date/,
      );
    });

  });

});

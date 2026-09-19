import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import os from 'os';

import {
  loadDocTypesFromString,
  loadAttrTypesFromString,
} from '../../src/index';

import { loadDocTypes, loadAttrTypes } from '../../src/node';

import type { DocTypeData, AttrTypeData } from '../../src/index';


// failure tier: every error branch gets a test that forces it.
// evidence: _roadmap/audit--error-masking-2026-09.md ## base libs — load-fs.ts
// swallows fs read failures ({ resAttr: false } / {}), error detail dropped.
// the fix (errors-as-data, CheckMessage shape) is deferred to release-pass § 4;
// the pending specs below pin the DESIRED post-fix behavior, the green specs
// pin what is already well-defined (parse errors are NOT swallowed).

describe('failure', () => {

  describe('loadDocTypesFromString()', () => {

    it('malformed toml; parse error propagates (throws; not swallowed)', () => {
      assert.throws(() => loadDocTypesFromString('[entry\ncolor=', '.toml'));
    });

    it('malformed yaml; parse error propagates (throws; not swallowed)', () => {
      assert.throws(() => loadDocTypesFromString('entry:\n  color: "unclosed\n bad', '.yaml'));
    });

    it('empty content; well-defined empty result', () => {
      const data: DocTypeData = loadDocTypesFromString('', '.toml');
      assert.deepStrictEqual(data, { resAttr: false });
    });

    it('unknown extension; well-defined empty result', () => {
      const data: DocTypeData = loadDocTypesFromString('[entry]', '.json');
      assert.deepStrictEqual(data, { resAttr: false });
    });

  });

  describe('loadAttrTypesFromString()', () => {

    it('malformed toml; parse error propagates (throws; not swallowed)', () => {
      assert.throws(() => loadAttrTypesFromString('[hypernym\nsync=', '.toml'));
    });

    it('malformed yaml; parse error propagates (throws; not swallowed)', () => {
      assert.throws(() => loadAttrTypesFromString('hypernym:\n  sync: "unclosed\n bad', '.yaml'));
    });

    it('unknown extension; well-defined empty result', () => {
      const data: AttrTypeData = loadAttrTypesFromString('[hypernym]', '.json');
      assert.deepStrictEqual(data, {});
    });

  });

  describe('loadDocTypes() (fs)', () => {

    let tmpDir: string;

    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'almanac-failure-'));
    });

    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('readable file; malformed toml; parse error propagates (fs catch does not swallow parse errors)', () => {
      const filePath: string = path.join(tmpDir, 't.doc.toml');
      fs.writeFileSync(filePath, '[entry\ncolor=');
      assert.throws(() => loadDocTypes(filePath));
    });

    it('readable file; malformed yaml; parse error propagates (fs catch does not swallow parse errors)', () => {
      const filePath: string = path.join(tmpDir, 't.doc.yaml');
      fs.writeFileSync(filePath, 'entry:\n  color: "unclosed\n bad');
      assert.throws(() => loadDocTypes(filePath));
    });

    // masked site: load-fs.ts ~18 — readFileSync catch → `{ resAttr: false }`;
    // an unreadable ontology is indistinguishable from an empty one.
    // desired shape (release-pass § 4): `{ data, errors: CheckMessage[] }`.
    it('load-fs; loadDocTypes; unreadable file; returns errors[] with fs error detail (not bare { resAttr: false })');

  });

  describe('loadAttrTypes() (fs)', () => {

    let tmpDir: string;

    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'almanac-failure-'));
    });

    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('readable file; malformed toml; parse error propagates (fs catch does not swallow parse errors)', () => {
      const filePath: string = path.join(tmpDir, 't.attr.toml');
      fs.writeFileSync(filePath, '[hypernym\nsync=');
      assert.throws(() => loadAttrTypes(filePath));
    });

    // masked site: load-fs.ts ~33 — readFileSync catch → `{}`;
    // an unreadable attrtype file is indistinguishable from an empty one.
    // desired shape (release-pass § 4): `{ data, errors: CheckMessage[] }`.
    it('load-fs; loadAttrTypes; unreadable file; returns errors[] with fs error detail (not bare {})');

  });

});

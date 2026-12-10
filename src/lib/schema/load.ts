/** manifest parsing: doctype / attrtype definitions from TOML or YAML strings */

import toml from '@iarna/toml';
import * as yaml from 'js-yaml';

import type { DocOpts, DocOptsIndex, DocTypeData, AttrTypeData } from '../types';


function subtreeHasTruthyAttr(node: unknown): boolean {
  if (node === null || typeof node !== 'object' || Array.isArray(node)) {
    return false;
  }
  const o: Record<string, unknown> = node as Record<string, unknown>;
  if (o.attr) {
    return true;
  }
  for (const v of Object.values(o)) {
    if (subtreeHasTruthyAttr(v)) {
      return true;
    }
  }
  return false;
}

function finalizeDocTypeData(raw: Record<string, unknown>): DocTypeData {
  const result: DocTypeData = {};
  const types: DocOptsIndex = {};
  for (const [key, val] of Object.entries(raw)) {
    // every object section is a doctype; non-object top-level keys are ignored
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const opts: DocOpts = val as DocOpts;
      // `emoji` → `icon` legacy alias (no warning; silently accepted)
      // The field holds the doctype's display symbol; renamed since it will
      // eventually hold custom svg icons, not just emoji. `icon` wins when
      // both are present; a lone `emoji` still populates `icon`.
      if (opts.emoji !== undefined && opts.icon === undefined) {
        opts.icon = opts.emoji;
      }
      types[key] = opts;
    }
  }
  if (Object.keys(types).length > 0) {
    result.types = types;
  }
  let uses: boolean = false;
  if (result.types) {
    for (const val of Object.values(result.types)) {
      if (subtreeHasTruthyAttr(val)) {
        uses = true;
        break;
      }
    }
  }
  result.resAttr = uses;
  return result;
}

// doc types

/**
 * parse a doctype manifest string by `ext` (`.toml`, `.yaml`, `.yml`; any other gives no
 * doctypes); no filesystem dependency, so safe for browser/bundled environments
 *
 * @throws TomlError or YAMLException when `content` does not parse
 */
export function loadDocTypesFromString(ext: string, content: string): DocTypeData {
  return parseDocTypeString(ext, content);
}

function parseDocTypeString(ext: string, content: string): DocTypeData {
  if (ext === '.toml') {
    const data: any = toml.parse(content);
    if (data !== undefined && data !== null) {
      return finalizeDocTypeData(data as Record<string, unknown>);
    }
  }
  if (ext === '.yaml' || ext === '.yml') {
    const data: any = yaml.load(content);
    if (data !== undefined && data !== null) {
      return finalizeDocTypeData(data as Record<string, unknown>);
    }
  }
  return finalizeDocTypeData({});
}

// rel types

/**
 * parse an attrtype manifest string by `ext` (`.toml`, `.yaml`, `.yml`; any other gives `{}`);
 * no filesystem dependency, so safe for browser/bundled environments
 *
 * @throws TomlError or YAMLException when `content` does not parse
 */
export function loadAttrTypesFromString(ext: string, content: string): AttrTypeData {
  return parseAttrTypeString(ext, content);
}

function parseAttrTypeString(ext: string, content: string): AttrTypeData {
  if (ext === '.toml') {
    const data: any = toml.parse(content);
    if (data !== undefined && data !== null) { return data as AttrTypeData; }
  }
  if (ext === '.yaml' || ext === '.yml') {
    const data: any = yaml.load(content);
    // only a map is attrtypes; a scalar or a list is the empty map
    if (data && typeof data === 'object' && !Array.isArray(data)) { return data as AttrTypeData; }
  }
  return {};
}

/** manifest parsing: doctype / attrtype definitions from TOML or YAML strings */

import toml from '@iarna/toml';
import * as yaml from 'js-yaml';

import type { CheckMessage, DocOpts, DocOptsIndex, DocTypeData, AttrTypeData } from '../types';


/** a doctype section kept to the keys DocOpts declares, with a warning per key it dropped */
interface KeptSection {
  opts: DocOpts;
  warnings: CheckMessage[];
}

/** the keys a doctype takes: every DocOpts field, which the type holds this map to */
const DOCTYPE_KEYS: Record<keyof DocOpts, true> = {
  path: true,
  attr: true,
  prefix: true,
  suffix: true,
  stem: true,
  color: true,
  template: true,
  icon: true,
  emoji: true,
  root: true,
  attrs: true,
  pin: true,
};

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

/** a doctype section's keys DocOpts declares, as written; each other key is one warning */
function keepDeclared(doctype: string, section: Record<string, unknown>): KeptSection {
  const opts: Record<string, unknown> = {};
  const warnings: CheckMessage[] = [];
  for (const [key, val] of Object.entries(section)) {
    if (Object.prototype.hasOwnProperty.call(DOCTYPE_KEYS, key)) {
      opts[key] = val;
    } else {
      warnings.push({
        rule: 'doctype-key',
        message: `doctype ${JSON.stringify(doctype)} drops key ${JSON.stringify(key)}, `
               + 'which a doctype does not take',
      });
    }
  }
  return { opts: opts as DocOpts, warnings };
}

function finalizeDocTypeData(raw: Record<string, unknown>): DocTypeData {
  const result: DocTypeData = {};
  const types: DocOptsIndex = {};
  const warnings: CheckMessage[] = [];
  let uses: boolean = false;
  for (const [key, val] of Object.entries(raw)) {
    // every object section is a doctype; non-object top-level keys are ignored
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const section: Record<string, unknown> = val as Record<string, unknown>;
      // `emoji` → `icon` legacy alias (no warning; silently accepted)
      // The field holds the doctype's display symbol; renamed since it will
      // eventually hold custom svg icons, not just emoji. `icon` wins when
      // both are present; a lone `emoji` still populates `icon`.
      if (section.emoji !== undefined && section.icon === undefined) {
        section.icon = section.emoji;
      }
      const kept: KeptSection = keepDeclared(key, section);
      types[key] = kept.opts;
      warnings.push(...kept.warnings);
      // resAttr reads the section as written, a dropped nested table included
      if (subtreeHasTruthyAttr(section)) {
        uses = true;
      }
    }
  }
  if (Object.keys(types).length > 0) {
    result.types = types;
  }
  result.resAttr = uses;
  if (warnings.length > 0) {
    result.warnings = warnings;
  }
  return result;
}

// doc types

/**
 * parse a doctype manifest string by `ext` (`.toml`, `.yaml`, `.yml`; any other gives no
 * doctypes); no filesystem dependency, so safe for browser/bundled environments; a doctype keeps
 * the keys DocOpts declares, and each other key is dropped and reported in `warnings`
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

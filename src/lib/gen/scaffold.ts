/** note scaffolding: a new note's filename, attr block and body from DocOpts (+ a template) */

import * as yaml from 'js-yaml';

import * as caml from '@wikibonsai/caml';
import type * as trug from '@wikibonsai/trug-config';
import * as twine from '@wikibonsai/twine-utils';

import { dumpAttrs } from '../attr/dump';
import type { AttrValue, CamlFormat } from '../attr/dump';
import { splitAttrs } from '../attr/split';
import { frontmatterYaml } from '../attr/yaml';
import { addAffixes } from '../ontology/affix';
import { filenameCharFaults } from '../ontology/filename';
import { fillPlaceholderData } from './placeholder';
import type { DocOpts, IdFormat, PlaceholderData } from '../types';


/** scaffold's output: the new note's filename and parts; it writes no file */
export interface ScaffoldResult {
  /** base name with prefix/suffix applied + placeholders filled */
  filename: string;
  /** resolved attr keys (schema + template + given), auto fields stamped */
  attrs: Record<string, AttrValue>;
  /** template body with any leading attr block STRIPPED */
  body: string;
  /** the attr block and a blank line (when there are attrs), then the body */
  content: string;
}

/** scaffold's optional inputs: placeholder data, template, title, and attr block settings */
export interface ScaffoldOpts {
  /** `{ id, date }` used to fill filename placeholders + the `id` attr */
  placeholder?: PlaceholderData;
  /** the id row's settings a `:id` affix matches by (resolveIdFormat); absent, the default */
  idFormat?: IdFormat;
  /** a template string; its opening yaml or caml attr block merges in */
  templateBody?: string;
  /** the `title` attr value (verbatim); absent, `name` un-slugified */
  title?: string;
  /**
   * `id` ALWAYS in the block, BLANK unless placeholder.id, placed after `title` when present;
   * the write layer stamps the durable id in place
   */
  ensureId?: boolean;
  /** `caml` (default) writes a `: key :: value` attrbox; `yaml` a leading `---` frontmatter */
  engine?: trug.AttrEngine;
  /**
   * the vault's CAML style, written through @wikibonsai/caml's dump; absent writes the simple
   * unaligned hand-format; ignored under `engine: 'yaml'`
   */
  camlFormat?: CamlFormat;
  /**
   * caller attrs, merged last in input order: a given value wins, new keys append, a repeated
   * key becomes a list; `id` is stamped at write time, so it throws
   */
  attrs?: [string, string][];
}

/** a template's opening attr block, read in order, and the body below it */
interface TemplateSplit {
  attrs: [string, AttrValue][];
  body: string;
}

/** one frontmatter value as an attr value; FAILSAFE_SCHEMA leaves every scalar as its text */
function frontmatterAttrValue(key: string, value: unknown): AttrValue {
  if (value === null) { return ''; }                                // a bare `key:`
  if (typeof value === 'string') { return value; }
  if (Array.isArray(value)
   && value.every((item: unknown): item is string => typeof item === 'string')) {
    return value;
  }
  throw new Error(`scaffold: the template attr "${key}" is not a value or a list of values`);
}

/** the ordered attrs of a template's yaml frontmatter block, each value as written */
function frontmatterAttrs(fm: twine.FrontmatterMatch): [string, AttrValue][] {
  if (fm.fence !== 'closed') { return []; }
  let data: unknown;
  try {
    data = yaml.load(frontmatterYaml(fm), { schema: yaml.FAILSAFE_SCHEMA });
  } catch (e: unknown) {
    throw new Error(`scaffold: the template frontmatter is not valid YAML: ${String(e)}`);
  }
  if (data === null || data === undefined) { return []; }           // an empty block
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('scaffold: the template frontmatter is not a key map');
  }
  const attrs: [string, AttrValue][] = [];
  for (const [key, value] of Object.entries(data)) {
    attrs.push([key, frontmatterAttrValue(key, value)]);
  }
  return attrs;
}

/** the ordered attrs of a caml attr block, each value as written: several values make a list */
function camlAttrs(block: string): [string, AttrValue][] {
  const res: caml.CamlScanResult[] = caml.scan(block);
  // caml.scan returns block scalars first; the key offsets give document order
  res.sort((a: caml.CamlScanResult, b: caml.CamlScanResult): number => a.key.start - b.key.start);
  const attrs: [string, AttrValue][] = [];
  for (const attr of res) {
    const texts: string[] = attr.vals.map((val: caml.CamlScanResVal): string => val.val.text);
    attrs.push([attr.key.text, (texts.length > 1) ? texts : texts[0]]);
  }
  return attrs;
}

/**
 * split a template's opening attr block (splitAttrs' prefix: yaml frontmatter, then caml attrs)
 * from its body, reading the block's attrs in order
 */
function splitTemplateAttrs(template: string): TemplateSplit {
  const { prefix, body }: { prefix: string; body: string } = splitAttrs(template);
  // the frontmatter block opens the prefix; the caml attrs follow it (`end` is 0 with no block)
  const fm: twine.FrontmatterMatch = twine.getFrontmatter(prefix);
  return {
    attrs: [...frontmatterAttrs(fm), ...camlAttrs(prefix.substring(fm.end))],
    body,
  };
}

/**
 * generate a new note's skeleton from a doctype's `DocOpts`; writes no file and consults no
 * inheritance: pass the effective (inherited) list in `docOpts.attrs` (see `actualAttrs`)
 *
 * `name` is the new note's base name, caller-normalized
 *
 * @throws Error when the doctype's prefix, suffix or stem holds a character a filename can't
 * (filenameCharFaults), `scaffoldOpts.attrs` gives `id`, the template frontmatter is malformed,
 * or `scaffoldOpts.placeholder.date` is an invalid date
 */
export function scaffold(
  docOpts: DocOpts,
  name: string,
  scaffoldOpts: ScaffoldOpts = {},
): ScaffoldResult {
  // a doctype whose filename text is not a filename is bad config: no filename is built from it
  const faults: string[] = filenameCharFaults(docOpts);
  if (faults.length > 0) {
    throw new Error(`scaffold: ${faults[0]}`);
  }
  const placeholder: PlaceholderData = scaffoldOpts.placeholder ?? {};
  const { templateBody, title }: ScaffoldOpts = scaffoldOpts;
  const filename: string = fillPlaceholderData(
    addAffixes(name, docOpts.prefix, docOpts.suffix, scaffoldOpts.idFormat),
    placeholder,
  );
  const keys: string[] = docOpts.attrs === undefined
                       ? []
                       : (Array.isArray(docOpts.attrs) ? docOpts.attrs : [docOpts.attrs]);
  const attrs: Record<string, AttrValue> = {};
  for (const key of keys) {
    if (key === 'title') {
      attrs[key] = title ?? unslugify(name);
    } else if (key === 'id') {
      attrs[key] = placeholder.id ?? '';
    } else {
      // everything else blank (discoverable)
      attrs[key] = '';
    }
  }
  // id-presence policy: id in the block regardless of schema, after title
  if (scaffoldOpts.ensureId && !('id' in attrs)) {
    const entries: [string, AttrValue][] = Object.entries(attrs);
    const at: number = entries.length > 0 && entries[0][0] === 'title' ? 1 : 0;
    entries.splice(at, 0, ['id', placeholder.id ?? '']);
    for (const key of Object.keys(attrs)) { delete attrs[key]; }
    for (const [key, value] of entries) { attrs[key] = value; }
  }
  // template-attr resolution: leading attr block → merge, strip from body
  const split: TemplateSplit = splitTemplateAttrs(templateBody ?? '');
  for (const [key, value] of split.attrs) {
    if (key === 'id') { continue; }                   // scaffold-owned
    if (!(key in attrs)) {
      attrs[key] = value; // template-only key appends
    } else if (value !== '') {
      attrs[key] = value; // explicit value wins
    }
  }
  // caller attrs: the first occurrence of a key sets it, each repeat extends a list
  const given: Set<string> = new Set<string>();
  for (const [key, value] of scaffoldOpts.attrs ?? []) {
    if (key === 'id') {
      throw new Error('scaffold: "id" is stamped at write time and can\'t be given');
    }
    if (!given.has(key)) {
      given.add(key);
      attrs[key] = value;
    } else {
      const prev: AttrValue = attrs[key];
      attrs[key] = Array.isArray(prev) ? [...prev, value] : [prev, value];
    }
  }
  const body: string = split.body;
  // content: the attr block, a blank line, then the body
  const attrBlock: string = dumpAttrs(attrs, {
    engine: scaffoldOpts.engine,
    camlFormat: scaffoldOpts.camlFormat,
  });
  const content: string = attrBlock ? (attrBlock + '\n\n' + body) : body;
  return { filename, attrs, body, content };
}

/** turn a slugified base name back into a human title (hyphens → spaces) */
function unslugify(name: string): string {
  return name.replace(/-/g, ' ');
}

/** attr loading: a doc's attrs read from both engines, CAML attr lines and YAML frontmatter */

import * as yaml from 'js-yaml';

import * as caml from '@wikibonsai/caml';
import type * as trug from '@wikibonsai/trug-config';
import * as twine from '@wikibonsai/twine-utils';

import { frontmatterYaml, stripFrontmatter } from './yaml';


/** one engine's load failure as data: the engine whose plane degraded to empty, and its message */
export interface AttrLoadError {
  engine: trug.AttrEngine;
  message: string;
}

/** loadAttrs' result; the raw `caml`/`yaml` planes are for callers that need one syntax */
export interface AttrLoadPayload {
  /** both engines' attrs; CAML wins a key held in both */
  data: Record<string, unknown>;
  /** the text without its attrs */
  content: string;
  caml: Record<string, unknown>;
  /** the frontmatter's attrs; only a top-level YAML map yields any */
  yaml: Record<string, unknown>;
  /**
   * each engine whose block yields no attrs: a parse failure, an opening fence no line closes, or
   * a yaml list; empty when both planes load clean
   */
  errors: AttrLoadError[];
}

/** the yaml error for a note whose line 1 opens a frontmatter block that no later fence closes */
const UNCLOSED_FENCE: string =
  'line 1 opens a yaml block with "---" that never closes, so the note reads it as text';
/** the yaml error for a closed block whose yaml is a list; attrs are a map */
const LIST_BLOCK: string = 'the frontmatter is a list, not `key: value` attrs';

/**
 * load a doc's attrs from BOTH engines, caml-first whatever the configured engine; never throws:
 * a malformed block, or a frontmatter that is a yaml list, degrades THAT plane to empty and its
 * failure lands on `errors`
 *
 * `content` drops the CAML attrs caml.load removes and a closed YAML frontmatter block with the
 * line breaks below it; a frontmatter block is what twine's getFrontmatter reads: an opening fence
 * no line closes is text (`errors` says so), and a closed block whose yaml is one scalar is
 * markdown, so both stay in `content`
 */
export function loadAttrs(content: string): AttrLoadPayload {
  const errors: AttrLoadError[] = [];
  let camlData: Record<string, unknown> = {};
  let rest: string = content;
  try {
    const payload: caml.CamlLoadPayload = caml.load(content);
    camlData = payload.data as Record<string, unknown>;
    rest = payload.content;
  } catch (e: unknown) {
    // errors-as-data: a malformed CAML block degrades to no caml attrs
    errors.push({ engine: 'caml', message: e instanceof Error ? e.message : String(e) });
  }
  let yamlData: Record<string, unknown> = {};
  try {
    rest = stripFrontmatter(rest);
    const fm: twine.FrontmatterMatch = twine.getFrontmatter(content);
    if (fm.fence === 'unclosed') {
      errors.push({ engine: 'yaml', message: UNCLOSED_FENCE });
    } else if (fm.fence === 'closed') {
      const parsed: unknown = yaml.load(frontmatterYaml(fm));
      if (Array.isArray(parsed)) {
        errors.push({ engine: 'yaml', message: LIST_BLOCK });
      } else if (parsed && typeof parsed === 'object') {
        yamlData = parsed as Record<string, unknown>;
      }
    }
  } catch (e: unknown) {
    // errors-as-data: a malformed YAML block degrades to no yaml attrs
    errors.push({ engine: 'yaml', message: e instanceof Error ? e.message : String(e) });
  }
  const data: Record<string, unknown> = { ...yamlData, ...camlData };
  return { data, content: rest, caml: camlData, yaml: yamlData, errors };
}

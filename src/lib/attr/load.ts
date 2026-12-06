import * as yaml from 'js-yaml';

import * as caml from '@wikibonsai/caml';
import type * as trug from '@wikibonsai/trug-config';

import { frontmatterText, stripFrontmatter } from './yaml';


/** One engine's load failure, surfaced as data: the engine whose plane degraded to empty
 *  and the parser's original message. */
export interface AttrLoadError {
  engine: trug.AttrEngine;
  message: string;
}

/** loadAttrs' result. `data` reads both engines, and CAML wins a key held in both. `content`
 *  is the text without its attrs. The raw `caml`/`yaml` planes are for callers that need one
 *  syntax specifically. `errors` carries each engine whose parse failed (empty when both
 *  planes load clean). */
export interface AttrLoadPayload {
  data: Record<string, unknown>;
  content: string;
  caml: Record<string, unknown>;
  yaml: Record<string, unknown>;
  errors: AttrLoadError[];
}

/**
 * Load a doc's attrs from BOTH engines (see README loadAttrs()). Never throws: a malformed
 * CAML or YAML block degrades THAT plane to empty and the failure is kept as data on `errors`
 * (engine + original message). Only a top-level YAML map yields attrs (bare lists/scalars are
 * not attr data). `content` drops the CAML attrs caml.load removes and a closed YAML
 * frontmatter block with the line breaks below it. Resolution is caml-first: the configured
 * engine does NOT influence load precedence.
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
    const inner: string | null = frontmatterText(content);
    if (inner !== null) {
      const parsed: unknown = yaml.load(inner);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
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

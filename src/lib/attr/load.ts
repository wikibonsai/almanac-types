import * as yaml from 'js-yaml';

import * as caml from '@wikibonsai/caml';
import type * as trug from '@wikibonsai/trug-config';

import { frontmatterText, stripFrontmatter } from './yaml';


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
  /** each engine whose parse failed; empty when both planes load clean */
  errors: AttrLoadError[];
}

/**
 * load a doc's attrs from BOTH engines, caml-first whatever the configured engine; never throws:
 * a malformed block degrades THAT plane to empty and its failure lands on `errors`
 *
 * `content` drops the CAML attrs caml.load removes and a closed YAML frontmatter block with the
 * line breaks below it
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

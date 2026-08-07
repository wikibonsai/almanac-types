import { addAffixes } from './affix';
import { fillPlaceholderData } from './placeholder';
import type { DocOpts, PlaceholderData } from './types';


export interface ScaffoldResult {
  filename: string;              // base name with prefix/suffix applied + placeholders filled
  attrs: Record<string, string>; // schema attr keys (docOpts.attrs), auto fields stamped
  content: string;               // CAML attr block + template body
}

/**
 * Generate a new note's skeleton from a doctype's `DocOpts` — content-*generation*
 * only; file-*writing* is the caller's job (mirrors the init split). Attr keys come
 * from `docOpts.attrs` (the schema), NOT from parsing a template file: templates are
 * body-only (per "attrs are schema, templates are body"). Auto-fills `title` (from the
 * name) and `id` (from the placeholder); every other key is left blank so it stays
 * discoverable. No `type_tree`/inheritance is consulted — a single doctype's `DocOpts`.
 *
 * @param docOpts     - the resolved doctype's config
 * @param name        - the new note's base name (caller-normalized)
 * @param placeholder - `{ id, date }` used to fill filename placeholders + the `id` attr
 * @param templateBody - optional body-only template string, appended after the attrs
 * @param title       - optional explicit `title` attr value (verbatim). When omitted,
 *                      the title is derived by un-slugifying `name`. The caller owns
 *                      title *formatting* (Title Case / kebab / …) — a config concern —
 *                      so it can pass the value it wants preserved.
 */
export function scaffold(
  docOpts: DocOpts,
  name: string,
  placeholder: PlaceholderData = {},
  templateBody?: string,
  title?: string,
): ScaffoldResult {
  // filename: apply the doctype's prefix/suffix, then fill any :id/:date placeholders.
  const filename: string = fillPlaceholderData(
    addAffixes(name, docOpts.prefix, docOpts.suffix),
    placeholder,
  );
  // attr keys come from the doctype schema (string | string[] | undefined).
  const keys: string[] = docOpts.attrs === undefined
    ? []
    : (Array.isArray(docOpts.attrs) ? docOpts.attrs : [docOpts.attrs]);
  const attrs: Record<string, string> = {};
  for (const key of keys) {
    if (key === 'title') {
      attrs[key] = title ?? unslugify(name);
    } else if (key === 'id') {
      attrs[key] = placeholder.id ?? '';
    } else {
      // everything else blank (discoverable) — the app/scan stamps durable fields
      // (id, ctime/mtime) on write; deeper auto-stamping is deferred.
      attrs[key] = '';
    }
  }
  // content: CAML attr block, a blank line, then the template body.
  const attrBlock: string = keys
    .map((key: string): string => (': ' + key + ' :: ' + attrs[key]).trimEnd())
    .join('\n');
  const body: string = templateBody ?? '';
  const content: string = attrBlock ? (attrBlock + '\n\n' + body) : body;
  return { filename, attrs, content };
}

/** turn a slugified base name back into a human title (hyphens → spaces). */
function unslugify(name: string): string {
  return name.replace(/-/g, ' ');
}

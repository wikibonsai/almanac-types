# almanac-types

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![NPM package](https://img.shields.io/npm/v/@wikibonsai/almanac-types)](https://npmjs.org/package/@wikibonsai/almanac-types)

`almanac-types` is a type system that reads doctypes (`t.doc.toml`) and attrtypes (`t.attr.toml`) with tree information ([`semtree`](https://github.com/wikibonsai/semtree)). Supports type resolution, affixes, placeholders, and validation.

Supports both TOML and YAML formats.

📔 Check your types in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) knowledge layer.

## Install

```bash
$ npm install @wikibonsai/almanac-types
```

## Use

### DocType File Structure

```toml
# t.doc.toml

# type definitions (flat sections)
[index]
# icon = "🪵" ; tree.trunk
icon   = "🗄"
path   = "/tree/index/"
prefix = "i."
color  = "#F0C61F"
attrs  = []

[entry]
# icon  = "🍃"; tree.leaf
icon   = "🏷"
color  = "#31AF31"
path   = "/tree/entries/"
attrs = ['hypernym', 'hyponym', 'synonym', 'antonym']

[book]
path = "/books/"
prefix = "bk."
attrs = ['title', 'subtitle', 'author']

[daily]
prefix = ":date."
path = "/daily"
```

#### DocType Properties

- **`attr`** — whether to use metadata in doctype resolution. When set to `true`, the metadata resolution step is included for that doctype. If you omit `attr` on every doctype, frontmatter `type` is ignored for resolution entirely.
- **`attrs`** — the doctype's attr schema: array of attribute names (e.g. `['title', 'author']`; a bare string is a single name). Prefix a name with `!` to EXCLUDE an inherited attr. Template-declared attrs resolve against this schema at scaffold time — see [Attr Resolution](#attr-resolution) below.
- **`color`** — display color. Hex string, e.g. `"#FF0000"`.
- **`icon`** — display symbol. String, e.g. `"🏷"` (an emoji today, eventually custom svg). The legacy `emoji` key is still accepted as an alias; `icon` wins when both are present.
- **`template`** — template file reference (stem; the consumer resolves `<templateDir>/<templatePrefix><template>.md`). Templates are body-first, but MAY open with an attr block — it resolves against the schema instead of doubling up (see [Attr Resolution](#attr-resolution) below).
- **`root`** — root path override. String.
- **`suffix`** — filename suffix. String.
- **`path`** — directory path for this type. String, e.g. `"/books/"`.
- **`prefix`** — filename prefix. String, e.g. `"e."`, `"bk."`, or placeholder `":date."`.
- **`stem`** — filename GENERATOR for nameless creates (daily notes, zettel logs): the base name is `prefix + fill(stem) + suffix`. Literal (`"readme"`) or a placeholder pattern (`":date"`, `":zettel"`). A typed name overrides it. See Affixes / Placeholders.

#### DocType Resolution

Doctypes are resolved with the following precedence:

1. **`prefix`** — filename starts with the type's prefix
2. **`attr`** — only if `attr` is set for the doctype in `t.doc.toml`. For those types, the metadata key passed to `resolve()` (default `type`) must equal that doctype’s name.
3. **`path`** — file is in the type's directory

#### Doc kind/status defaults

Doc kind categories (default, template, media, zombie) and status categories (orphan, isolate) are config-level concerns — see [trug](https://github.com/wikibonsai/trug)'s `[doc]` section.

### AttrType File Structure

The file is a **map** — each attr name is a key, its value an inline table of props.

```toml
# t.attr.toml

antonym  = { sync = "antonym" }
author   = {}
hypernym = { sync = "hyponym", target = "entry", color = "#FF0000" }
hyponym  = { sync = "hypernym", target = "entry", color = "#FF0000" }
id       = { compute = "id", size = 21 }
synonym  = { sync = "synonym" }
title    = { case = "lower case" }
```

Keep each entry an inline table (`name = { … }`); if you expand a long one to an
`[name]` section, those sections must come *after* all inline top-level keys.

#### AttrType Properties

Each value is an `AttrType` (the `name` is the map key, so it isn't a field):

- **`sync`** — (optional) bidirectional sync partner. String. Symmetric when self-referencing (e.g. `synonym` syncs with `synonym`); asymmetric when cross-referencing (e.g. `hypernym` syncs with `hyponym` and vice versa) — editing one side auto-updates the other.
- **`compute`** — (optional) a function-name string binding this attr to a compute-function from the registry (e.g. `"created"` stamps a creation timestamp, `"id"` generates a nanoid). Params ride the row as sibling keys — see [`compute()`](#compute-1) below.
- **`case`** — (optional) how a value (e.g. the `title`) is cased. One of the `Case` set.
- **`target`** — (optional) constrains which doctype this attr can point to. String, e.g. `author` targets `person`.
- **`color`** — (optional) display color. Hex string.
- **`directional`** — (optional) whether the relation is directional. Boolean.
- **`size`** / **`alphabet`** — (optional) compute params for `compute = "id"`: nanoid length (default 21) and custom alphabet (default url-safe). The pattern generalizes: each compute-function's params are sibling keys on its row.

### Load

Load doctype and attrtype definitions from TOML or YAML manifest files. If the doctype file doesn't exist, `loadDocTypes` returns a finalized empty manifest (`{ resAttr: false }`) so you can fall back to built-in defaults.

#### `loadDocTypes()`

Returns a dictionary of doctype information.

```typescript
import type { DocTypeData } from '@wikibonsai/almanac-types';
import { loadDocTypes } from '@wikibonsai/almanac-types';

const docData: DocTypeData = loadDocTypes('./t.doc.toml');
// docData = {
//   resAttr: false,  // true if any doctype sets `attr`
//   types: {
//     entry: { path: '/bonsai/entries/', icon: '🏷', attrs: ['hypernym', 'synonym', ...] },
//     book:  { path: '/books/', prefix: 'bk.', attrs: ['title', 'author', ...] },
//     ...
//   },
// }
```

- **`resAttr`**: whether to check file metadata during the doctype resolution process (i.e. check CAML or YAML for the doctype declaration).
- **`types`**: a `DocOptsIndex` containing doctypes and their [properties](#doctype-properties).

#### `loadAttrTypes()`

Returns an array of attrtypes.

```typescript
import type { AttrTypeData } from '@wikibonsai/almanac-types';
import { loadAttrTypes } from '@wikibonsai/almanac-types';

const attrData: AttrTypeData = loadAttrTypes('./t.attr.toml');
// attrData = {   // a map: attr name -> its type
//   antonym:  { sync: 'antonym' },
//   hypernym: { sync: 'hyponym', target: 'entry', color: '#FF0000' },
//   id:       { compute: 'id' },
//   title:    { case: 'lower case' },
//   ...
// }
```

See [attrtype properties](#attrtype-properties).

### Resolve

Resolve a filename to its doctype. Resolution follows a precedence order: `prefix` > `attr` (if set) > `path`. Returns the default type when no match is found.

#### `resolve()`

```typescript
import { resolve } from '@wikibonsai/almanac-types';
import type { DocOptsIndex } from '@wikibonsai/almanac-types';

const typeOpts: DocOptsIndex = docData.types;
const type: string = resolve(typeOpts, 'e.my-entry');
// type = 'entry'  (matched prefix 'e.')
```

### Checks

Validates doctype and attrtype data for internal consistency. Returns a `CheckResult` with `warnings` (suspicious but not broken) and `errors` (broken invariants).

| Skip name | Level | Description |
|-----------|-------|-------------|
| `sync-pairs` | error | Sync targets must exist and sync back reciprocally |
| `doctype-attrs` | warning | Attrs in doctype definitions should exist in attrtype types |

#### `check()`

```typescript
import { check } from '@wikibonsai/almanac-types';
import type { CheckResult } from '@wikibonsai/almanac-types';

const result: CheckResult = check(docData, relData);
// result = {
//   errors:   [{ rule: 'sync-pair-missing', message: '"foo" syncs to "bar" but "bar" does not exist' }],
//   warnings: [{ rule: 'attr-unknown', message: 'Doctype "book" references attr "isbn" which is not in attrtype types' }],
// }
```

Skip specific validators with the `skip` option:

```typescript
const skipped: CheckResult = check(docData, relData, { skip: ['sync-pairs'] });
// skipped = { errors: [...], warnings: [...] }  // sync-pairs errors omitted
```

### Affixes

Inspect and manipulate type prefixes and suffixes. These handle both literal strings and placeholder-based patterns (like `:date.`).

#### Stem (generated names)

When a note is created with no typed name, its base name comes from the doctype's **`stem`** (a `DocOpts` field) — the generated-filename model is:

```
filename = prefix + fill(stem) + suffix
```

`fill` resolves the stem's placeholder tokens (`:date`, `:zettel`, …) via [`fillPlaceholderData`](#fillplaceholderdata) below; a literal stem (`stem = "readme"`) is used verbatim. So `[daily-note]` with `stem = ":date"` yields `2026-09-03`, and `[log]` with `prefix = "log."` + `stem = ":zettel"` yields `log.20260903093015`. A **typed name always wins** — the stem only fires for nameless creates (daily notes, zettel logs). Almanac supplies the pieces (`prefixes`/`suffixes`, `fillPlaceholderData`); the consumer assembles the name.

#### `prefixes()` / `suffixes()`

```typescript
import { prefixes, suffixes } from '@wikibonsai/almanac-types';

const allPrefixes: string[] = prefixes(typeOpts);
// allPrefixes = ['i.', 'e.', 'bk.', 'p.']
const allSuffixes: string[] = suffixes(typeOpts);
// allSuffixes = []
```

#### `hasAffix()`

```typescript
import { hasAffix } from '@wikibonsai/almanac-types';

const [unfixed, affixed]: [string, string] = hasAffix(typeOpts, 'e.my-entry');
// unfixed = 'my-entry', affixed = 'e.'
```

#### `addAffixes()` / `stripAffixes()`

```typescript
import { addAffixes, stripAffixes } from '@wikibonsai/almanac-types';

const withPrefix: string = addAffixes('my-entry', 'e.', undefined);
// withPrefix = 'e.my-entry'
const stripped: string = stripAffixes('e.my-entry', 'e.', undefined);
// stripped = 'my-entry'
```

### Placeholders

Prefix and suffix strings can contain placeholders that are filled at runtime or matched via regex:

| Placeholder | Description         | Example Output   |
|-------------|---------------------|------------------|
| `:id`       | Generated ID        | `abc123`         |
| `:zettel`   | Zettelkasten timestamp (14-digit) | `20240115090305` |
| `:date`     | ISO date            | `2024-01-15`     |
| `:year`     | 4-digit year        | `2024`           |
| `:month`    | 2-digit month       | `01`             |
| `:day`      | 2-digit day         | `15`             |
| `:hour`     | 2-digit hour        | `09`             |
| `:minute`   | 2-digit minute      | `05`             |
| `:second`   | 2-digit second      | `07`             |

The classic 12-digit zettelkasten id (`YYYYMMDDHHmm`) is composable from the date vocab: `:year:month:day:hour:minute`.

#### `fillPlaceholderData()`

```typescript
import { fillPlaceholderData } from '@wikibonsai/almanac-types';

const filled: string = fillPlaceholderData(':date.daily', {
  date: new Date(2024, 0, 15),
});
// filled = '2024-01-15.daily'
```

#### `fillPlaceholderBody()`

Body-side fill: `:title` plus the date vocab, **globally** (headings and repeated tokens all fill; filenames use `fillPlaceholderData`, which replaces only the first occurrence). `:id` is never filled — the durable id is stamped at write-time, into the attr block only.

```typescript
import { fillPlaceholderBody } from '@wikibonsai/almanac-types';

const filled: string = fillPlaceholderBody('# :title\n\n:date', 'My Note', new Date(2024, 0, 15));
// filled = '# My Note\n\n2024-01-15'
```

#### `convertPlaceholderToRegex()`

```typescript
import { convertPlaceholderToRegex } from '@wikibonsai/almanac-types';

const regex: RegExp = convertPlaceholderToRegex(':date.', 'prefix');
// regex = /^\d{4}-\d{2}-\d{2}\./
```

### Compute

#### `compute()`

The compute-fn **registry**: dispatches a `compute` name (from a `t.attr.toml` row) to its value function. This is what consumers drive instead of hand-wiring per-attr calls — the schema decides *which* attrs are computed; the caller decides *when* (create / save / view hooks stay consumer-side, as does writing the value into content).

```typescript
import { compute } from '@wikibonsai/almanac-types';
import type { ComputeContext, ComputeOpts } from '@wikibonsai/almanac-types';

compute('created', { date: new Date() });        // '2026-09-15 10:04:05 -04:00'
compute('id', {});                               // 'V1StGXR8_Z5jdHi6B-myT'  (21-char nanoid)
compute('id', {}, { size: 8, alphabet: 'abc' }); // 'abcbacab'               (row params steer)
compute('created', {});                          // undefined — no ctx.date (almanac never reads the clock)
compute('nope', {});                             // undefined — unknown name; caller skips the attr
```

- **`name`** — the row's `compute` string. Registered: `id` (generative, write-once) · `created` / `modified` / `viewed` / `published` (→ `formatTimestamp(ctx.date)`). `open` is identity-index kind (no stampable value) and unregistered.
- **`ctx`** — `ComputeContext`: runtime inputs the *caller* supplies (`date` for the timestamp computes; absent → `undefined`, for determinism).
- **`opts`** — `ComputeOpts` (`{ size?, alphabet? }`): the per-attr compute params. All-optional, so an `AttrType` **row is directly assignable** — pass the row straight through and its sibling keys (`id = { compute = "id", size = 8 }`) steer the function.

#### `CREATE_COMPUTES`

The create-hook set — the computes whose value seeds at file **creation**, sharing one birth instant (`created` = `modified` = `viewed` at birth): `['created', 'modified', 'viewed']`. `published` is excluded (publishing is its own event); `id` seeds at create too but through the consumer's durable-id channel. Consumers gate their create-time stamping on this set so app + cli can't drift.

#### Value functions

The pure implementations the registry binds to: `generateId` (nanoid), `formatDateTime`, `applyCase`/`formatTitle`, and `formatTimestamp` — the canonical caml timestamp the computed timestamp attrs (ctime/mtime/vtime) stamp:

```typescript
import { formatTimestamp } from '@wikibonsai/almanac-types';

formatTimestamp(new Date());  // '2026-09-03 10:04:05 -04:00'  (YYYY-MM-DD HH:mm:ss ±HH:MM)
```

Attr-line WRITING is not almanac's job — [caml-mkdn](https://github.com/wikibonsai/caml-mkdn)'s `update()` (with `ifEmpty` for write-once seeding) rewrites the document text; almanac supplies the values.

### Templates

#### `isTemplate()`

The "mention, not use" gate: template files (`<templateDir>/<templatePrefix><name>.md`) LOOK like live vault content, but their attr lines and `:placeholder` tokens are quoted material for notes yet to be created — computed-attr behaviors (id/timestamp stamping, title sync-on-rename) must skip them. Requires dir AND prefix AND `.md`; the dir matches whole path segments.

```typescript
import { isTemplate } from '@wikibonsai/almanac-types';

isTemplate('/vault/template/t.book.md', '/template/', 't.');  // true
isTemplate('/vault/template/README.md', '/template/', 't.');  // false (no prefix)
```

### Scaffold

#### `scaffold()`

Generate a new note's skeleton from a doctype's `DocOpts` — content-*generation* only; file-*writing* is the caller's job.

```typescript
import { scaffold } from '@wikibonsai/almanac-types';

const res = scaffold(
  { path: '/books/', prefix: 'bk.', attrs: ['title', 'author'] },  // DocOpts (pass the EFFECTIVE attrs — see actualAttrs)
  'deep-work',                                                     // base name
  { id: 'abc123', date: new Date() },                              // placeholder data
  ': author :: TODO\n\n# :title\n',                               // optional template (body may open with an attr block)
  'Deep Work',                                                     // optional explicit title
  { ensureId: true, camlFormat: { format: 'pretty', prefix: true } },
);
// res.filename = 'bk.deep-work'
// res.attrs    = { title: 'Deep Work', id: 'abc123', author: 'TODO' }
// res.body     = '# :title\n'   (template attr block STRIPPED)
// res.content  = ': title  :: Deep Work\n: id     :: abc123\n: author :: TODO\n\n# :title\n'
```

`ScaffoldOpts`:

- **`ensureId`** — `id` is ALWAYS in the block (blank unless `placeholder.id`), after `title` when present; the write layer stamps the durable id in place.
- **`camlFormat`** — serialize `content`'s attr block through [caml-mkdn](https://github.com/wikibonsai/caml-mkdn)'s `dump` in the vault's `caml_space` / `caml_prefix` style. Absent → a simple unaligned hand-format.

#### Attr Resolution

A generated note's attrs resolve across three layers and the result always carries exactly **one** attrbox:

1. **Inherited schema** — the doctype's ancestors in the type projection (`actualAttrs` with a `project()` chain): root-most first, first occurrence wins position, no duplicates, `!attr` anywhere in the chain excludes that attr globally.
2. **Own schema** — the doctype's `attrs` list appends after the inherited set (`actualAttrs` output = layers 1+2, passed as `docOpts.attrs`).
3. **Template attr block** — a template may OPEN with caml attr lines (`splitTemplateAttrs`); they resolve against the schema: template-only keys append (template order), a **non-blank** template value overrides the scaffold default, a blank one is a no-op (the auto-filled `title` survives). `id` is scaffold-owned — a template id value is ignored — and the block is stripped from the body.

Value precedence, lowest → highest: scaffold defaults (blank keys, auto `title`, `placeholder.id`) → non-blank template values. Attr lines past the first body line are body, not schema.

#### `splitTemplateAttrs()`

The template splitter, exported for reuse (e.g. a lint pass flagging attr-bearing templates):

```typescript
import { splitTemplateAttrs } from '@wikibonsai/almanac-types';

const { attrs, body } = splitTemplateAttrs(': tldr :: TODO\n\n# Heading\n');
// attrs = [['tldr', 'TODO']]
// body  = '# Heading\n'
```

### Mutate

Engine-transparent attr mutation: one verb set over BOTH attr engines — CAML `: key :: value` attr lines and YAML `---` frontmatter. All verbs are content-first (`(content, key, ...)`), format-preserving, and NEVER inject a key: a doc's declared attrs are the write surface (adding keys is the scaffold/schema layer's job).

Engine handling: **auto-detect from the content by default; `opts.engine` narrows to a single target.** A doc holding both yaml frontmatter and caml attrs with `{ engine: 'caml' }` only has its caml touched.

```typescript
interface MutateOpts {
  engine?: AttrEngine;   // 'caml' | 'yaml'; absent = auto-detect
  ifEmpty?: boolean;     // write-once: only fill a BLANK value
}
```

#### `getVal()`

Read a key's value — with `engine`, only that engine; otherwise caml first, yaml fallback (first defined wins). `undefined` when declared in neither (caml counts a valueless `: key ::` as undefined; yaml returns `''` for a blank `key:`).

```typescript
import { getVal } from '@wikibonsai/almanac-types';

getVal(': type :: entry\n\nbody', 'type');            // 'entry'
getVal('---\ntype: entry\n---\nbody', 'type');        // 'entry' (yaml fallback)
getVal(bothDoc, 'type', { engine: 'yaml' });          // reads ONLY the frontmatter
```

#### `setVal()`

Write a DECLARED key's value; `ifEmpty` = write-once (fill only a blank). Dispatch: `engine` if given, else whichever engine declares the key (caml checked first). `null` when declared in neither engine (or, with `ifEmpty`, already filled).

```typescript
import { setVal } from '@wikibonsai/almanac-types';

setVal(': type :: entry\n', 'type', 'note');                      // ': type :: note\n'
setVal(': ctime ::\n', 'ctime', '2026', { ifEmpty: true });       // ': ctime :: 2026\n'
setVal(': ctime :: 2020\n', 'ctime', '2026', { ifEmpty: true });  // null (preserved)
setVal('body', 'ctime', '2026');                                  // null (never injects)
```

#### `updateVal()`

Like `setVal` but writes ONLY when the value actually changes — the save-loop-safe "reflect a changed value" verb (no `ifEmpty` semantics). `null` when absent OR already equal (including byte-identical round-trips of caml-typed values like datetimes).

```typescript
import { updateVal } from '@wikibonsai/almanac-types';

updateVal(': mtime :: 2026-01-01\n', 'mtime', '2026-01-02');  // ': mtime :: 2026-01-02\n'
updateVal(': mtime :: 2026-01-01\n', 'mtime', '2026-01-01');  // null (no change)
```

#### `renameKey()`

Rename the key token, value preserved. With `engine`, only that engine; otherwise BOTH engines present. Returns content (unchanged when no match — a string, not null, mirroring caml-mkdn's `renameKey`).

```typescript
import { renameKey } from '@wikibonsai/almanac-types';

renameKey(': type :: entry\n', 'type', 'kind');   // ': kind :: entry\n'
renameKey(bothDoc, 'type', 'kind');               // renames caml AND yaml
```

#### `seedAttrIfEmpty()`

Format-preserving write-ONCE seed (create-time `ctime`/`mtime`/`vtime`): alias for `setVal(content, key, value, { ifEmpty: true })` — fills a key only when DECLARED and BLANK, in whichever engine the note uses, so a copied file / template's explicit values are never clobbered.

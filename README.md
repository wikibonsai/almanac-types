# almanac

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![NPM package](https://img.shields.io/npm/v/@wikibonsai/almanac)](https://npmjs.org/package/@wikibonsai/almanac)

`almanc` is a type system that reads doctypes (`t.doc.toml`) and attrtypes (`t.attr.toml`) with tree information ([`semtree`](https://github.com/wikibonsai/semtree)). Supports type resolution, affixes, placeholders, and validation.

Supports both TOML and YAML formats.

📔 Check your types in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) digital garden.

## Install

```bash
$ npm install @wikibonsai/almanac
```

## Use

```toml
# t.doc.toml

[doc]
path   = "/"
color  = "#31AF31"
attrs  = ['title', 'id', 'ctime', 'mtime', 'vtime']

[index]
path   = "/tree/index/"
prefix = "i."
icon   = "🗄"
# icon = "🪵" ; tree.trunk
color  = "#F0C61F"
attrs  = []

[entry]
path   = "/tree/entries/"
icon   = "🏷"
color  = "#31AF31"
# icon  = "🍃"; tree.leaf
attrs = ['hypernym', 'hyponym', 'synonym', 'antonym']
```

```toml
# t.attr.toml

ctime    = { type = "timestamp", compute = "created"                        }
id       = { type = "string",    compute = "id"                             }
mtime    = { type = "timestamp", compute = "modified"                       }
title    = { type = "string",                           case = "lower case" }
vtime    = { type = "timestamp", compute = "viewed"                         }
```

Tree information can be built from the [`semtree`](https://github.com/wikibonsai/semtree) package.

### Load

Load doctype and attrtype definitions from TOML or YAML manifest files. If the doctype file doesn't exist, `loadDocTypes` returns a finalized empty manifest (`{ usesAttrResolution: false }`) so you can fall back to built-in defaults.

#### `loadDocTypes()`

Returns a dictionary of doctype information.

```typescript
import type { DocTypeData } from 'almanac';
import { loadDocTypes } from 'almanac';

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
import type { AttrTypeData } from 'almanac';
import { loadAttrTypes } from 'almanac';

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
import { resolve } from 'almanac';
import type { DocOptsIndex } from 'almanac';

const typeOpts: DocOptsIndex = docData.types;
const type: string = resolve(typeOpts, 'e.my-entry');
// type = 'entry'  (matched prefix 'e.')
```

### Checks

Validates doctype and attrtype data for internal consistency. Returns a `CheckResult` with `errors` (broken invariants) and `warnings` (suspicious but not broken).

| Skip name | Level | Description |
|-----------|-------|-------------|
| `sync-pairs` | error | Sync targets must exist and sync back reciprocally |
| `type-tree` | warning | Tree nodes and flat sections should match; skips HTML comments |
| `doctype-attrs` | warning | Attrs in doctype definitions should exist in attrtype types |

#### `check()`

```typescript
import { check } from 'almanac';
import type { CheckResult } from 'almanac';

const result: CheckResult = check(docData, relData);
// result = {
//   errors:   [{ rule: 'sync-pairs', message: '"foo" syncs to "bar" but "bar" does not exist' }],
//   warnings: [{ rule: 'type-overrides', message: 'Named section [stale] does not match any type' }],
// }
```

Skip specific validators with the `skip` option:

```typescript
const skipped: CheckResult = check(docData, relData, { skip: ['sync-pairs'] });
// skipped = { errors: [...], warnings: [...] }  // sync-pairs errors omitted
```

### Affixes

Inspect and manipulate type prefixes and suffixes. These handle both literal strings and placeholder-based patterns (like `:date.`).

#### `prefixes()` / `suffixes()`

```typescript
import { prefixes, suffixes } from 'almanac';

const allPrefixes: string[] = prefixes(typeOpts);
// allPrefixes = ['i.', 'e.', 'bk.', 'p.']
const allSuffixes: string[] = suffixes(typeOpts);
// allSuffixes = []
```

#### `hasAffix()`

```typescript
import { hasAffix } from 'almanac';

const [unfixed, affixed]: [string, string] = hasAffix(typeOpts, 'e.my-entry');
// unfixed = 'my-entry', affixed = 'e.'
```

#### `addAffixes()` / `stripAffixes()`

```typescript
import { addAffixes, stripAffixes } from 'almanac';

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
import { fillPlaceholderData } from 'almanac';

const filled: string = fillPlaceholderData(':date.daily', {
  date: new Date(2024, 0, 15),
});
// filled = '2024-01-15.daily'
```

#### `fillPlaceholderBody()`

Body-side fill: `:title` plus the date vocab, **globally** (headings and repeated tokens all fill; filenames use `fillPlaceholderData`, which replaces only the first occurrence). `:id` is never filled — the durable id is stamped at write-time, into the attr block only.

```typescript
import { fillPlaceholderBody } from 'almanac';

const filled: string = fillPlaceholderBody('# :title\n\n:date', 'My Note', new Date(2024, 0, 15));
// filled = '# My Note\n\n2024-01-15'
```

#### `convertPlaceholderToRegex()`

```typescript
import { convertPlaceholderToRegex } from 'almanac';

const regex: RegExp = convertPlaceholderToRegex(':date.', 'prefix');
// regex = /^\d{4}-\d{2}-\d{2}\./
```

### Compute

Helpers that generate attribute values — the implementations behind `compute` bindings in `t.attr.toml` (an attribute declared with `compute = "created"` gets its value generated rather than hand-typed): `generateId` (a nanoid), `formatDateTime`, `applyCase` / `formatTitle`, and `formatTimestamp`, which produces the standard timestamp format used by created/modified/viewed attributes:

```typescript
import { formatTimestamp } from 'almanac';

formatTimestamp(new Date());  // '2026-09-03 10:04:05 -04:00'  (YYYY-MM-DD HH:mm:ss ±HH:MM)
```

Almanac only generates the values. Writing them into a document's attribute lines is [caml-mkdn](https://github.com/wikibonsai/caml-mkdn)'s job (see its `update()`).

### Templates

#### `isTemplate()`

Tells you whether a file path is a template file rather than a regular note. Template files are skeletons for notes that haven't been created yet — their empty attribute lines and `:placeholder` tokens are meant to stay as-is until a new note is spawned from them. Tools that automatically fill attribute values (id or timestamp stamping, title syncing on rename) should check this predicate and leave template files alone, or they'll corrupt the skeleton.

A path counts as a template only when all three hold: it's a `.md` file, it sits inside the configured template directory, and its name starts with the configured template prefix. The directory matches as a whole path segment (`/template/` does not match `/not-template/`).

```typescript
import { isTemplate } from 'almanac';

isTemplate('/vault/template/t.book.md', '/template/', 't.');  // true
isTemplate('/vault/template/README.md', '/template/', 't.');  // false (no prefix)
```

### Checks

Validates doctype and attrtype data for internal consistency. Returns a `CheckResult` with `errors` (broken invariants) and `warnings` (suspicious but not broken).

| Skip name | Level | Description |
|-----------|-------|-------------|
| `sync-pairs` | error | Sync targets must exist and sync back reciprocally |
| `type-tree` | warning | Tree nodes and flat sections should match; skips HTML comments |
| `doctype-attrs` | warning | Attrs in doctype definitions should exist in attrtype types |

#### `check()`

```typescript
import { check } from 'almanac';
import type { CheckResult } from 'almanac';

const result: CheckResult = check(docData, relData);
// result = {
//   errors:   [{ rule: 'sync-pairs', message: '"foo" syncs to "bar" but "bar" does not exist' }],
//   warnings: [{ rule: 'type-overrides', message: 'Named section [stale] does not match any type' }],
// }
```

Skip specific validators with the `skip` option:

```typescript
const skipped: CheckResult = check(docData, relData, { skip: ['sync-pairs'] });
// skipped = { errors: [...], warnings: [...] }  // sync-pairs errors omitted
```

### Affixes

Inspect and manipulate type prefixes and suffixes. These handle both literal strings and placeholder-based patterns (like `:date.`).

#### `prefixes()` / `suffixes()`

```typescript
import { prefixes, suffixes } from 'almanac';

const allPrefixes: string[] = prefixes(typeOpts);
// allPrefixes = ['i.', 'e.', 'bk.', 'p.']
const allSuffixes: string[] = suffixes(typeOpts);
// allSuffixes = []
```

#### `hasAffix()`

```typescript
import { hasAffix } from 'almanac';

const [unfixed, affixed]: [string, string] = hasAffix(typeOpts, 'e.my-entry');
// unfixed = 'my-entry', affixed = 'e.'
```

#### `addAffixes()` / `stripAffixes()`

```typescript
import { addAffixes, stripAffixes } from 'almanac';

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
import { fillPlaceholderData } from 'almanac';

const filled: string = fillPlaceholderData(':date.daily', {
  date: new Date(2024, 0, 15),
});
// filled = '2024-01-15.daily'
```

#### `fillPlaceholderBody()`

Body-side fill: `:title` plus the date vocab, **globally** (headings and repeated tokens all fill; filenames use `fillPlaceholderData`, which replaces only the first occurrence). `:id` is never filled — the durable id is stamped at write-time, into the attr block only.

```typescript
import { fillPlaceholderBody } from 'almanac';

const filled: string = fillPlaceholderBody('# :title\n\n:date', 'My Note', new Date(2024, 0, 15));
// filled = '# My Note\n\n2024-01-15'
```

#### `convertPlaceholderToRegex()`

```typescript
import { convertPlaceholderToRegex } from 'almanac';

const regex: RegExp = convertPlaceholderToRegex(':date.', 'prefix');
// regex = /^\d{4}-\d{2}-\d{2}\./
```

### Compute

Pure compute-fn implementations the attr registry binds to (`compute` names in `t.attr.toml`): `generateId` (nanoid), `formatDateTime`, `applyCase`/`formatTitle`, and `formatTimestamp` — the canonical caml timestamp the computed timestamp attrs (ctime/mtime/vtime) stamp:

```typescript
import { formatTimestamp } from 'almanac';

formatTimestamp(new Date());  // '2026-09-03 10:04:05 -04:00'  (YYYY-MM-DD HH:mm:ss ±HH:MM)
```

Attr-line WRITING is not almanac's job — [caml-mkdn](https://github.com/wikibonsai/caml-mkdn)'s `update()` (with `ifEmpty` for write-once seeding) rewrites the document text; almanac supplies the values.

### Templates

#### `isTemplateFile()`

The "mention, not use" gate: template files (`<templateDir>/<templatePrefix><name>.md`) LOOK like live vault content, but their attr lines and `:placeholder` tokens are quoted material for notes yet to be created — computed-attr behaviors (id/timestamp stamping, title sync-on-rename) must skip them. Requires dir AND prefix AND `.md`; the dir matches whole path segments.

```typescript
import { isTemplateFile } from 'almanac';

isTemplateFile('/vault/template/t.book.md', '/template/', 't.');  // true
isTemplateFile('/vault/template/README.md', '/template/', 't.');  // false (no prefix)
```

### Scaffold

#### `scaffold()`

Generate a new note's skeleton from a doctype's `DocOpts` — content-*generation* only; file-*writing* is the caller's job.

```typescript
import { scaffold } from 'almanac';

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

A generated note's attrs resolve across three layers — the result always carries exactly **one** attrbox:

1. **Inherited schema** — the doctype's ancestors in the type projection (`actualAttrs` with a `project()` chain): root-most first, first occurrence wins position, no duplicates, `!attr` anywhere in the chain excludes that attr globally.
2. **Own schema** — the doctype's `attrs` list appends after the inherited set (`actualAttrs` output = layers 1+2, passed as `docOpts.attrs`).
3. **Template attr block** — a template may OPEN with caml attr lines (`splitTemplateAttrs`); they resolve against the schema: template-only keys append (template order), a **non-blank** template value overrides the scaffold default, a blank one is a no-op (the auto-filled `title` survives). `id` is scaffold-owned — a template id value is ignored — and the block is stripped from the body.

Value precedence, lowest → highest: scaffold defaults (blank keys, auto `title`, `placeholder.id`) → non-blank template values. Attr lines past the first body line are body, not schema.

#### `splitTemplateAttrs()`

The template splitter, exported for reuse (e.g. a lint pass flagging attr-bearing templates):

```typescript
import { splitTemplateAttrs } from 'almanac';

const { attrs, body } = splitTemplateAttrs(': tldr :: TODO\n\n# Heading\n');
// attrs = [['tldr', 'TODO']]
// body  = '# Heading\n'
```

## DocType File Structure

```toml
# t.doc.toml

# type definitions (flat sections)
[entry]
prefix = "e."
color = "#FF0000"

[book]
path = "/books/"
prefix = "bk."
attrs = ['title', 'subtitle', 'author']

[scifi]
path = "/books/sci-fi"
attr = true

[daily]
prefix = ":date."
path = "/daily"
```

### DocType Properties

- **`attr`** — whether to use metadata in doctype resolution. When set to `true`, the metadata resolution step is included for that doctype. If you omit `attr` on every doctype, frontmatter `type` is ignored for resolution entirely.
- **`attrs`** — the doctype's attr schema: array of attribute names (e.g. `['title', 'author']`; a bare string is a single name). Prefix a name with `!` to EXCLUDE an inherited attr. Template-declared attrs resolve against this schema at scaffold time — see Attr Resolution above.
- **`color`** — display color. Hex string, e.g. `"#FF0000"`.
- **`icon`** — display symbol. String, e.g. `"🏷"` (an emoji today, eventually custom svg). The legacy `emoji` key is still accepted as an alias; `icon` wins when both are present.
- **`template`** — template file reference (stem; the consumer resolves `<templateDir>/<templatePrefix><template>.md`). Templates are body-first, but MAY open with an attr block — it resolves against the schema instead of doubling up (see Attr Resolution).
- **`root`** — root path override. String.
- **`suffix`** — filename suffix. String.
- **`path`** — directory path for this type. String, e.g. `"/books/"`.
- **`prefix`** — filename prefix. String, e.g. `"e."`, `"bk."`, or placeholder `":date."`.

### DocType Resolution

Doctypes are resolved with the following precedence:

1. **`prefix`** — filename starts with the type's prefix
2. **`attr`** — only if `attr` is set for the doctype in `t.doc.toml`. For those types, the metadata key passed to `resolve()` (default `type`) must equal that doctype’s name.
3. **`path`** — file is in the type's directory

### Doc kind/status defaults

Doc kind categories (default, template, media, zombie) and status categories (orphan, isolate) are config-level concerns —- see [trug](https://github.com/wikibonsai/trug)'s `[doc]` section.

## AttrType File Structure

The file is a **map** — each attr name is a key, its value an inline table of props.

```toml
# t.attr.toml

antonym  = { sync = "antonym" }
author   = {}
hypernym = { sync = "hyponym", target = "entry", color = "#FF0000" }
hyponym  = { sync = "hypernym", target = "entry", color = "#FF0000" }
id       = { compute = "id" }
synonym  = { sync = "synonym" }
title    = { case = "lower case" }
```

Keep each entry an inline table (`name = { … }`); if you expand a long one to an
`[name]` section, those sections must come *after* all inline top-level keys.

### AttrType Properties

Each value is an `AttrType` (the `name` is the map key, so it isn't a field):

- **`sync`** — (optional) bidirectional sync partner. String. Symmetric when self-referencing (e.g. `synonym` syncs with `synonym`); asymmetric when cross-referencing (e.g. `hypernym` syncs with `hyponym` and vice versa) — editing one side auto-updates the other.
- **`compute`** — (optional) a function-name string binding this attr to a compute-function from the function index (e.g. `"created"` stamps a creation timestamp, `"open"` makes the URI OS-openable). See `[attr]` in [trug](https://github.com/wikibonsai/trug)'s config.
- **`case`** — (optional) how a value (e.g. the `title`) is cased. One of the `Case` set.
- **`target`** — (optional) constrains which doctype this attr can point to. String, e.g. `author` targets `person`.
- **`color`** — (optional) display color. Hex string.
- **`directional`** — (optional) whether the relation is directional. Boolean.

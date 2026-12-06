# almanac-types

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)
[![NPM package](https://img.shields.io/npm/v/@wikibonsai/almanac-types)](https://npmjs.org/package/@wikibonsai/almanac-types)

`almanac-types` is a type system that reads doctypes (`t.doc.toml`) and attrtypes (`t.attr.toml`) with tree information ([`semtree`](https://github.com/wikibonsai/semtree)). Supports type resolution, affixes, placeholders, and validation. Both TOML and YAML manifest formats are accepted.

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

- **`attr`**: whether to use metadata in doctype resolution. When set to `true`, the metadata resolution step is included for that doctype. If you omit `attr` on every doctype, frontmatter `type` is ignored for resolution entirely.
- **`attrs`**: the doctype's attr schema, an array of attribute names (e.g. `['title', 'author']`; a bare string is a single name). Prefix a name with `!` to EXCLUDE an inherited attr. Template-declared attrs resolve against this schema at scaffold time; see [Attr Resolution](#attr-resolution) below.
- **`color`**: display color. Hex string, e.g. `"#FF0000"`.
- **`icon`**: display symbol. String, e.g. `"🏷"` (an emoji today, eventually custom svg). The legacy `emoji` key is still accepted as an alias; `icon` wins when both are present.
- **`template`**: template file reference (stem; the consumer resolves `<templateDir>/<templatePrefix><template>.md`). Templates are body-first, but MAY open with an attr block, which resolves against the schema instead of doubling up (see [Attr Resolution](#attr-resolution) below).
- **`root`**: root path override. String.
- **`suffix`**: filename suffix. String.
- **`path`**: directory path for this type. String, e.g. `"/books/"`.
- **`prefix`**: filename prefix. String, e.g. `"e."`, `"bk."`, or placeholder `":date."`.
- **`stem`**: filename GENERATOR for nameless creates (daily notes, zettel logs): the base name is `prefix + fill(stem) + suffix`. Literal (`"readme"`) or a placeholder pattern (`":date"`, `":zettel"`). A typed name overrides it. See Affixes / Placeholders.

#### DocType Resolution

Doctypes are resolved with the following precedence:

1. **`prefix`**: filename starts with the type's prefix
2. **`attr`**: only if `attr` is set for the doctype in `t.doc.toml`. For those types, the metadata key passed to `resolve()` (default `type`) must equal that doctype's name.
3. **`path`**: file is in the type's directory

#### Doc kind/status defaults

Doc kind categories (default, template, media, zombie) and status categories (orphan, isolate) are config-level concerns; see [trug](https://github.com/wikibonsai/trug)'s `[doc]` section.

### AttrType File Structure

The file is a **map**: each attr name is a key, its value an inline table of props.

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

Keep each entry an inline table (`name = { … }`); if you expand a long one to an `[name]` section, those sections must come *after* all inline top-level keys.

#### AttrType Properties

Each value is an `AttrType` (the `name` is the map key, so it isn't a field):

- **`sync`**: (optional) bidirectional sync partner. String. Symmetric when self-referencing (e.g. `synonym` syncs with `synonym`); asymmetric when cross-referencing (e.g. `hypernym` syncs with `hyponym` and vice versa), so editing one side auto-updates the other.
- **`compute`**: (optional) a function-name string binding this attr to a compute-function from the registry (e.g. `"created"` stamps a creation timestamp, `"id"` generates a nanoid). Params ride the row as sibling keys; see [`compute()`](#compute-1) below.
- **`case`**: (optional) how a value (e.g. the `title`) is cased. One of the `CASES` set.
- **`target`**: (optional) constrains which doctype this attr can point to. String, e.g. `author` targets `person`.
- **`color`**: (optional) display color. Hex string.
- **`directional`**: (optional) whether the relation is directional. Boolean.
- **`size`** / **`alphabet`**: (optional) compute params for `compute = "id"`: nanoid length (default 21) and custom alphabet (default url-safe). The pattern generalizes: each compute-function's params are sibling keys on its row.

### Generated names (stem)

When a note is created with no typed name, its base name comes from the doctype's **`stem`** (a `DocOpts` field). The generated-filename model is:

```
filename = prefix + fill(stem) + suffix
```

`fill` resolves the stem's placeholder tokens (`:date`, `:zettel`, …) via [`fillPlaceholderData`](#fillplaceholderdata); a literal stem (`stem = "readme"`) is used verbatim. So `[daily-note]` with `stem = ":date"` yields `2026-09-03`, and `[log]` with `prefix = "log."` + `stem = ":zettel"` yields `log.20260903093015`. A **typed name always wins**: the stem only fires for nameless creates (daily notes, zettel logs). Almanac supplies the pieces (`prefixes`/`suffixes`, `fillPlaceholderData`); the consumer assembles the name.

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

### Attr Resolution

A generated note's attrs resolve across four layers and the result always carries exactly **one** attrbox:

1. **Inherited schema**: the doctype's ancestors in the type projection (`actualAttrs` with a `project()` chain): root-most first, first occurrence wins position, no duplicates, `!attr` anywhere in the chain excludes that attr globally.
2. **Own schema**: the doctype's `attrs` list appends after the inherited set (`actualAttrs` output = layers 1+2, passed as `docOpts.attrs`).
3. **Template attr block**: a template may OPEN with an attr block (YAML frontmatter, CAML attrs, or both) as `splitAttrs` cuts it, so a CAML list attr keeps its items. Its attrs read in order, the frontmatter's first, and each value keeps its text (a YAML `2026-12-05` stays that string). A YAML sequence, or a CAML attr with several values, reads as a list. They resolve against the schema: template-only keys append (template order), a **non-blank** template value overrides the scaffold default, a blank one is a no-op (the auto-filled `title` survives), and a key held in both syntaxes takes its CAML value. `id` is scaffold-owned (a template id value is ignored) and the block is stripped from the body. A frontmatter that is not valid YAML or not a key map, or a YAML attr that holds a map, throws.
4. **Given attrs**: `scaffoldOpts.attrs` (ordered `[key, value]` pairs) merge last: a given value wins, new keys append in input order, and a repeated key becomes a list. A given `id` throws, since the write layer stamps it.

Value precedence, lowest to highest: scaffold defaults (blank keys, auto `title`, `placeholder.id`), then non-blank template values, then given attrs. Attr lines past the first body line are body, not schema.

## System

```mermaid
%% wb:diagram system
%% wb:unbound consumers
%% wb:role blue = stateless compute
flowchart TB
    vocab["<b>vocab</b><br/>what a doctype and an attrtype hold<br/>owns: the types, the default manifests<hr/><i>src/lib/types.ts, src/lib/const.ts, src/default/defaults.ts</i>"]

    subgraph work[" "]
        schema["<b>schema</b><br/>parses and validates manifests<br/>owns: the rule names<hr/><i>src/lib/schema/load.ts, src/lib/schema/validate.ts</i>"]
        ontology["<b>ontology</b><br/>a note's type, its inherited attrs, its look<br/>owns: type precedence<hr/><i>src/lib/ontology/resolve.ts, src/lib/ontology/inherit.ts, src/lib/ontology/affix.ts, src/lib/ontology/motif.ts, src/lib/ontology/creatable.ts</i>"]
        attr["<b>attr</b><br/>loads, dumps and rewrites a note's attrs<br/>owns: caml over yaml precedence, the durable id<hr/><i>src/lib/attr/load.ts, src/lib/attr/dump.ts, src/lib/attr/split.ts, src/lib/attr/mutations.ts, src/lib/attr/yaml.ts, src/lib/attr/id.ts</i>"]
        gen["<b>gen</b><br/>new note text, computed values<br/>owns: the placeholders, the computes<hr/><i>src/lib/gen/scaffold.ts, src/lib/gen/template.ts, src/lib/gen/compute.ts, src/lib/gen/timestamp.ts, src/lib/gen/open.ts, src/lib/gen/placeholder.ts</i>"]
        ontology -.->|"name and affixes in, filename out"| gen
        attr -.->|"markdown and an attr in, a value out; attrs in, an attr block out; a new id"| gen
    end

    consumers["<b>consumers</b><br/>own the manifests, the notes and the tree"]

    vocab -.->|"the types"| schema
    vocab -.->|"the types, the constants"| ontology
    vocab -.->|"the types, the constants, the default attrtypes"| gen

    schema -.->|"manifest text in, doctypes, attrtypes and check results out"| consumers
    ontology -.->|"filename and parent map in, type, attrs and look out"| consumers
    gen -.->|"doctype and name in, filename, attrs and note text out"| consumers
    attr -.->|"markdown and an attr in, attrs, a value or new markdown out"| consumers

    style work stroke:#5a8fd6,stroke-width:2px,fill:none
    style consumers stroke-dasharray:6 4,fill:none
```

## API

### Load

Parse doctype and attrtype definitions from TOML or YAML manifest strings. Parsing nothing usable returns a finalized empty manifest (`{ resAttr: false }` for doctypes, `{}` for attrtypes) so callers can fall back to built-in defaults.

#### `loadDocTypesFromString()`

```ts
loadDocTypesFromString(content: string, ext: string): DocTypeData
```

Parses a doctype manifest string directly. No filesystem dependency; safe for browser/bundled environments.

- `content`: the manifest text.
- `ext`: which syntax to parse (`'.toml'`, `'.yaml'`, or `'.yml'`).
- returns: a `DocTypeData`, where `resAttr` says whether any doctype sets `attr` (i.e. whether metadata participates in resolution) and `types` is a `DocOptsIndex` of doctypes and their [properties](#doctype-properties).

```ts
const docData: DocTypeData = loadDocTypesFromString(tomlText, '.toml');
// docData = {
//   resAttr: false,
//   types: {
//     entry: { path: '/bonsai/entries/', icon: '🏷', attrs: ['hypernym', 'synonym'] },
//     book:  { path: '/books/', prefix: 'bk.', attrs: ['title', 'author'] },
//   },
// }
```

#### `loadAttrTypesFromString()`

```ts
loadAttrTypesFromString(content: string, ext: string): AttrTypeData
```

Parses an attrtype manifest string directly. No filesystem dependency; safe for browser/bundled environments.

- `content`: the manifest text.
- `ext`: which syntax to parse (`'.toml'`, `'.yaml'`, or `'.yml'`).
- returns: an `AttrTypeData` map of attr name to its `AttrType` [properties](#attrtype-properties).

```ts
const attrData: AttrTypeData = loadAttrTypesFromString(tomlText, '.toml');
// attrData = {
//   antonym:  { sync: 'antonym' },
//   hypernym: { sync: 'hyponym', target: 'entry', color: '#FF0000' },
//   id:       { compute: 'id' },
//   title:    { case: 'lower case' },
// }
```

### Defaults

Constants for consumers that want almanac's defaults instead of wiring their own:

- `CONST.FILE`: the manifest filename a new vault writes, per type: `ATTRTYPE` (`'t.attr.toml'`) and `DOCTYPE` (`'t.doc.toml'`).
- `CONST.FILES`: the manifests a vault may hold, in resolution order, each with its `format` and `ext`: `ATTRTYPE` (`t.attr.toml`, `t.attr.yaml`, `t.attr.yml`) and `DOCTYPE` (`t.doc.toml`, `t.doc.yaml`, `t.doc.yml`).
- `CONST.DEFAULT.PATH`: the manifest paths: `ATTRTYPE` (`'./t.attr.toml'`) and `DOCTYPE` (`'./t.doc.toml'`).
- `CONST.DEFAULT.ID`: the generated id's `ALPHABET` (lowercase alphanumerics) and `SIZE` (`6`), used for placeholder matching.
- `CONST.DEFAULT.NODETYPE`: the root doctype name (`'doc'`): the semtree root and the `resolve()` fallback.
- `CASES`: the canonical display-list of `Case` values (re-exported from [`@wikibonsai/twine-utils`](https://github.com/wikibonsai/twine-utils)).

### Default manifests

The default type manifests are plain constants generated from `default/*.toml` at build time (`yarn gen:defaults`; `yarn verify:defaults` gates drift), so the toml files stay the single source and runtime code needs no fs:

```ts
import * as almanac from '@wikibonsai/almanac-types';

almanac.DEFAULT_DOC_TOML;    // raw t.doc.toml text, embedded at build time
almanac.DEFAULT_ATTR_TOML;   // raw t.attr.toml text, embedded at build time
almanac.DEFAULT_DOCTYPES;    // the parsed DocTypeData (via the live loader)
almanac.DEFAULT_ATTRTYPES;   // the parsed AttrTypeData
```

### Resolve

#### `resolve()`

```ts
resolve(typeOpts: DocOptsIndex, filename: string, uri?: string, wsDir?: string, attrs?: Record<string, any>, attrKey?: string): string
```

Resolves a filename to its doctype, by precedence: `prefix` > `attr` (if set) > `path`.

- `typeOpts`: the doctype map (`docData.types`).
- `filename`: the note's base name.
- `uri`: the file's uri (for the `path` step).
- `wsDir`: the workspace root the `path` step resolves against.
- `attrs`: the note's metadata (for the `attr` step).
- `attrKey`: the metadata key holding the doctype (default `'type'`).
- returns: the resolved doctype name, or the default type when no match is found.

```ts
const type: string = resolve(typeOpts, 'e.my-entry');
// type = 'entry'  (matched prefix 'e.')
```

### Ontology

#### `project()`

```ts
project(parents: Record<string, string>, docTypeOpts: DocOptsIndex): Record<string, string[]>
```

Projects the garden semtree onto the doctype registry: from a node-to-parent map, derive each registered doctype's ancestor CHAIN (nearest-first) among registered doctypes.

- `parents`: node-to-parent filename map (from the tree).
- `docTypeOpts`: the doctype map; only registered names appear in chains.
- returns: a map of doctype name to its ancestor doctype chain.

#### `actualAttrs()`

```ts
actualAttrs(typeOpts: DocOptsIndex, name: string, opts?: { root?: string; chain?: string[] }): string[]
```

Computes a doctype's EFFECTIVE attr schema: inherited attrs (root-most first) then its own, first occurrence wins, `!attr` anywhere in the chain excludes that attr globally.

- `typeOpts`: the doctype map.
- `name`: the doctype whose schema to compute.
- `opts`: `root` overrides the root doctype name; `chain` supplies the ancestor chain (from `project()`).
- returns: the ordered attr-name list to scaffold with.

#### `isCreatable()`

```ts
isCreatable(state: Of<typeof TERM.CONCEPT.NODE.STATE>, doctype?: DocOpts): boolean
```

Whether a wikiref target can be CREATED (hover/click should offer "click to create" rather than open/preview): the one predicate every ref surface branches on for zombie/void behavior.

- `state`: the node's `TERM.CONCEPT.NODE.STATE` (from `@wikibonsai/kernel-contract`).
- `doctype`: accepted but ignored for now; the seam for later doctype-aware policy.
- returns: `true` for `zombie` and `void` states, `false` for `live`.

### Motif

#### `resolveMotif()`

```ts
resolveMotif(
  node: {
    state: Of<typeof TERM.CONCEPT.NODE.STATE>;
    kind?: Of<typeof TERM.CONCEPT.NODE.KIND>;
    type?: string;
  },
  docTypeOpts?: DocOptsIndex,
): Motif
```

Resolves a node's presentation (`Motif`: cascade classes + config-declared color/icon + zombie dim flag) via the priority cascade state ⊃ kind ⊃ type, so every surface (tree dot, editor token, hover, graph) answers "what color/icon is this node?" the same way.

- `node`: the node's resolved `state`, `kind`, and doctype `type`.
- `docTypeOpts`: the doctype map, for config-declared `color`/`icon`.
- returns: the resolved `Motif`.

#### `resolveRefMotif()`

```ts
resolveRefMotif(reftype: string, attrTypeOpts?: AttrTypeData): Motif
```

The reftype twin of `resolveMotif`, for a wiki TYPE-TOKEN (an attr key or linktype). Color-only: a reftype carries a `color` in `t.attr.toml` but never an icon, and there is no state/kind cascade.

- `reftype`: the type-token name.
- `attrTypeOpts`: the attrtype map, for the config-declared `color`.
- returns: the resolved `Motif` (never muted).

### Templates

#### `isTemplate()`

```ts
isTemplate(path: string, templateDir: string, templatePrefix: string): boolean
```

The "mention, not use" gate: template files LOOK like live vault content, but their attr lines and `:placeholder` tokens are quoted material for notes yet to be created, so computed-attr behaviors (id/timestamp stamping, title sync-on-rename) must skip them.

- `path`: the file path to test.
- `templateDir`: the template directory (matches whole path segments).
- `templatePrefix`: the template filename prefix.
- returns: `true` only when dir AND prefix AND `.md` all match.

```ts
isTemplate('/vault/template/t.book.md', '/template/', 't.');  // true
isTemplate('/vault/template/README.md', '/template/', 't.');  // false (no prefix)
```

### Scaffold

#### `scaffold()`

```ts
scaffold(docOpts: DocOpts, name: string, placeholder?: PlaceholderData, templateBody?: string, title?: string, scaffoldOpts?: ScaffoldOpts): ScaffoldResult
```

Generates a new note's skeleton from a doctype's `DocOpts`: content-*generation* only; file-*writing* is the caller's job.

- `docOpts`: the doctype's opts; pass the EFFECTIVE attrs (see `actualAttrs`).
- `name`: the base name (affixes + placeholders applied to it).
- `placeholder`: placeholder data (`id`, `date`) for filename + attr fills.
- `templateBody`: optional template content; its opening attr block (YAML frontmatter, CAML attrs, or both) resolves against the schema and leaves the body (see [Attr Resolution](#attr-resolution)).
- `title`: optional explicit title (otherwise derived from the name).
- `scaffoldOpts`: `ensureId` forces an `id` line into the block (blank unless `placeholder.id`; the write layer stamps the durable id in place); `camlFormat` serializes the attr block through [caml](https://github.com/wikibonsai/caml)'s `dump` in the vault's style (absent means a simple unaligned hand-format); `attrs` merges caller attrs last (see [Attr Resolution](#attr-resolution)).
- returns: a `ScaffoldResult` (`filename`, resolved `attrs`, template `body` with the attr block stripped, and assembled `content`).
- throws: when the template's frontmatter is not valid YAML (the parser's message included) or not a key map, when a template attr holds a YAML map, or when `scaffoldOpts.attrs` gives an `id`.

```ts
const res = scaffold(
  { path: '/books/', prefix: 'bk.', attrs: ['title', 'author'] },
  'deep-work',
  { id: 'abc123', date: new Date() },
  ': author :: TODO\n\n# :title\n',
  'Deep Work',
  { ensureId: true, camlFormat: { format: 'pretty', prefix: true } },
);
// res.filename = 'bk.deep-work'
// res.attrs    = { title: 'Deep Work', id: 'abc123', author: 'TODO' }
// res.body     = '# :title\n'
// res.content  = ': title  :: Deep Work\n: id     :: abc123\n: author :: TODO\n\n# :title\n'
```

### Attr load and dump

The attr block as a whole, over BOTH attr engines: `loadAttrs` reads it into data, and `dumpAttrs` writes data as one, the pair [caml](https://github.com/wikibonsai/caml)'s `load` and `dump` form for CAML alone.

#### `loadAttrs()`

```ts
loadAttrs(content: string): AttrLoadPayload
```

Loads a doc's attrs from BOTH engines, the way caml's `load` does for CAML alone: `data` holds the attrs and `content` the rest of the text. `data` merges the two engines, and CAML wins a key held in both. `content` is the text with its CAML attrs removed wherever caml's `load` removes them, and a closed YAML frontmatter block removed with the line breaks below it. The raw `caml` and `yaml` planes serve a caller that needs one syntax, such as a writer that sets a key in the syntax that holds it. A load never throws: a malformed CAML or YAML block degrades THAT plane to empty, so vaults with broken blocks stay readable, and the failure is kept as data in `errors` (one `{ engine, message }` per failed engine, the parser's original message preserved) so the caller can report it. `errors` is empty when both planes load clean. A closed frontmatter block comes off `content` even when its YAML fails to parse. Only a top-level YAML map yields attrs (bare lists and scalars are not attr data). An edit that must keep the attrs byte for byte cuts the text with `splitAttrs` instead.

- `content`: the document text.
- returns: an `AttrLoadPayload` (`{ data, content, caml, yaml, errors }`); `data` and the planes are key-to-value records, `errors` an `AttrLoadError[]`.

```ts
loadAttrs('---\ntitle: My Note\ntype: note\n---\n: type :: entry\n\nbody\n');
// {
//   data:    { title: 'My Note', type: 'entry' },  // caml wins a shared key
//   content: 'body\n',
//   caml:    { type: 'entry' },
//   yaml:    { title: 'My Note', type: 'note' },
//   errors:  [],
// }
```

#### `dumpAttrs()`

```ts
dumpAttrs(attrs: Record<string, AttrValue>, opts?: DumpAttrsOpts): string
```

Serializes an ordered attr map as the attr block a new note opens with; `scaffold` builds `content` from it. A writer that puts the block above a body joins them the same way: block, blank line, body.

- `attrs`: the ordered attrs; a list value serializes as a list.
- `opts`: `engine: 'yaml'` gives a `---` frontmatter block (`camlFormat` is then ignored); otherwise a caml attrbox, through [caml](https://github.com/wikibonsai/caml)'s `dump` in the `camlFormat` style, or the simple unaligned hand-format when it is absent.
- returns: the block without its final newline, line ends trimmed; the empty string for no attrs.

```ts
const attrs = { title: 'Deep Work', author: '', tags: ['book', 'focus'] };
dumpAttrs(attrs, { camlFormat: { format: 'pretty', prefix: true } });
// ': title  :: Deep Work\n: author ::\n: tags   ::\n            - book\n            - focus'
dumpAttrs(attrs, { engine: 'yaml' });
// '---\ntitle: Deep Work\nauthor:\ntags:\n  - book\n  - focus\n---'
dumpAttrs(attrs);
// ': title :: Deep Work\n: author ::\n: tags :: book, focus'
```

### Mutate

Engine-transparent attr mutation: one verb set over BOTH attr engines, CAML `: key :: value` attr lines and YAML `---` frontmatter. Write verbs are content-LAST (`(key, ..., content)`: the operation's own args lead, the document string trails; reads stay content-first). All verbs are format-preserving and NEVER inject a key: a doc's declared attrs are the write surface (adding keys is the scaffold/schema layer's job).

Engine handling: **auto-detect from the content by default; `opts.engine` narrows to a single target.** A doc holding both yaml frontmatter and caml attrs with `{ engine: 'caml' }` only has its caml touched.

```ts
interface MutateOpts {
  engine?: AttrEngine;   // 'caml' | 'yaml'; absent = auto-detect
  ifEmpty?: boolean;     // write-once: only fill a BLANK value
}
```

#### `getVal()`

```ts
getVal(content: string, key: string, opts?: MutateOpts): string | string[] | undefined
```

Reads a key's value: with `engine`, only that engine; otherwise caml first, yaml fallback (first defined wins).

- `content`: the document text.
- `key`: the attr key to read.
- `opts`: engine narrowing.
- returns: the value (string or list), or `undefined` when declared in neither engine (caml counts a valueless `: key ::` as undefined; yaml returns `''` for a blank `key:`).

```ts
getVal(': type :: entry\n\nbody', 'type');            // 'entry'
getVal('---\ntype: entry\n---\nbody', 'type');        // 'entry' (yaml fallback)
getVal(bothDoc, 'type', { engine: 'yaml' });          // reads ONLY the frontmatter
```

#### `setVal()`

```ts
setVal(key: string, value: string, content: string, opts?: MutateOpts): string | null
```

Writes a DECLARED key's value; `ifEmpty` = write-once (fill only a blank). Dispatch: `engine` if given, otherwise EVERY engine that declares the key gets the write.

- `key`: the attr key to write.
- `value`: the new value.
- `content`: the document text.
- `opts`: engine narrowing + `ifEmpty`.
- returns: the updated content, or `null` when the key is declared in neither engine (or, with `ifEmpty`, already filled). Never injects a new attr line.

```ts
setVal('type', 'note', ': type :: entry\n');                      // ': type :: note\n'
setVal('ctime', '2026', ': ctime ::\n', { ifEmpty: true });       // ': ctime :: 2026\n'
setVal('ctime', '2026', ': ctime :: 2020\n', { ifEmpty: true });  // null (preserved)
setVal('ctime', '2026', 'body');                                  // null (never injects)
```

#### `updateVal()`

```ts
updateVal(key: string, value: string, content: string, opts?: MutateOpts): string | null
```

Like `setVal` but writes ONLY when the value actually changes: the save-loop-safe "reflect a changed value" verb (no `ifEmpty` semantics).

- `key`: the attr key to write.
- `value`: the new value.
- `content`: the document text.
- `opts`: engine narrowing.
- returns: the updated content, or `null` when the key is absent OR already equal (including byte-identical round-trips of caml-typed values like datetimes).

```ts
updateVal('mtime', '2026-01-02', ': mtime :: 2026-01-01\n');  // ': mtime :: 2026-01-02\n'
updateVal('mtime', '2026-01-01', ': mtime :: 2026-01-01\n');  // null (no change)
```

#### `renameKey()`

```ts
renameKey(oldKey: string, newKey: string, content: string, opts?: MutateOpts): string
```

Renames the key token, value preserved. With `engine`, only that engine; otherwise BOTH engines present.

- `oldKey`: the key to rename.
- `newKey`: the new key name.
- `content`: the document text.
- `opts`: engine narrowing.
- returns: the content (unchanged when no match: a string, not null, mirroring caml's `renameKey`).

```ts
renameKey('type', 'kind', ': type :: entry\n');   // ': kind :: entry\n'
renameKey('type', 'kind', bothDoc);               // renames caml AND yaml
```

#### `initAttrs()`

```ts
initAttrs(attrs: Record<string, string>, content: string): string
```

Create-time initialization of a note's write-once attrs (the "birth" set: id/ctime/mtime/vtime). For each DECLARED, BLANK key it fills the value, format-preserving, in whichever engine the note already uses (auto-detected per key). Absent or already-filled keys are skipped.

- `attrs`: the key-to-value seed map.
- `content`: the document text.
- returns: the content with every applicable seed applied (never null; it applies what it can).

#### `setAttrs()`

```ts
setAttrs(attrs: Record<string, string>, content: string): string | null
```

Change-only overwrite of a note's declared attrs (the save / focus stamp set: mtime, vtime). For each DECLARED key whose value differs it writes the value, format-preserving, in whichever engine the note already uses (auto-detected per key). Absent keys are skipped; it never injects. The multi-key `updateVal()`, paired with `compute()` the way `initAttrs()` is at create.

- `attrs`: the key-to-value map to write.
- `content`: the document text.
- returns: the updated content, or `null` when nothing changed (no key declared, or every declared value already equal).

```ts
setAttrs({ mtime: '2026-01-02', vtime: '2026-01-02' }, ': mtime :: 2026-01-01\n: vtime ::\n');
// ': mtime :: 2026-01-02\n: vtime :: 2026-01-02\n'
setAttrs({ mtime: '2026-01-01' }, ': mtime :: 2026-01-01\n');   // null (no change)
setAttrs({ mtime: '2026-01-01' }, 'body');                       // null (never injects)
```

#### `stripFrontmatter()`

```ts
stripFrontmatter(content: string): string
```

Strips a leading YAML frontmatter block, returning the body with leading newlines trimmed. CAML (unfenced) survives.

- `content`: the document text.
- returns: the body, or the content unchanged when there is no closed block.

#### `splitFrontmatter()`

```ts
splitFrontmatter(content: string): { frontmatter: string, body: string } | null
```

Splits content into its leading YAML frontmatter block and the body that follows. Where `stripFrontmatter` discards the block, this keeps both halves.

- `content`: the document text.
- returns: `{ frontmatter, body }`, or `null` when there is no closed `---` block.

#### `frontmatterText()`

```ts
frontmatterText(content: string): string | null
```

Returns the INNER YAML text of a leading frontmatter block (the text between the `---` fences), feeding a full-block parse. The fences are dropped so they do not read as YAML document markers.

- `content`: the document text.
- returns: the inner frontmatter text, or `null` when there is no closed block.

#### `splitAttrs()`

```ts
splitAttrs(raw: string): { prefix: string; body: string }
```

Splits raw content into the attr `prefix` that opens it and the `body` below, such as the outline that tree operations may rewrite. The prefix holds the YAML frontmatter, then the leading CAML attr block, and the blank lines among and after them. Each CAML attr is matched whole with [caml](https://github.com/wikibonsai/caml)'s own patterns (`RGX.MLINE.SINGLE`, then `RGX.CAML`), so a list attr's items and a block scalar's lines stay with their key. The first line that opens no attr starts the body, and an attr further down stays in the body. `prefix + body === raw` always holds. An attrs-only file is ALL prefix, so the first child-add cannot clobber the title.

```ts
splitAttrs(': tags ::\n  - a\n  - b\n\n- [[x]]\n');
// { prefix: ': tags ::\n  - a\n  - b\n\n', body: '- [[x]]\n' }
```

- `raw`: the raw file content.
- returns: `{ prefix, body }`.

#### `blankAttrs()`

```ts
blankAttrs(content: string): string
```

LINE-PRESERVING attr removal: blanks the lines `splitAttrs` puts in the prefix instead of deleting them, so a line-numbered pass (such as a semtree update) stays accurate. Each blanked line keeps its line break. It also hides attr wikirefs from index-closure link following. An attr further down is body, so it stays.

- `content`: the document text.
- returns: the content with its attr block blanked, the line count preserved.

### Durable id

The write side of the durable caudex node id: ensure a file carries ONE id in its attr block, so the node keeps the same id across rescans and sessions. (`loadAttrs` is the matching read side.)

- `ID_ATTR`: the attr key the durable id persists under (`'id'`).
- `ID_ALPHABET`: the default nanoid alphabet for generated content/node ids (upper + lower alphanumerics).
- `ID_SIZE`: the default nanoid length for generated content/node ids (`21`).

#### `checkID()`

```ts
checkID(content: string, engine: AttrEngine, genId: () => string): CheckIdResult
```

Ensures content carries one durable id in its attr block. An existing id is echoed back untouched (`changed: false`); otherwise `genId()` mints one and `injectId` writes it. Pure: `genId` is injected so the caller controls generation. If both engines declare an id and they CONFLICT, that shadow identity surfaces as DATA on `error` (caml-first value on `id`, never thrown).

- `content`: the document text.
- `engine`: the attr engine to CREATE a block in when the note has none (`'caml'` | `'yaml'`).
- `genId`: the id generator the caller supplies.
- returns: a `CheckIdResult` (`{ content, id, changed, error? }`).

#### `injectId()`

```ts
injectId(content: string, id: string, engine: AttrEngine): string
```

Injects an id attr, FORMAT-PRESERVING: fills a blank id in whatever block the note ACTUALLY uses (a caml `: id ::` or a yaml `id:` in the leading frontmatter), independent of `engine`, so a stale engine never leaks the other syntax. Only when the note has NO attr block at all does `engine` decide which one to create.

- `content`: the document text.
- `id`: the id value to write.
- `engine`: which engine to create a block in when the note has none.
- returns: the content with the id written.

### Compute

#### `compute()`

```ts
compute(attrTypes: AttrTypeData, ctx: ComputeContext, computes?: Record<string, ComputeFn>): Record<string, string>
```

Computes the values for every attr row whose `compute` name is in `computes`, each off the one `ctx`. The schema decides *which* attrs are computed (`compute = "<name>"` on a `t.attr.toml` row); the caller decides *when*, by the registry it passes. Writing the values into content stays with the caller (pair it with `initAttrs()`).

- `attrTypes`: the vault's attr types. Empty (an unconfigured vault) falls back to `DEFAULT_ATTRTYPES`.
- `ctx`: `ComputeContext`, the runtime inputs the caller supplies (`date` for the timestamps; almanac never reads the clock). An invalid date throws.
- `computes`: the registry, which is also the selection; defaults to `DEFAULT_COMPUTES` (all of them).
- returns: attr key to computed value. Rows bound to an unregistered compute, or whose fn lacks what it needs (no `ctx.date`), are skipped. Each row is passed to its fn as `ComputeOpts`, so sibling keys (`size`, `alphabet`) steer it.

```ts
const { created, modified, viewed } = DEFAULT_COMPUTES;
compute({}, { date: now }, { created, modified, viewed });   // at create
// { ctime: '2026-01-02 03:04:05 -05:00', mtime: '…', vtime: '…' }
compute({}, { date: now }, { modified });                    // at save
// { mtime: '2026-01-02 03:04:05 -05:00' }
compute({ id: { type: 'string', compute: 'id', size: 8 } }, {});
// { id: 'V1StGXR8' }
```

#### `DEFAULT_COMPUTES`

The built-in compute registry, compute name to `ComputeFn` (`(ctx, opts?) => string | undefined`): `created` / `modified` / `viewed` / `published`, which share one timestamp fn, plus `id` (nanoid). `open` is not registered: it resolves an existing value (see `resolveOpenTarget()`). Register your own computes by passing an extended map to `compute()`:

```ts
const computes: Record<string, ComputeFn> = { ...DEFAULT_COMPUTES, shout: () => 'HI' };
compute({ greeting: { type: 'string', compute: 'shout' } }, {}, computes);
// { greeting: 'HI' }
```

#### `formatDateTime()`

```ts
formatDateTime(date: Date, format: string): string
```

Formats a Date per a token string (all LOCAL time, zero-padded): `YYYY` `MM` `DD` `HH` `mm` `ss` `SSS`, plus `Z`/`ZZ` for the tz offset; other characters pass through as literals. Covers the numeric forms the caml/YAML timestamp reader round-trips (ISO 8601 / RFC 3339 / YAML 1.1).

- `date`: the instant to format.
- `format`: the token string, e.g. `"YYYY-MM-DD HH:mm:ss"`.
- returns: the formatted string, e.g. `'2020-01-05 09:03:07'`.

#### `formatTimestamp()`

```ts
formatTimestamp(d?: Date): string
```

The canonical caml timestamp (`YYYY-MM-DD HH:mm:ss ±HH:MM`, local time with utc offset): what the computed timestamp attrs (ctime/mtime/vtime) stamp.

- `d`: the instant to format (defaults to now).
- returns: the formatted timestamp, e.g. `'2026-09-03 10:04:05 -04:00'`.

#### `generateId()`

```ts
generateId(opts?: { alphabet?: string; size?: number }): string
```

Generates a nanoid.

- `opts`: `alphabet` (custom alphabet; absent means nanoid's url-safe default) and `size` (length; absent means 21).
- returns: the generated id string.

#### `isOpenableUri()`

```ts
isOpenableUri(value: string): boolean
```

Whether a value is an OS-openable URI (explicit scheme: file / http(s) / mailto).

- `value`: the attr value to test.
- returns: `true` when the trimmed value carries an openable scheme.

#### `openAttrKey()`

```ts
openAttrKey(attrTypes: AttrTypeData): string
```

The attr NAME bound to the `open` behavior (`compute = "open"`) in the manifest. The keyword is the vault's choice; there is NO default.

- `attrTypes`: the attrtype map.
- returns: the bound attr name, or `''` when none binds it.

#### `resolveOpenTarget()`

```ts
resolveOpenTarget(content: string, attrTypes: AttrTypeData): OpenTarget | null
```

Resolves a note's OPEN target from its RAW content: find the attr bound to `open`, read its value via `getVal`, and return the first OS-openable URI. Pure data (no DOM); the consumer hands `url` to the platform opener.

- `content`: the note's raw text.
- `attrTypes`: the attrtype map.
- returns: an `OpenTarget` (`{ key, url }`), or `null` when no attr binds open, the note doesn't carry it, or the value isn't openable.

Attr-line WRITING is not almanac's job: [caml](https://github.com/wikibonsai/caml)'s `update()` (with `ifEmpty` for write-once seeding) rewrites the document text; almanac supplies the values.

### Affixes

Inspect and manipulate type prefixes and suffixes. These handle both literal strings and placeholder-based patterns (like `:date.`).

#### `prefixes()`

```ts
prefixes(typeOpts: DocOptsIndex): string[]
```

Collects all prefixes from the doctype map.

- `typeOpts`: the doctype map.
- returns: every declared prefix, e.g. `['i.', 'e.', 'bk.']`.

#### `suffixes()`

```ts
suffixes(typeOpts: DocOptsIndex): string[]
```

Collects all suffixes from the doctype map.

- `typeOpts`: the doctype map.
- returns: every declared suffix.

#### `hasAffix()`

```ts
hasAffix(typeOpts: DocOptsIndex, filename: string): [string, string]
```

Splits a filename into its unaffixed base and the affix that matched.

- `typeOpts`: the doctype map.
- `filename`: the name to test.
- returns: `[unfixed, affixed]`, e.g. `['my-entry', 'e.']` for `'e.my-entry'`.

#### `addAffixes()`

```ts
addAffixes(filename: string, prefix: string | undefined, suffix: string | undefined): string
```

Adds affixes to a filename (skipping any already present; placeholder affixes match by regex).

- `filename`: the base name.
- `prefix`: the prefix to apply, if any.
- `suffix`: the suffix to apply, if any.
- returns: the affixed filename, e.g. `'e.my-entry'`.

#### `stripAffixes()`

```ts
stripAffixes(filename: string, prefix: string | undefined, suffix: string | undefined): string
```

Strips affixes from a filename using placeholder-aware regexes.

- `filename`: the affixed name.
- `prefix`: the prefix to strip, if any.
- `suffix`: the suffix to strip, if any.
- returns: the bare name, e.g. `'my-entry'`.

### Placeholders (API)

#### `padZero()`

```ts
padZero(num: number): string
```

Pads a number with a leading zero when below 10 (the date-vocab building block).

- `num`: the number to pad.
- returns: the two-character string, e.g. `'07'`.

#### `convertPlaceholderToRegex()`

```ts
convertPlaceholderToRegex(str: string, kind: 'prefix' | 'suffix', idAlphabet?: string, idSize?: number): RegExp
```

Converts a placeholder pattern into a matching regex (`:id`, `:zettel`, and the date vocab become patterns; literals escape).

- `str`: the affix pattern, e.g. `':date.'`.
- `kind`: anchor at the start (`prefix`) or end (`suffix`).
- `idAlphabet` / `idSize`: the `:id` pattern's alphabet and length (defaults: `CONST.DEFAULT.ID.ALPHABET` / `CONST.DEFAULT.ID.SIZE`).
- returns: the compiled regex, e.g. `/^\d{4}-\d{2}-\d{2}\./`.

#### `fillPlaceholderData()`

```ts
fillPlaceholderData(str: string, data?: PlaceholderData): string
```

Fills a pattern's placeholder tokens from data (first occurrence; the filename-side fill).

- `str`: the pattern, e.g. `':date.daily'`.
- `data`: a `PlaceholderData` (`id`, `date`).
- returns: the filled string, e.g. `'2024-01-15.daily'`.

#### `fillPlaceholderBody()`

```ts
fillPlaceholderBody(body: string, title: string, date?: Date): string
```

Body-side fill: `:title` plus the date vocab, **globally** (headings and repeated tokens all fill; filenames use `fillPlaceholderData`, which replaces only the first occurrence). `:id` is never filled; the durable id is stamped at write-time, into the attr block only.

- `body`: the body text.
- `title`: the note title `:title` fills with.
- `date`: the instant the date vocab fills with (defaults to now).
- returns: the filled body.

```ts
fillPlaceholderBody('# :title\n\n:date', 'My Note', new Date(2024, 0, 15));
// '# My Note\n\n2024-01-15'
```

### Check

Validates doctype and attrtype data for internal consistency. Returns a `CheckResult` with `warnings` (suspicious but not broken) and `errors` (broken invariants).

| Skip name | Level | Description |
|-----------|-------|-------------|
| `sync-pairs` | error | Sync targets must exist and sync back reciprocally |
| `doctype-attrs` | warning | Attrs in doctype definitions should exist in attrtype types |

#### `check()`

```ts
check(docData?: DocTypeData, relData?: AttrTypeData, opts?: CheckOpts): CheckResult
```

Runs all applicable sub-validators.

- `docData`: the doctype data (enables the doctype-attr check).
- `relData`: the attrtype data (enables the sync-pair check).
- `opts`: `skip` lists validator names to omit.
- returns: the merged `CheckResult`.

```ts
const result: CheckResult = check(docData, relData);
// result = {
//   errors:   [{ rule: 'sync-pair-missing', message: '"foo" syncs to "bar" but "bar" does not exist' }],
//   warnings: [{ rule: 'attr-unknown', message: 'Doctype "book" references attr "isbn" which is not in attrtype types' }],
// }
const skipped: CheckResult = check(docData, relData, { skip: ['sync-pairs'] });
```

#### `validateSyncPairs()`

```ts
validateSyncPairs(attrData: AttrTypeData): CheckResult
```

For each type with `sync`, checks the sync partner exists and syncs back. Self-sync (synonym to synonym) is valid.

- `attrData`: the attrtype data.
- returns: a `CheckResult` with `sync-pair-missing` / `sync-pair-broken` errors.

#### `validateDoctypeAttrs()`

```ts
validateDoctypeAttrs(docData: DocTypeData, attrData: AttrTypeData): CheckResult
```

Checks that attrs listed in doctype definitions exist as attrtype types.

- `docData`: the doctype data.
- `attrData`: the attrtype data.
- returns: a `CheckResult` with `attr-unknown` warnings.

#### `validateInstanceAttrs()`

```ts
validateInstanceAttrs(schema: string[], attrData: AttrTypeData, noteAttrs: Record<string, unknown>): CheckResult
```

Validates a note INSTANCE's attrs against its doctype's effective schema (from `actualAttrs`) plus the attrtype definitions. Shape/format only; wiki-reference resolution needs the index and stays consumer-side.

- `schema`: the effective attr-name list.
- `attrData`: the attrtype data.
- `noteAttrs`: the note's parsed attrs.
- returns: a `CheckResult`; a missing expected attr is a warning, a value that doesn't match its declared `type` is an error.

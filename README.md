# almanac-types

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)
[![NPM package](https://img.shields.io/npm/v/@wikibonsai/almanac-types)](https://npmjs.org/package/@wikibonsai/almanac-types)

`almanac-types` is a type system that reads doctypes (`t.doc.toml`) and attrtypes (`t.attr.toml`) with tree information ([`knowtree`](https://github.com/wikibonsai/knowtree)). Supports type resolution, affixes, placeholders, and validation. Both TOML and YAML manifest formats are accepted.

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
- **`icon`**: display symbol. String, e.g. `"🏷"`.
- **`template`**: template file reference (stem; the consumer resolves `<templateDir>/<templatePrefix><template>.md`). Templates are body-first, but MAY open with an attr block, which resolves against the schema instead of doubling up (see [Attr Resolution](#attr-resolution) below).
- **`root`**: root path override. String.
- **`suffix`**: filename suffix. String.
- **`path`**: directory path for this type. String, e.g. `"/books/"`.
- **`prefix`**: filename prefix. String, e.g. `"e."`, `"bk."`, or placeholder `":date."`.
- **`stem`**: filename GENERATOR for nameless creates (daily notes, zettel logs): the base name is `prefix + fill(stem) + suffix`. Literal (`"readme"`) or a placeholder pattern (`":date"`, `":zettel"`). A typed name overrides it. See Affixes / Placeholders.

`t.doc.toml` is flat: a doctype section holds only these keys. The loader drops any other key, a nested table (`[book.scifi]` under `[book]`) included, and reports each one in `warnings` (see [`loadDocTypesFromString()`](#loaddoctypesfromstring)). A dropped key does not count toward `resAttr`, so an `attr` inside a nested table turns nothing on.

Each top level table is a doctype section. A top level key that holds no table, such as `icon = "🏷"` above `[entry]`, belongs to no doctype: the loader drops it and reports it in `warnings` (rule `toplevel-key`, naming the key). A yaml manifest that is not a map at all (a bare string or a list) holds no doctypes and gets one warning (rule `toplevel-map`).

A `prefix`, `suffix` or `stem` goes into a filename, so it can't hold a character a filename can't: a line break, `!`, `#`, `:`, `^`, `|`, `[` or `]` (the same set [wikirefs](https://github.com/wikibonsai/wikirefs) refuses in a `[[filename]]`). The `:` of a placeholder token (`:date`, `:id`, ...) marks the token, so it is not text. `check()` reports each such field as an error (rule `filename-char`, naming the first invalid character), and `resolve()` and `scaffold()` throw on one before they match or build a filename.

#### DocType Resolution

Doctypes are resolved with the following precedence:

1. **`prefix`**: filename starts with the type's prefix
2. **`attr`**: only if `attr` is set for the doctype in `t.doc.toml`. For those types, the metadata key passed to `resolve()` as `attrKey` (default `type`) must equal that doctype's name.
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
- **`size`** / **`alphabet`**: (optional) compute params for `compute = "id"`: nanoid length (default `ID_SIZE`, 21; an integer from 1 to 128, so an id and a name fit in one filename) and custom alphabet (default `ID_ALPHABET`, upper and lower alphanumerics; 1 to 256 filename characters with no path separator, at least 2 of them distinct, since an id lands in a filename under a `:id` affix); `resolveIdFormat()` reads them and throws on a setting outside these bounds; a key the id row does not take (`lenght = 4`) is an `id-row-key` error from `check()`, since the format would otherwise silently fall back to the defaults. The pattern generalizes: each compute-function's params are sibling keys on its row.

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
loadDocTypesFromString(ext: string, content: string): DocTypeData
```

Parses a doctype manifest string directly. No filesystem dependency; safe for browser/bundled environments.

- `ext`: which syntax to parse (`'.toml'`, `'.yaml'`, or `'.yml'`).
- `content`: the manifest text.
- returns: a `DocTypeData`, where `resAttr` says whether any doctype sets `attr` among the keys it keeps (i.e. whether metadata participates in resolution) and `types` is a `DocOptsIndex` of doctypes and their [properties](#doctype-properties). Each doctype keeps only the keys `DocOpts` declares, as written. `warnings` holds one `CheckMessage` per key the loader dropped: rule `doctype-key` names the doctype and a key it does not take, and rule `toplevel-key` names a top level key that holds no table. A manifest that is not a map gets one `toplevel-map` warning instead. `warnings` is absent when the loader drops nothing.

```ts
const docData: DocTypeData = loadDocTypesFromString('.toml', tomlText);
// docData = {
//   resAttr: false,
//   types: {
//     entry: { path: '/bonsai/entries/', icon: '🏷', attrs: ['hypernym', 'synonym'] },
//     book:  { path: '/books/', prefix: 'bk.', attrs: ['title', 'author'] },
//   },
// }
const typo: DocTypeData = loadDocTypesFromString('.toml', '[book]\nprefx = "bk."\n');
// typo = {
//   resAttr: false,
//   types: { book: {} },
//   warnings: [{ rule: 'doctype-key', message: 'doctype "book" drops key "prefx", which a doctype does not take' }],
// }
const stray: DocTypeData = loadDocTypesFromString('.toml', 'icon = "🏷"\n[entry]\nprefix = "e."\n');
// stray = {
//   resAttr: false,
//   types: { entry: { prefix: 'e.' } },
//   warnings: [{ rule: 'toplevel-key', message: 'the manifest drops top level key "icon", which belongs to no doctype' }],
// }
```

#### `loadAttrTypesFromString()`

```ts
loadAttrTypesFromString(ext: string, content: string): AttrTypeData
```

Parses an attrtype manifest string directly. No filesystem dependency; safe for browser/bundled environments.

- `ext`: which syntax to parse (`'.toml'`, `'.yaml'`, or `'.yml'`).
- `content`: the manifest text.
- returns: an `AttrTypeData` map of attr name to its `AttrType` [properties](#attrtype-properties).

```ts
const attrData: AttrTypeData = loadAttrTypesFromString('.toml', tomlText);
// attrData = {
//   antonym:  { sync: 'antonym' },
//   hypernym: { sync: 'hyponym', target: 'entry', color: '#FF0000' },
//   id:       { compute: 'id' },
//   title:    { case: 'lower case' },
// }
```

### Defaults

Constants for consumers that want almanac's defaults instead of wiring their own.

#### `CONST`

The package constants: the manifest filenames, the default manifest paths and the root doctype.

- `CONST.FILE`: the manifest filename a new vault writes, per type: `ATTRTYPE` (`'t.attr.toml'`) and `DOCTYPE` (`'t.doc.toml'`).
- `CONST.FILES`: the manifests a vault may hold, in resolution order, each with its `format` and `ext`: `ATTRTYPE` (`t.attr.toml`, `t.attr.yaml`, `t.attr.yml`) and `DOCTYPE` (`t.doc.toml`, `t.doc.yaml`, `t.doc.yml`).
- `CONST.DEFAULT.PATH`: the manifest paths: `ATTRTYPE` (`'./t.attr.toml'`) and `DOCTYPE` (`'./t.doc.toml'`).
- `CONST.DEFAULT.NODETYPE`: the root doctype name (`'doc'`): the knowtree root and the `resolve()` fallback.

### Default manifests

The default type manifests are plain constants generated from `default/*.toml` at build time (`yarn gen:defaults`; `yarn verify:defaults` gates drift), so the toml files stay the single source and runtime code needs no fs.

#### `DEFAULT_DOC_TOML`

The raw `t.doc.toml` text, embedded at build time.

#### `DEFAULT_ATTR_TOML`

The raw `t.attr.toml` text, embedded at build time.

#### `DEFAULT_DOCTYPES`

The parsed `DocTypeData`: `DEFAULT_DOC_TOML` read by the live loader, `loadDocTypesFromString()`.

#### `DEFAULT_ATTRTYPES`

The parsed `AttrTypeData`: `DEFAULT_ATTR_TOML` read as TOML.

### Resolve

#### `resolve()`

```ts
resolve(typeOpts: DocOptsIndex, filename: string, resolveOpts?: ResolveOpts): string
```

Resolves a filename to its doctype, by precedence: `prefix` > `attr` (if set) > `path`.

- `typeOpts`: the doctype map (`docData.types`).
- `filename`: the note's base name.
- `resolveOpts`: `uri` is the file's uri and `wsDir` the workspace root it resolves against (both needed for the `path` step); `attrs` is the note's metadata (for the `attr` step), and `attrKey` the metadata key holding the doctype (default `'type'`); `idFormat` is the id row's settings a `:id` prefix matches by (see `resolveIdFormat()`; absent, the default format).
- returns: the resolved doctype name, or the default type when no match is found.
- throws: when a doctype's `prefix`, `suffix` or `stem` holds an invalid filename character (see [DocType Properties](#doctype-properties)), before any prefix is matched; the message names the doctype, the field, its text and the character.

```ts
const type: string = resolve(typeOpts, 'e.my-entry');
// type = 'entry'  (matched prefix 'e.')
```

### Ontology

#### `project()`

```ts
project(parents: Record<string, string>, docTypeOpts: DocOptsIndex): Record<string, string[]>
```

Projects the garden knowtree onto the doctype registry: from a node-to-parent map, derive each registered doctype's ancestor CHAIN (nearest-first) among registered doctypes.

- `parents`: node-to-parent filename map (from the tree).
- `docTypeOpts`: the doctype map; only registered names appear in chains.
- returns: a map of doctype name to its ancestor doctype chain.

#### `actualAttrs()`

```ts
actualAttrs(typeOpts: DocOptsIndex, name: string, opts?: ActualAttrsOpts): string[]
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
- `doctype`: accepted and ignored; the result depends on `state` alone.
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
scaffold(docOpts: DocOpts, name: string, scaffoldOpts?: ScaffoldOpts): ScaffoldResult
```

Generates a new note's skeleton from a doctype's `DocOpts`: content-*generation* only; file-*writing* is the caller's job.

- `docOpts`: the doctype's opts; pass the EFFECTIVE attrs (see `actualAttrs`).
- `name`: the base name (affixes + placeholders applied to it).
- `scaffoldOpts`: `placeholder` gives the placeholder data (`id`, `date`) for filename + attr fills; `idFormat` is the id row's settings a `:id` affix matches by, so a name that already carries an id in that format does not gain the affix twice (see `resolveIdFormat()`; absent, the default format); `templateBody` is template content whose opening attr block (YAML frontmatter, CAML attrs, or both) resolves against the schema and leaves the body (see [Attr Resolution](#attr-resolution)); `title` is an explicit title (otherwise derived from the name); `ensureId` forces an `id` line into the block (blank unless `placeholder.id`; the write layer stamps the durable id in place); `camlFormat` serializes the attr block through [caml](https://github.com/wikibonsai/caml)'s `dump` in the vault's style (absent means a simple unaligned hand-format); `attrs` merges caller attrs last (see [Attr Resolution](#attr-resolution)).
- returns: a `ScaffoldResult` (`filename`, resolved `attrs`, template `body` with the attr block stripped, and assembled `content`).
- throws: when the doctype's `prefix`, `suffix` or `stem` holds an invalid filename character (see [DocType Properties](#doctype-properties)), before the filename is built; when the template's frontmatter is not valid YAML (the parser's message included) or not a key map, when a template attr holds a YAML map, when `scaffoldOpts.attrs` gives an `id`, or when `placeholder.date` is an invalid date.

```ts
const res = scaffold(
  { path: '/books/', prefix: 'bk.', attrs: ['title', 'author'] },
  'deep-work',
  {
    placeholder: { id: 'abc123', date: new Date() },
    templateBody: ': author :: TODO\n\n# :title\n',
    title: 'Deep Work',
    ensureId: true,
    camlFormat: { format: 'pretty', prefix: true },
  },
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

Loads a doc's attrs from BOTH engines, the way caml's `load` does for CAML alone: `data` holds the attrs and `content` the rest of the text. `data` merges the two engines, and CAML wins a key held in both. `content` is the text with its CAML attrs removed wherever caml's `load` removes them, and a closed YAML frontmatter block removed with the line breaks below it. The raw `caml` and `yaml` planes serve a caller that needs one syntax, such as a writer that sets a key in the syntax that holds it. A load never throws: a malformed CAML or YAML block degrades THAT plane to empty, so vaults with broken blocks stay readable, and the failure is kept as data in `errors` (one `{ engine, message }` per failed engine, the parser's original message preserved, so a YAML failure names the line inside the block where it fails) so the caller can report it. `errors` is empty when both planes load clean. A closed frontmatter block comes off `content` even when its YAML fails to parse. A frontmatter block is what [twine](https://github.com/wikibonsai/twine-utils)'s `getFrontmatter()` reads: a fence is a line holding `---` alone (`----` or `---x` is not one), line 1 opens the block and the next fence line closes it. An opening fence that no line closes is note text: the note loads no yaml attrs and `errors` carries a `yaml` entry telling the writer that line 1 opens a yaml block that never closes. Only a top-level YAML map yields attrs. A closed block whose YAML is a list loads no yaml attrs and `errors` carries a `yaml` entry saying the frontmatter is a list, not `key: value` attrs. A closed block whose YAML is one scalar (`---\nTitle\n---`) is markdown, a horizontal rule over a setext heading, so the note is all body and nothing is reported. An edit that must keep the attrs byte for byte cuts the text with `splitAttrs` instead.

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
getVal(key: string, content: string, opts?: MutateOpts): string | string[] | undefined
```

Reads a key's value: with `engine`, only that engine; otherwise caml first, yaml fallback (first defined wins). A yaml key is a top level key; a nested key of the same name is not read.

- `key`: the attr key to read.
- `content`: the document text.
- `opts`: engine narrowing.
- returns: the value (string or list), or `undefined` when declared in neither engine (caml counts a valueless `: key ::` as undefined; yaml returns `''` for a blank `key:`).

```ts
getVal('type', ': type :: entry\n\nbody');            // 'entry'
getVal('type', '---\ntype: entry\n---\nbody');        // 'entry' (yaml fallback)
getVal('type', bothDoc, { engine: 'yaml' });          // reads ONLY the frontmatter
```

#### `setVal()`

```ts
setVal(key: string, value: string, content: string, opts?: MutateOpts): string | null
```

Writes a DECLARED key's value; `ifEmpty` = write-once (fill only a blank). Dispatch: `engine` if given, otherwise EVERY engine that declares the key gets the write. A yaml key is a top level key; a nested key of the same name stays as it is. A yaml write replaces the key's whole value, the lines it runs on below the key included (a block scalar, list or map), and a value with lines below its key is not blank.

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

Renames the key token, value preserved. With `engine`, only that engine; otherwise BOTH engines present. A yaml key is a top level key; a nested key of the same name stays as it is.

- `oldKey`: the key to rename.
- `newKey`: the new key name.
- `content`: the document text.
- `opts`: engine narrowing.
- returns: the content (unchanged when no match: a string, not null, mirroring caml's `renameKey`).

```ts
renameKey('type', 'kind', ': type :: entry\n');   // ': kind :: entry\n'
renameKey('type', 'kind', bothDoc);               // renames caml AND yaml
```

#### `mergeKey()`

```ts
mergeKey(oldKey: string, newKey: string, content: string, opts?: MutateOpts): string
```

Renames the key token onto a key the text may already hold, keeping both values (a rename that lands on an existing key would otherwise write a duplicate yaml key, which makes the whole block unreadable). CAML keeps both attr lines, since caml loads repeated keys as one list. YAML folds the old key's value into the existing key as a list, items in document order, and drops the old key's lines: a scalar and a scalar make a block list (`  - item` per line), a scalar joins an existing block or flow list in that list's syntax, and two lists join in the existing key's syntax. Every other line stays as written. A `newKey` the text does not hold is a plain rename (`renameKey`), so one call covers every rename. With `engine`, only that engine; otherwise BOTH engines present.

- `oldKey`: the key to rename.
- `newKey`: the key to rename onto, existing or not.
- `content`: the document text.
- `opts`: engine narrowing.
- returns: the content (unchanged when `oldKey` is absent, or when `oldKey` and `newKey` are the same key).
- throws: when a yaml value is a mapping, a block scalar, a multi-line scalar or a list holding a nested item, naming the key and the shape (`mergeKey: yaml "kind" holds a mapping, not a scalar or a list of scalars`).

```ts
mergeKey('type', 'kind', '---\nkind: a\ntype: b\n---\n');     // '---\nkind:\n  - a\n  - b\n---\n'
mergeKey('type', 'kind', '---\nkind: [a]\ntype: b\n---\n');   // '---\nkind: [a, b]\n---\n'
mergeKey('type', 'kind', ': kind :: a\n: type :: b\n');       // ': kind :: a\n: kind :: b\n'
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

LINE-PRESERVING attr removal: blanks the lines `splitAttrs` puts in the prefix instead of deleting them, so a line-numbered pass (such as a knowtree update) stays accurate. Each blanked line keeps its line break. It also hides attr wikirefs from index-closure link following. An attr further down is body, so it stays.

- `content`: the document text.
- returns: the content with its attr block blanked, the line count preserved.

### Durable id

The write side of the durable caudex node id: ensure a file carries ONE id in its attr block, so the node keeps the same id across rescans and sessions. (`loadAttrs` is the matching read side.) An id is the text written in the file: `checkID` reads it as written, so `007`, `2024-01-01` and `true` keep their text where `loadAttrs` would type them.

The id row of `t.attr.toml` (`id = { compute = "id", alphabet = "...", size = 21 }`) is the one place an id's format is set. `resolveIdFormat()` turns that row into the complete format every minting and matching function uses (`generateId`, `compute`'s `id`, the `:id` placeholder in `convertPlaceholderToRegex`, `resolve`, the affix functions and `scaffold`), and `fitsIdFormat()` is the one check that an id's text fits it.

#### `ID_ATTR`

The attr key the durable id persists under (`'id'`).

#### `ID_ALPHABET`

The id alphabet when the id row sets none (upper + lower alphanumerics).

#### `ID_SIZE`

The id length when the id row sets none (`21`).

#### `resolveIdFormat()`

```ts
resolveIdFormat(settings?: IdFormat): ResolvedIdFormat
```

The complete id format (`{ alphabet, size }`) that an id row's settings resolve to. An absent or empty `alphabet` is `ID_ALPHABET`; an absent `size` is `ID_SIZE`. The id attrtype row itself is accepted as the settings.

- `settings`: `alphabet` and `size`, as the id row carries them.
- returns: the `ResolvedIdFormat`.
- throws: when a setting is not an id format, naming the setting and its value: an `alphabet` that is not a string or is over 256 characters (`resolveIdFormat: id alphabet 5 must be a string of 1 to 256 characters`), holds a character a filename can't hold, the path separators `/` and `\` included (`resolveIdFormat: id alphabet "a/#|" contains "/", "#", "|", invalid filename characters`), or holds fewer than 2 distinct characters (`resolveIdFormat: id alphabet "a" must hold at least 2 distinct characters, or every id is the same`); or a `size` that is not an integer above 0 (`resolveIdFormat: id size "12" must be an integer above 0`) or is over 128 (`resolveIdFormat: id size 300 must be at most 128, so an id and a name fit in one filename`).

#### `fitsIdFormat()`

```ts
fitsIdFormat(text: string, format: ResolvedIdFormat): boolean
```

Whether an id's text fits a format: exactly `size` characters, each from `alphabet`. An id is its text as written, so `007` is checked as three characters. The per doc validator (`validateInstanceAttrs`) warns with rule `id-format` when a doc's id text does not fit its id row's format; nothing rewrites an id that does not fit.

#### `checkID()`

```ts
checkID(engine: AttrEngine, genId: () => string, content: string): CheckIdResult
```

Ensures content carries one durable id in its attr block. An existing id is echoed back untouched and as written (`changed: false`; a yaml `"007"` reads without its quotes); otherwise `genId()` mints one and `injectId` writes it. Pure: `genId` is injected so the caller controls generation. If both engines declare an id and they CONFLICT, that shadow identity surfaces as DATA on `error` (caml-first value on `id`, never thrown). An id that holds several values (a list, or two caml id lines) is left alone too and surfaces on `error` with its first value on `id`, as does a yaml id that resolves only through an explicit tag (`!!int 007`), which reads from its typed value. A note that needs an id while its closed frontmatter can't be read as attrs, because it does not parse or because it is a YAML list, is refused: `content` comes back unchanged, `id` is empty, and `error` says no id is written because the frontmatter can't be read as attrs, with the reason (the parser's message, or that the frontmatter is a list, not `key: value` attrs), since a line written into such a block is not read back as an attr (a caml id beside such a block is read as usual, and nothing is written). A closed block whose YAML is one scalar is markdown, not frontmatter, so the note counts as one with no attr block and `engine` decides which block is created above it.

- `engine`: the attr engine to CREATE a block in when the note has none (`'caml'` | `'yaml'`).
- `genId`: the id generator the caller supplies.
- `content`: the document text.
- returns: a `CheckIdResult` (`{ content, id, changed, error? }`).

#### `injectId()`

```ts
injectId(id: string, engine: AttrEngine, content: string): string
```

Injects an id attr, FORMAT-PRESERVING: fills a blank id in whatever block the note ACTUALLY uses (a caml `: id ::` or a top level yaml `id:` in the leading frontmatter), independent of `engine`, so a stale engine never leaks the other syntax. Only when the note has NO attr block at all does `engine` decide which one to create. A closed block whose YAML is one scalar is markdown, not frontmatter, so it counts as no attr block. A leading frontmatter that can't be read as attrs, because its YAML does not parse or because it is a YAML list, throws (`injectId: no id is written, because the frontmatter can't be read as attrs: <reason>`), since a line written into such a block is not read back as an attr; `checkID` refuses such a note as data before it reaches `injectId`.

- `id`: the id value to write.
- `engine`: which engine to create a block in when the note has none.
- `content`: the document text.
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

The built-in compute registry, compute name to `ComputeFn` (`(ctx, opts?) => string | undefined`): `created` / `modified` / `viewed` / `published`, which share one timestamp fn, plus `id` (nanoid). `open` is not registered: its attr holds a value the note already carries, and `openAttrKey()` names that attr. Register your own computes by passing an extended map to `compute()`:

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

- `date`: the instant to format. An invalid date throws.
- `format`: the token string, e.g. `"YYYY-MM-DD HH:mm:ss"`.
- returns: the formatted string, e.g. `'2020-01-05 09:03:07'`.

#### `formatTimestamp()`

```ts
formatTimestamp(d?: Date): string
```

The canonical caml timestamp (`YYYY-MM-DD HH:mm:ss ±HH:MM`, local time with utc offset): what the computed timestamp attrs (ctime/mtime/vtime) stamp.

- `d`: the instant to format (defaults to now). An invalid date throws.
- returns: the formatted timestamp, e.g. `'2026-09-03 10:04:05 -04:00'`.

#### `generateId()`

```ts
generateId(opts?: IdFormat): string
```

Generates a nanoid in the format the settings resolve to (see `resolveIdFormat()`).

- `opts`: `alphabet` (absent or empty means `ID_ALPHABET`) and `size` (absent means `ID_SIZE`); the id attrtype row is accepted as is.
- returns: the generated id string.
- throws: what `resolveIdFormat()` throws for a setting that is not an id format.

#### `openAttrKey()`

```ts
openAttrKey(attrTypes: AttrTypeData): string
```

The attr NAME bound to the `open` behavior (`compute = "open"`) in the manifest. The keyword is the vault's choice; there is NO default.

- `attrTypes`: the attrtype map.
- returns: the bound attr name, or `''` when none binds it.

Attr-line WRITING is not almanac's job: [caml](https://github.com/wikibonsai/caml)'s `update()` (with `ifEmpty` for write-once seeding) rewrites the document text; almanac supplies the values.

### Affixes

Inspect and manipulate type prefixes and suffixes. These handle both literal strings and placeholder-based patterns (like `:date.`). A `:id` placeholder matches by the id row's format: each function takes the row's settings as `idFormat` (see `resolveIdFormat()`), and matches the default format when none are given.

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
hasAffix(typeOpts: DocOptsIndex, filename: string, idFormat?: IdFormat): [string, string]
```

Splits a filename into its unaffixed base and the affix that matched.

- `typeOpts`: the doctype map.
- `filename`: the name to test.
- `idFormat`: the id row's settings a `:id` placeholder matches by.
- returns: `[unfixed, affixed]`, e.g. `['my-entry', 'e.']` for `'e.my-entry'`.
- throws: what `resolveIdFormat()` throws for a setting that is not an id format.

#### `addAffixes()`

```ts
addAffixes(filename: string, prefix: string | undefined, suffix: string | undefined, idFormat?: IdFormat): string
```

Adds affixes to a filename (skipping any already present; placeholder affixes match by regex).

- `filename`: the base name.
- `prefix`: the prefix to apply, if any.
- `suffix`: the suffix to apply, if any.
- `idFormat`: the id row's settings a `:id` placeholder matches by.
- returns: the affixed filename, e.g. `'e.my-entry'`.
- throws: what `resolveIdFormat()` throws for a setting that is not an id format.

#### `stripAffixes()`

```ts
stripAffixes(filename: string, prefix: string | undefined, suffix: string | undefined, idFormat?: IdFormat): string
```

Strips affixes from a filename using placeholder-aware regexes.

- `filename`: the affixed name.
- `prefix`: the prefix to strip, if any.
- `suffix`: the suffix to strip, if any.
- `idFormat`: the id row's settings a `:id` placeholder matches by.
- returns: the bare name, e.g. `'my-entry'`.
- throws: what `resolveIdFormat()` throws for a setting that is not an id format.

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
convertPlaceholderToRegex(str: string, kind: 'prefix' | 'suffix', idFormat?: IdFormat): RegExp
```

Converts a placeholder pattern into a matching regex (`:id`, `:zettel`, and the date vocab become patterns; literals escape).

- `str`: the affix pattern, e.g. `':date.'`.
- `kind`: anchor at the start (`prefix`) or end (`suffix`).
- `idFormat`: the `:id` pattern's `alphabet` and `size`, resolved through `resolveIdFormat()` (defaults `ID_ALPHABET` / `ID_SIZE`); each alphabet character matches as itself, `-` included.
- returns: the compiled regex, e.g. `/^\d{4}-\d{2}-\d{2}\./`.
- throws: what `resolveIdFormat()` throws for a setting that is not an id format.

#### `fillPlaceholderData()`

```ts
fillPlaceholderData(str: string, data?: PlaceholderData): string
```

Fills a pattern's placeholder tokens from data (first occurrence; the filename-side fill).

- `str`: the pattern, e.g. `':date.daily'`.
- `data`: a `PlaceholderData` (`id`, `date`). An invalid `date` throws.
- returns: the filled string, e.g. `'2024-01-15.daily'`.

#### `fillPlaceholderBody()`

```ts
fillPlaceholderBody(body: string, title: string, date?: Date): string
```

Body-side fill: `:title` plus the date vocab, **globally** (headings and repeated tokens all fill; filenames use `fillPlaceholderData`, which replaces only the first occurrence). `:id` is never filled; the durable id is stamped at write-time, into the attr block only.

- `body`: the body text.
- `title`: the note title `:title` fills with.
- `date`: the instant the date vocab fills with (defaults to now). An invalid date throws.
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
| `id-row` | error | The id row's `alphabet` and `size` must be an id format (rule `id-setting`; the reason `resolveIdFormat()` throws with, as a finding), and an id row that computes an id carries only keys an attrtype row takes (`type`, `sync`, `compute`, `case`, `target`, `color`, `directional`, `alphabet`, `size`): one `id-row-key` error per other key, naming it (`id row key "lenght" is not one an id row takes: ...`) |
| `filename-char` | error | A doctype's `prefix`, `suffix` and `stem` hold only filename characters: no line break, `!`, `#`, `:`, `^`, `\|`, `[` or `]`; a placeholder token's `:` is the token marker (one finding per field, naming the first invalid character; the text `resolve()` and `scaffold()` throw on) |
| `doctype-attrs` | warning | Attrs in doctype definitions should exist in attrtype types |

`check()` runs over the manifests alone; a doc's own attrs are checked by `validateInstanceAttrs()`.

#### `check()`

```ts
check(docData?: DocTypeData, relData?: AttrTypeData, opts?: CheckOpts): CheckResult
```

Runs all applicable sub-validators.

- `docData`: the doctype data (enables the filename-char check, and with `relData` the doctype-attr check).
- `relData`: the attrtype data (enables the sync-pair and id-row checks).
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

#### `validateInstanceAttrs()`

```ts
validateInstanceAttrs(schema: string[], attrData: AttrTypeData, noteAttrs: Record<string, unknown>): CheckResult
```

The per doc check: one doc's attrs against the attrs its doctype carries and the attrtype rows. Wiki targets are not resolved (shape only).

- `schema`: the attrs the doc's doctype carries (`actualAttrs()`).
- `attrData`: the attrtype data.
- `noteAttrs`: the doc's attrs (`loadAttrs(content).data`).
- returns: a `CheckResult`: an attr the schema names that the doc lacks is a warning (`attr-missing`); a value that does not match its row's `type` is an error (`attr-type-mismatch`); an `id` text that does not fit the id row's format is a warning (`id-format`, see `fitsIdFormat()`). An attr outside the schema, or with no attrtype row, is not checked.
- throws: what `resolveIdFormat()` throws when the id row's settings are not an id format; `check()` reports that row as an `id-setting` error.

```ts
const result: CheckResult = validateInstanceAttrs(
  ['title', 'id'],
  { title: { type: 'string' }, id: { compute: 'id', alphabet: 'abc', size: 3 } },
  { title: 'Dune', id: 'abd' },
);
// result = {
//   errors:   [],
//   warnings: [{ rule: 'id-format', message: 'id "abd" does not fit the id format: 3 characters from "abc"' }],
// }
```

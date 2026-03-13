# almanac-types

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![NPM package](https://img.shields.io/npm/v/almanac-types)](https://npmjs.org/package/almanac-types)

Type system (doctypes + reftypes) for [wikibonsai](https://github.com/wikibonsai) projects.

Reads doctypes (`t.doc.toml` or `t.doc.yaml`) and defines the type system with support for type resolution, affixes, and placeholders.

Supports both TOML and YAML formats.

📔 Check your types in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) digital garden.


## Install

```bash
npm install almanac-types
```

## Usage

```typescript
import {
  loadDocTypes,
  resolve,
  hasAffix,
  addAffixes,
  stripAffixes,
  fillPlaceholderData,
  convertPlaceholderToRegex,
  DEFAULT_KIND_OPTS,
} from 'almanac-types';
import type { DocOpts, DocOptsIndex, DocTypeData } from 'almanac-types';

// load doctypes from file
const data: DocTypeData = loadDocTypes('./t.doc.toml');

// separate kinds from types
const kindOpts = data.kind || DEFAULT_KIND_OPTS;
delete data.kind;
const typeOpts: DocOptsIndex = data as DocOptsIndex;

// resolve a filename to a type (precedence: prefix > attr > path)
const type = resolve(typeOpts, 'e.my-entry');
// => 'entry' (if entry type has prefix 'e.')

// affix utilities
const [unfixed, affixed] = hasAffix(typeOpts, 'e.my-entry');
const withPrefix = addAffixes('my-entry', 'e.', undefined);
const stripped = stripAffixes('e.my-entry', 'e.', undefined);

// placeholder utilities
const filled = fillPlaceholderData(':date.daily', {
  date: new Date(2024, 0, 15),
});
// => '2024-01-15.daily'

const regex = convertPlaceholderToRegex(':date.', 'prefix');
// matches '2024-01-15.'
```

## Doctype File Structure

```toml
# t.doc.toml

# kind overrides (optional)
[kind.doc]
color = "#31AF31"

# type definitions
[entry]
prefix = "e."
color = "#FF0000"

[daily]
prefix = ":date."
path = "/daily"
```

## Type Resolution

Types are resolved with the following precedence:
1. **Prefix** — filename starts with the type's prefix
2. **Attr** — file attributes contain the type key
3. **Path** — file is in the type's directory

## License

GPL-3.0

import toml from '@iarna/toml';

import type { DocTypeData, RelTypeData } from './types';
import { loadDocTypesFromString } from './load';


// Default type manifests inlined as strings so they work in bundled
// environments (webpack, esbuild) where fs.readFileSync is unavailable.
// These are the canonical source of truth — the .toml files in src/default/
// mirror these for standalone (non-bundled) consumers.

export const DEFAULT_DOC_TOML: string =
  '# semtree-style type tree\n'
+ 'type_tree = """\n'
+ 'default\n'
+ '  <!-- tree -->\n'
+ '    index\n'
+ '    entry\n'
+ '  <!-- source -->\n'
+ '    book\n'
+ '"""\n'
+ '\n'
+ '[default]\n'
+ 'path   = "/"\n'
+ 'color  = "#31AF31"\n'
+ 'attrs  = [\'title\', \'id\', \'ctime\', \'mtime\', \'vtime\']\n'
+ '\n'
+ '[index]\n'
+ 'path   = "/bonsai/index/"\n'
+ 'prefix = "i."\n'
+ 'emoji  = "\uD83D\uDDC4"\n'
+ 'color  = "#F0C61F"\n'
+ 'attrs  = []\n'
+ '\n'
+ '[entry]\n'
+ 'path   = "/bonsai/entries/"\n'
+ 'emoji  = "\uD83C\uDFF7"\n'
+ 'color  = "#31AF31"\n'
+ 'attrs = [\'hypernym\', \'hyponym\', \'synonym\', \'antonym\']\n'
+ '\n'
+ '[book]\n'
+ 'path   = "/books/"\n'
+ 'prefix = "bk."\n'
+ 'emoji  = "\uD83D\uDCDA"\n'
+ 'attrs  = [\'title\', \'subtitle\', \'author\', \'pdate\']\n'
;

export const DEFAULT_REL_TOML: string =
  '# relationship types\n'
+ '\n'
+ 'types = [\n'
+ '  # name                 kind           computed        sync\n'
+ '  { name = "antonym"   , kind = "attr",                  sync = "antonym"  },\n'
+ '  { name = "author"    , kind = "attr"                                     },\n'
+ '  { name = "ctime"     , kind = "attr", computed = true                    },\n'
+ '  { name = "hypernym"  , kind = "attr",                  sync = "hyponym"  },\n'
+ '  { name = "hyponym"   , kind = "attr",                  sync = "hypernym" },\n'
+ '  { name = "id"        , kind = "attr", computed = true                    },\n'
+ '  { name = "mtime"     , kind = "attr", computed = true                    },\n'
+ '  { name = "open"      , kind = "attr", computed = true                    },\n'
+ '  { name = "pdate"     , kind = "attr"                                     },\n'
+ '  { name = "ptime"     , kind = "attr", computed = true                    },\n'
+ '  { name = "subtitle"  , kind = "attr"                                     },\n'
+ '  { name = "synonym"   , kind = "attr",                  sync = "synonym"  },\n'
+ '  { name = "title"     , kind = "attr"                                     },\n'
+ '  { name = "vtime"     , kind = "attr", computed = true                    },\n'
+ ']\n';

// Parsed objects derived from the inlined strings above.

export const DEFAULT_DOCTYPES: DocTypeData = loadDocTypesFromString(DEFAULT_DOC_TOML, '.toml');

export const DEFAULT_RELTYPES: RelTypeData = toml.parse(DEFAULT_REL_TOML) as unknown as RelTypeData;

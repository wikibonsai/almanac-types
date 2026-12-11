/**
 * GENERATED from default/t.doc.toml + t.attr.toml by generate.ts; do not edit
 * regen: `yarn gen:defaults` (drift gate: `yarn verify:defaults`)
 */

import toml from '@iarna/toml';

import type { DocTypeData, AttrTypeData } from '../lib/types';
import { loadDocTypesFromString } from '../lib/schema/load';

/* eslint-disable @stylistic/max-len -- embedded manifests, aligned comment columns */

/** raw text of the default doctype manifest (t.doc.toml), embedded at build time */
export const DEFAULT_DOC_TOML: string =
  '#\n'
+ '# doctypes\n'
+ '#\n'
+ '\n'
+ '# [name]\n'
+ '#! identifiers\n'
+ '# icon     = "📜"\n'
+ '# color    = "#F0C611"\n'
+ '#! path + file\n'
+ '# path     = "/"\n'
+ '# prefix   = "i."\n'
+ '# stem     = ":date"\n'
+ '# suffix   = "-md"\n'
+ '#! ontology\n'
+ "# attrs    = ['title', 'id', 'ctime', 'mtime', 'vtime']\n"
+ '\n'
+ '# default doctype\n'
+ '\n'
+ '[doc]\n'
+ 'color  = "#31AF31"\n'
+ 'path   = "/"\n'
+ 'stem   = ":zettel"\n'
+ "attrs  = ['title', 'id', 'ctime', 'mtime', 'vtime']\n"
+ '\n'
+ '# tree-related doctypes\n'
+ '\n'
+ '[index]\n'
+ '# icon = "🪵" ; tree.trunk\n'
+ 'icon   = "🗄"\n'
+ 'path   = "/tree/index/"\n'
+ 'prefix = "i."\n'
+ 'color  = "#F0C61F"\n'
+ 'attrs  = []\n'
+ '\n'
+ '[entry]\n'
+ '# icon  = "🍃"; tree.leaf\n'
+ 'icon   = "🏷"\n'
+ 'color  = "#31AF31"\n'
+ 'path   = "/tree/entries/"\n'
+ "attrs = ['hypernym', 'hyponym', 'synonym', 'antonym']\n"
+ '\n'
+ '#  doctypes\n'
+ '\n'
+ '[template]\n'
+ 'icon   = "🧩"\n'
+ 'color  = "#F8F0E3"\n'
+ 'path   = "/template/"\n'
+ 'prefix = "t."\n'
+ 'attrs  = []\n'
+ '\n'
+ '# commonly expected doctypes\n'
+ '\n'
+ '[daily-note]\n'
+ 'icon   = "📆"\n'
+ 'path   = "/daily-note/"\n'
+ "attrs  = ['title', 'id', 'ctime', 'mtime', 'vtime']\n"
+ '\n'
+ '# custom doctypes\n'
+ '\n'
+ '[book]\n'
+ 'icon   = "📚"\n'
+ 'path   = "/books/"\n'
+ 'prefix = "bk."\n'
+ "attrs  = ['title', 'subtitle', 'author', 'pdate']\n";

/** raw text of the default attrtype manifest (t.attr.toml), embedded at build time */
export const DEFAULT_ATTR_TOML: string =
  '#\n'
+ '# attrtypes\n'
+ '#\n'
+ '\n'
+ '#            type                compute                format/case        sync               target              color\n'
+ 'antonym  = { type = "string",                                              sync = "antonym"                                      }\n'
+ 'author   = { type = "string"                                                                                                     }\n'
+ 'ctime    = { type = "timestamp", compute = "created"                                                                             }\n'
+ 'def      = { type = "string"                                                                                                     }\n'
+ 'hypernym = { type = "wiki",                                                sync = "hyponym",  target = "entry"                   }\n'
+ 'hyponym  = { type = "wiki",                                                sync = "hypernym", target = "entry"                   }\n'
+ '# nanoid opts ride the row as compute params (sibling keys, like `case` on title);\n'
+ '# `alphabet` omitted = ID_ALPHABET (upper and lower alphanumerics); `size` omitted = ID_SIZE.\n'
+ 'id       = { type = "string",    compute = "id",      size = 21                                                                  }\n'
+ 'mtime    = { type = "timestamp", compute = "modified"                                                                            }\n'
+ 'open     = { type = "string",    compute = "open"                                                                                }\n'
+ 'pdate    = { type = "date"                                                                                                       }\n'
+ 'ptime    = { type = "timestamp", compute = "published"                                                                           }\n'
+ 'subtitle = { type = "string"                                                                                                     }\n'
+ 'synonym  = { type = "wiki",                                                 sync = "synonym"                                     }\n'
+ 'title    = { type = "string",                           case = "lower case"                                                      }\n'
+ 'vtime    = { type = "timestamp", compute = "viewed"                                                                              }\n';

/* eslint-enable @stylistic/max-len */

/** the default doctype manifest, parsed through the live loader */
export const DEFAULT_DOCTYPES: DocTypeData = loadDocTypesFromString('.toml', DEFAULT_DOC_TOML);

/** the default attrtype manifest, parsed */
export const DEFAULT_ATTRTYPES: AttrTypeData =
  toml.parse(DEFAULT_ATTR_TOML) as unknown as AttrTypeData;

/** GENERATED from default/t.doc.toml + t.attr.toml by generate.ts; do not edit. Regen: `yarn gen:defaults` (drift gate: `yarn verify:defaults`). */

import toml from '@iarna/toml';

import type { DocTypeData, AttrTypeData } from '../lib/types';
import { loadDocTypesFromString } from '../lib/schema/load';

/** Raw text of the default doctype manifest (t.doc.toml), embedded at build time. */
export const DEFAULT_DOC_TOML: string = `# doctypes: flat sections. the type hierarchy is read from the garden semtree
# (projected onto the doctype nodes) at load time.

# [name]
#! identifiers
# icon     = "📜"
# color    = "#F0C611"
#! path + file
# path     = "/"
# prefix   = "i."
# stem     = ":date"
# suffix   = "-md"
#! ontology
# template = "{{name}}.md"
# node     = "t.name"
# attrs    = ['title', 'id', 'ctime', 'mtime', 'vtime']

[doc]
color  = "#31AF31"
path   = "/"
stem   = ":zettel"
attrs  = ['title', 'id', 'ctime', 'mtime', 'vtime']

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

# template is a doc ROLE, not a substrate kind (see design--doc-roles.md);
# a doctype ROW is its honest home.
# prefix precedence means \`t.*\` files resolve to this type.
[template]
icon   = "🧩"
color  = "#F8F0E3"
path   = "/template/"
prefix = "t."
attrs  = []

# todo: should example types be added by default?

[book]
icon   = "📚"
path   = "/books/"
prefix = "bk."
attrs  = ['title', 'subtitle', 'author', 'pdate']

[daily-note]
icon   = "📆"
path   = "/daily-note/"
attrs  = ['title', 'id', 'ctime', 'mtime', 'vtime']
`;

/** Raw text of the default attrtype manifest (t.attr.toml), embedded at build time. */
export const DEFAULT_ATTR_TOML: string = `# attrtypes

#            type                compute                format/case        sync               target              color
antonym  = { type = "string",                                              sync = "antonym"                                      }
author   = { type = "string"                                                                                                     }
ctime    = { type = "timestamp", compute = "created"                                                                             }
def      = { type = "string"                                                                                                     }
hypernym = { type = "wiki",                                                sync = "hyponym",  target = "entry"                   }
hyponym  = { type = "wiki",                                                sync = "hypernym", target = "entry"                   }
# nanoid opts ride the row as compute params (sibling keys, like \`case\` on title);
# \`alphabet\` omitted = nanoid default url-safe set.
id       = { type = "string",    compute = "id",      size = 21                                                                  }
mtime    = { type = "timestamp", compute = "modified"                                                                            }
open     = { type = "string",    compute = "open"                                                                                }
pdate    = { type = "date"                                                                                                       }
ptime    = { type = "timestamp", compute = "published"                                                                           }
subtitle = { type = "string"                                                                                                     }
synonym  = { type = "wiki",                                                 sync = "synonym"                                     }
title    = { type = "string",                           case = "lower case"                                                      }
vtime    = { type = "timestamp", compute = "viewed"                                                                              }
`;

/** The default doctype manifest, parsed through the live loader. */
export const DEFAULT_DOCTYPES: DocTypeData = loadDocTypesFromString(DEFAULT_DOC_TOML, '.toml');

/** The default attrtype manifest, parsed. */
export const DEFAULT_ATTRTYPES: AttrTypeData = toml.parse(DEFAULT_ATTR_TOML) as unknown as AttrTypeData;

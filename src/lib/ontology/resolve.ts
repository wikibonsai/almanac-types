import type { DocOpts, DocOptsIndex, IdFormat } from '../types';
import { CONST } from '../const';
import { convertPlaceholderToRegex } from '../gen/placeholder';


/** what resolve reads beyond the filename: the file's place and attrs, and the id row's settings */
export interface ResolveOpts {
  /** the file's URI/path, for path-based resolution with `wsDir` */
  uri?: string;
  /** the workspace folder, for path-based resolution with `uri` */
  wsDir?: string;
  /** the file's attributes, for attr-based resolution */
  attrs?: Record<string, any>;
  /** the attribute key to check; default `type` */
  attrKey?: string;
  /** the id row's settings a `:id` prefix matches by (resolveIdFormat); absent, the default */
  idFormat?: IdFormat;
}

/**
 * resolve a filename to a type name; precedence: prefix > attr > path (the longest path wins);
 * no doctypes or no match gives CONST.DEFAULT.NODETYPE
 *
 * `typeOpts` holds doctypes only, not kinds; `filename` comes without its extension
 */
export function resolve(
  typeOpts: DocOptsIndex,
  filename: string,
  resolveOpts: ResolveOpts = {},
): string {
  const { uri, wsDir, attrs, idFormat }: ResolveOpts = resolveOpts;
  const attrKey: string = resolveOpts.attrKey ?? 'type';
  if (!typeOpts || Object.keys(typeOpts).length === 0) {
    return CONST.DEFAULT.NODETYPE;
  }
  const entries: [string, DocOpts][] = Object.entries(typeOpts);
  // prefix check (highest precedence): any doctype's prefix beats every attr or path match
  for (const [type, opts] of entries) {
    if (opts.prefix) {
      const prefix: string = opts.prefix;
      const filenameContainsPrefix: boolean = (filename.indexOf(prefix) === 0);
      const placeholderRegex: RegExp = convertPlaceholderToRegex(prefix, 'prefix', idFormat);
      const filenameContainsPrefixWithPlaceholder: boolean = placeholderRegex.test(filename);
      if (filenameContainsPrefix || filenameContainsPrefixWithPlaceholder) {
        return type;
      }
    }
  }
  // attr check (second precedence): only reads attrs when this type opts in
  if (attrs) {
    for (const [type, opts] of entries) {
      if (opts.attr && (attrs[attrKey] === type)) {
        return type;
      }
    }
  }
  // path check (lowest precedence)
  const paths: [string, string][] = [];
  for (const [type, opts] of entries) {
    if (uri && opts.path && wsDir) {
      const typeDirPath: string = wsDir.endsWith('/')
                                ? wsDir + opts.path.replace(/^\//, '')
                                : wsDir + '/' + opts.path.replace(/^\//, '');
      if (uri.indexOf(typeDirPath) === 0) {
        paths.push([type, typeDirPath]);
      }
    }
  }
  // return type with most specific path
  if (paths.length > 0) {
    return paths.reduce((a, b) => a[1].length > b[1].length ? a : b)[0];
  }
  return CONST.DEFAULT.NODETYPE;
}

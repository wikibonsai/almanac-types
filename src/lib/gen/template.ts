/**
 * whether `path` is a template file (`<templateDir>/<templatePrefix><name>.md`): folder AND prefix
 * AND `.md`, the folder matched as whole path segments (`/template/` ≠ `/templates/`)
 *
 * stamping ids or syncing titles in one corrupts the lines that new notes copy from it
 */
export function isTemplate(path: string, templateDir: string, templatePrefix: string): boolean {
  if (!path.endsWith('.md')) return false;
  const basename: string = path.split('/').pop() ?? '';
  if (templatePrefix.length > 0 && !basename.startsWith(templatePrefix)) return false;
  const folder: string = templateDir.replace(/^\/+|\/+$/g, '');
  if (folder.length === 0) return true;  // root folder config: prefix alone decides
  return path.includes('/' + folder + '/');
}

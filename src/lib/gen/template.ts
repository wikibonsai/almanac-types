/**
 * Is this a template file (`<templateDir>/<templatePrefix><name>.md`)? Stamping ids
 * or syncing titles in one corrupts the lines that new notes copy from it.
 *
 * Requires folder AND prefix AND `.md`: a README kept inside the template folder, or
 * a `t.`-prefixed file elsewhere, stays live. The folder matches as whole path
 * segments (`/template/` ≠ `/not-template/` ≠ `/templates/`).
 */
export function isTemplate(path: string, templateDir: string, templatePrefix: string): boolean {
  if (!path.endsWith('.md')) return false;
  const basename: string = path.split('/').pop() ?? '';
  if (templatePrefix.length > 0 && !basename.startsWith(templatePrefix)) return false;
  const folder: string = templateDir.replace(/^\/+|\/+$/g, '');
  if (folder.length === 0) return true;  // root folder config: prefix alone decides
  return path.includes('/' + folder + '/');
}

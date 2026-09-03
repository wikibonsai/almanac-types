/**
 * Template-file predicate — the "mention, not use" gate.
 *
 * Template files (`<templateDir>/<templatePrefix><name>.md`) LOOK like live vault
 * content, but their attr lines and `:placeholder` tokens are quoted material for
 * notes yet to be created. Computed-attr behaviors that treat them as live docs
 * corrupt them: id/timestamp stamping fills skeleton lines meant to stay blank
 * (which spawned notes would then inherit), and title sync-on-rename rewrites
 * template bodies. Call-sites (FileOps.create/renameFileWithSync, documents.save)
 * consult this predicate and skip those behaviors.
 *
 * Requires dir AND prefix AND `.md` — a README kept inside the template dir, or a
 * `t.`-prefixed file elsewhere, stays live. The dir matches as whole path
 * segments (`/template/` ≠ `/not-template/` ≠ `/templates/`).
 */
export function isTemplateFile(path: string, templateDir: string, templatePrefix: string): boolean {
  if (!path.endsWith('.md')) return false;
  const basename: string = path.split('/').pop() ?? '';
  if (templatePrefix.length > 0 && !basename.startsWith(templatePrefix)) return false;
  const dir: string = templateDir.replace(/^\/+|\/+$/g, '');
  if (dir.length === 0) return true;  // root-dir config: prefix alone decides
  return path.includes('/' + dir + '/');
}

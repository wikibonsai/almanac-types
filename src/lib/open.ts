/**
 * "Open attr" behavior — detecting attr values that are OS-openable external URIs.
 * (The which-attr-is-open config resolution + the render-side marking stay with the
 * consumer; this is the value-openability predicate.)
 */

// explicit scheme so a vault-relative href or a bare wikiref is never mistaken for an
// OS-open target. file = local/media, http(s) = web, mailto = mail.
const OPENABLE_URI: RegExp = /^(?:file|https?|mailto):/i;

/** whether a value is an OS-openable URI (explicit scheme). */
export function isOpenableUri(value: string): boolean {
  return OPENABLE_URI.test(value.trim());
}

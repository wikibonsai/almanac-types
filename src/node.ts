/**
 * Node.js entry point — re-exports everything from main plus fs-dependent APIs.
 * Import from '@wikibonsai/almanac/node' for the full API.
 */
export * from './index';
export { loadDocTypes, loadAttrTypes } from './lib/schema/load-fs';

// fs-dependent: default type manifests parsed from src/default/*.toml (single source)
export {
  DEFAULT_DOC_TOML,
  DEFAULT_ATTR_TOML,
  DEFAULT_DOCTYPES,
  DEFAULT_ATTRTYPES,
} from './lib/schema/defaults-node';

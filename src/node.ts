/**
 * Node.js entry point — re-exports everything from main plus the default
 * type manifests (fs-read from the package's own src/default/*.toml).
 * Import from '@wikibonsai/almanac-types/node' for the full API.
 */
export * from './index';

// fs-dependent: default type manifests parsed from src/default/*.toml (single source)
export {
  DEFAULT_DOC_TOML,
  DEFAULT_ATTR_TOML,
  DEFAULT_DOCTYPES,
  DEFAULT_ATTRTYPES,
} from './lib/schema/defaults-node';

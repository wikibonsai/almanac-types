/**
 * Node.js entry point — re-exports everything from main plus fs-dependent APIs.
 * Import from '@wikibonsai/almanac/node' for the full API.
 */
export * from './index';
export { loadDocTypes, loadRelTypes } from './lib/load-fs';

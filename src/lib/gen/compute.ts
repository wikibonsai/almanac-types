/**
 * `compute` attrs: attrs bound to a built-in behavior via `compute = "…"` in t.attr.toml.
 * Derivations (timestamps, id) produce a value the caller stamps. Writing values into
 * content and deciding when to run (create / save / view) stay with the caller.
 */
import { formatTimestamp } from './timestamp';
import { generateId } from '../attr/id';
import { DEFAULT_ATTRTYPES } from '../../default/defaults';
import type { AttrTypeData } from '../types';

// types

/** runtime inputs a compute fn may need; the CALLER supplies them (almanac never
 *  reads the clock). */
export interface ComputeContext {
  /** the instant to stamp; the timestamp computes return undefined without it. */
  date?: Date;
}

/** per-attr params: the sibling keys a t.attr.toml row may carry
 *  (`id = { compute = "id", size = 21 }`). All optional, so a row IS the opts. */
export interface ComputeOpts {
  /** nanoid alphabet (id); empty/absent → nanoid's url-safe default. */
  alphabet?: string;
  /** nanoid length (id); absent → ID_SIZE. */
  size?: number;
}

/** a compute fn: ctx + the row's params → the value, or undefined when the ctx lacks
 *  what it needs. */
export type ComputeFn = (ctx: ComputeContext, opts?: ComputeOpts) => string | undefined;

// registry

function computeTimestamp(ctx: ComputeContext): string | undefined {
  if (!ctx.date) { return undefined; }
  if (isNaN(ctx.date.getTime())) {
    throw new Error('compute: invalid date');
  }
  return formatTimestamp(ctx.date);
}

function computeId(_ctx: ComputeContext, opts?: ComputeOpts): string {
  // rows come from user toml, so junk params (`size = "12"`) are possible
  const size: number | undefined = (typeof opts?.size === 'number') ? opts.size : undefined;
  const alphabet: string | undefined =
    (typeof opts?.alphabet === 'string') ? opts.alphabet : undefined;
  return generateId({ alphabet, size });
}

/**
 * The built-in computes, name → fn. Register more by passing an extended map
 * (`{ ...DEFAULT_COMPUTES, name: fn }`) to `compute()`.
 */
export const DEFAULT_COMPUTES: Readonly<Record<string, ComputeFn>> = {
  created: computeTimestamp,
  modified: computeTimestamp,
  viewed: computeTimestamp,
  published: computeTimestamp,
  id: computeId,
};

/**
 * The values for every attr row whose compute is in `computes`, each computed off the
 * one `ctx`. The registry passed IS the selection: `DEFAULT_COMPUTES` runs them all, a
 * create path passes `{ created, modified, viewed }`, a save path `{ modified }`. A fn
 * that lacks what it needs (no `ctx.date`) skips its row. Empty `attrTypes` (an
 * unconfigured vault) → almanac's default attr types.
 */
export function compute(
  attrTypes: AttrTypeData,
  ctx: ComputeContext,
  computes: Readonly<Record<string, ComputeFn>> = DEFAULT_COMPUTES,
): Record<string, string> {
  const rows: AttrTypeData = (Object.keys(attrTypes).length > 0) ? attrTypes : DEFAULT_ATTRTYPES;
  const values: Record<string, string> = {};
  for (const [key, row] of Object.entries(rows)) {
    const name: string | undefined = row?.compute;
    if (!name || !Object.prototype.hasOwnProperty.call(computes, name)) { continue; }
    const value: string | undefined = computes[name](ctx, row);
    if (value !== undefined) { values[key] = value; }
  }
  return values;
}

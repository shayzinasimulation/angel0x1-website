// src/lib/accept.ts
// RFC 9110 §12.5.1 proactive content negotiation for the Accept header.
//
// The site is static (`output: 'static'`), so there is no request-time middleware.
// Negotiation is therefore decided at the Vercel routing layer, which can only
// regex-match a header — it cannot compare q-values. This module is the real
// parser used by the one on-demand endpoint that markdown requests are routed to,
// so `Accept: text/markdown;q=0.1, text/html;q=0.9` correctly loses to HTML.
//
// Pure functions, no I/O — unit-tested in accept.test.ts.

export const MARKDOWN_TYPE = 'text/markdown';
export const HTML_TYPE = 'text/html';

/** What the client should be served for a given Accept header. */
export type Variant = 'markdown' | 'html' | 'unacceptable';

interface MediaRange {
  type: string;
  subtype: string;
  q: number;
  /** Specificity for tie-breaks: exact type/subtype > type/* > */
  specificity: number;
}

/**
 * Parse one Accept media range. Returns null when the range is syntactically
 * unusable or carries an out-of-range/NaN q value, so callers can skip it.
 */
function parseRange(raw: string): MediaRange | null {
  const parts = raw.split(';');
  const mime = parts[0]?.trim().toLowerCase();
  if (!mime) return null;

  const slash = mime.indexOf('/');
  if (slash < 1 || slash === mime.length - 1) return null; // need "type/subtype"
  const type = mime.slice(0, slash);
  const subtype = mime.slice(slash + 1);

  // q defaults to 1 when absent (RFC 9110 §12.4.2). Only the *first* q parameter
  // counts; anything after it is an accept-ext and must not be read as q.
  let q = 1;
  for (let i = 1; i < parts.length; i++) {
    const [k, ...rest] = parts[i]!.split('=');
    if (k?.trim().toLowerCase() !== 'q') continue;
    const parsed = Number.parseFloat(rest.join('=').trim());
    if (!Number.isFinite(parsed)) return null;
    q = Math.min(1, Math.max(0, parsed));
    break;
  }

  const specificity = type === '*' ? 0 : subtype === '*' ? 1 : 2;
  return { type, subtype, q, specificity };
}

/**
 * Best match for `type/subtype`, considering wildcards.
 *
 * `q` is -1 when nothing matches at all, which is distinct from a q=0 explicit
 * rejection. `exact` records whether the type was named outright (`text/markdown`)
 * rather than merely swept up by a wildcard range — the caller needs that
 * distinction, because a bare catch-all Accept must not be read as a request
 * for markdown.
 */
function matchFor(
  ranges: MediaRange[],
  type: string,
  subtype: string,
): { q: number; exact: boolean } {
  let q = -1;
  let bestSpecificity = -1;
  let exact = false;
  for (const r of ranges) {
    const matches =
      (r.type === '*' && r.subtype === '*') ||
      (r.type === type && r.subtype === '*') ||
      (r.type === type && r.subtype === subtype);
    if (!matches) continue;
    if (r.specificity === 2) exact = true;
    // A more specific range overrides a broader one even if its q is lower —
    // `*/*;q=1, text/markdown;q=0` must reject markdown.
    if (r.specificity > bestSpecificity) {
      bestSpecificity = r.specificity;
      q = r.q;
    } else if (r.specificity === bestSpecificity && r.q > q) {
      q = r.q;
    }
  }
  return { q, exact };
}

/**
 * Decide which representation to serve.
 *
 * - `markdown`     — markdown is acceptable and at least as preferred as HTML
 * - `html`         — HTML is preferred, or no Accept header was sent
 * - `unacceptable` — the client accepts neither; caller should answer 406
 */
export function negotiate(accept: string | null | undefined): Variant {
  // No Accept (or empty) means "anything" per RFC 9110 §12.5.1 — serve the
  // browser representation, which is what an unspecific client expects.
  if (!accept || !accept.trim()) return 'html';

  const ranges = accept
    .split(',')
    .map(parseRange)
    .filter((r): r is MediaRange => r !== null);

  if (ranges.length === 0) return 'html'; // unparseable — don't punish the client

  const md = matchFor(ranges, 'text', 'markdown');
  const html = matchFor(ranges, 'text', 'html');

  // q=0 (or no matching range) means "not acceptable".
  const mdOk = md.q > 0;
  const htmlOk = html.q > 0;

  // Neither representation is acceptable → caller answers 406. Covers both
  // `application/pdf` and a deliberate `text/markdown;q=0`.
  if (!mdOk && !htmlOk) return 'unacceptable';
  if (!mdOk) return 'html';
  if (!htmlOk) return 'markdown'; // HTML explicitly refused

  // Both acceptable → highest q wins (RFC 9110 §12.5.1). On an exact tie,
  // markdown only wins if the client *named* it: a client sending a bare
  // catch-all is expressing no preference, and HTML is the canonical
  // representation, so serving markdown there would surprise it.
  if (md.q > html.q) return 'markdown';
  if (md.q < html.q) return 'html';
  return md.exact ? 'markdown' : 'html';
}

/**
 * True when the header expresses any interest in markdown. Mirrors the
 * coarse regex used in vercel.json, and is the cheap pre-check before
 * running full negotiation.
 */
export function mentionsMarkdown(accept: string | null | undefined): boolean {
  return !!accept && accept.toLowerCase().includes(MARKDOWN_TYPE);
}

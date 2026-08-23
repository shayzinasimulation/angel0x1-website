import type { APIRoute } from 'astro';
import { negotiate } from '../lib/accept.ts';
import {
  findPage,
  normalizePath,
  notFoundMarkdown,
  notAcceptableMarkdown,
} from '../lib/agent-pages.ts';

// On-demand catch-all: the ONLY route that reads a request header.
//
// It must be a catch-all rather than a fixed /agent path. Vercel's Build Output
// rewrite hands the function the ORIGINAL request path (/about, /, /nope), and
// Astro's SSR router only knows non-prerendered routes — a fixed /agent route
// would therefore never match /about, and Astro would answer with its own HTML
// 404. Verified on a preview deploy: /agent worked when called directly, while a
// rewritten /about returned Astro's 404 instead of this handler's markdown.
//
// Browsers never reach here: the injected route only matches when the Accept
// header names text/markdown, so HTML traffic is served as prerendered static
// files at the edge and this function is not invoked.
export const prerender = false;

/**
 * `Vary` is the whole point of the acceptmarkdown.com requirement: without it a
 * shared cache that stored the HTML variant could hand it to an agent asking for
 * markdown. Accept-Encoding is included because compression also varies.
 */
const VARY = 'Accept, Accept-Encoding';

const MARKDOWN = 'text/markdown; charset=utf-8';

function markdownResponse(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': MARKDOWN,
      Vary: VARY,
      // Same caching posture as the static HTML: revalidate, but let the edge
      // hold a copy. The markdown variant has its own cache key because the
      // rewrite sends it to a different destination than the HTML.
      'Cache-Control': 'public, max-age=0, must-revalidate',
      // These bodies are generated, never user content, but be explicit.
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/**
 * The path the client asked for.
 *
 * As a catch-all this route receives the original path directly, so
 * `url.pathname` is authoritative. `x-agent-path` (set by the route's header
 * transform) and `?p=` are accepted as overrides, which is how the handler is
 * exercised in tests and when called explicitly.
 */
function originalPath(request: Request, url: URL): string {
  return (
    request.headers.get('x-agent-path') || url.searchParams.get('p') || url.pathname
  );
}

export const GET: APIRoute = async ({ request, url }) => {
  const path = normalizePath(originalPath(request, url));
  const accept = request.headers.get('accept');

  const variant = negotiate(accept);

  // The client accepts neither representation we can produce.
  if (variant === 'unacceptable') {
    return markdownResponse(notAcceptableMarkdown(path), 406);
  }

  const page = findPage(path);

  // Unknown path: a real 404, with a markdown body listing every route so the
  // agent can recover instead of probing. Same treatment whichever variant won.
  if (!page) {
    return markdownResponse(notFoundMarkdown(path), 404);
  }

  if (variant === 'markdown') {
    return markdownResponse(page.markdown, 200);
  }

  // HTML won on q-values despite the header mentioning markdown (e.g.
  // `text/markdown;q=0.1, text/html;q=0.9`). Serve the real HTML by fetching
  // this deployment's own static file with an Accept that cannot match the
  // markdown rewrite, so there is no request loop.
  const htmlUrl = new URL(path, url.origin);
  const upstream = await fetch(htmlUrl, {
    headers: { Accept: 'text/html' },
    redirect: 'follow',
  });
  const headers = new Headers(upstream.headers);
  headers.set('Vary', VARY);
  headers.delete('content-encoding'); // body is already decoded by fetch
  headers.delete('content-length');
  return new Response(upstream.body, { status: upstream.status, headers });
};

/** Agents sometimes probe with HEAD before GET; answer it the same way. */
export const HEAD: APIRoute = async (ctx) => {
  const res = await GET(ctx);
  return new Response(null, { status: res.status, headers: res.headers });
};

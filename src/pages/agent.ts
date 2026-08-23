import type { APIRoute } from 'astro';
import { negotiate } from '../lib/accept.ts';
import {
  findPage,
  normalizePath,
  notFoundMarkdown,
  notAcceptableMarkdown,
} from '../lib/agent-pages.ts';

// On-demand: this is the one route that must read a request header. The site is
// otherwise fully static, and browsers never reach here — vercel.json only
// rewrites to this endpoint when the Accept header mentions text/markdown, so
// HTML traffic keeps hitting prerendered files at the edge.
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

export const GET: APIRoute = async ({ request, url }) => {
  // The rewrite passes the original path through ?p= because the endpoint's own
  // pathname is /agent. Fall back to the real pathname when called directly.
  const requested = url.searchParams.get('p') ?? url.pathname;
  const path = normalizePath(requested);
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

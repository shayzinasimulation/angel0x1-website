import type { APIRoute, GetStaticPaths } from 'astro';
import { AGENT_PAGES } from '../lib/agent-pages.ts';

// Prerendered markdown twins of every page: /index.md, /about.md, /contact.md,
// /privacy.md, /terms.md. These are what llms.txt links to, and they let an agent
// fetch markdown with no content negotiation at all — a plain GET is enough.
//
// Astro writes the body to a static file; the Content-Type for *.md is set in
// vercel.json, because response headers from a prerendered endpoint are not
// preserved in the build output.

export const getStaticPaths: GetStaticPaths = () =>
  AGENT_PAGES.map((page) => ({
    // '/' becomes 'index' so the emitted file is /index.md.
    params: { slug: page.path === '/' ? 'index' : page.path.replace(/^\//, '') },
    props: { markdown: page.markdown },
  }));

export const GET: APIRoute = ({ props }) =>
  new Response((props as { markdown: string }).markdown, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });

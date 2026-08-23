import type { APIRoute } from 'astro';
import { buildLlmsTxt } from '../lib/llms-txt.ts';

// Prerendered to /llms.txt at build time from the same registry that generates
// the markdown pages, so the index can never link a page that does not exist.
// Content-Type is set in vercel.json (static endpoint headers are not preserved).
export const GET: APIRoute = () =>
  new Response(buildLlmsTxt(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });

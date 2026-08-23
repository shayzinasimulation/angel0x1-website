import type { APIRoute } from 'astro';
import { SITE } from '../config/site.ts';
import { AGENT_PAGES } from '../lib/agent-pages.ts';

// Generated from the same page registry as llms.txt and the .md files, so a new
// page cannot appear in one index and be missing from another. Replaces the
// hand-maintained public/sitemap.xml.
//
// lastmod is build-relative for pages whose copy changes with the site, and is
// intentionally coarse (date only) — sitemaps accept W3C date or datetime.

/** Per-path crawl hints. Anything absent falls back to the monthly default. */
const HINTS: Record<string, { changefreq: string; priority: string }> = {
  '/': { changefreq: 'daily', priority: '1.0' },
  '/about': { changefreq: 'monthly', priority: '0.5' },
  '/contact': { changefreq: 'monthly', priority: '0.5' },
  '/privacy': { changefreq: 'monthly', priority: '0.3' },
  '/terms': { changefreq: 'monthly', priority: '0.3' },
};

export const GET: APIRoute = () => {
  // Build date, so lastmod advances whenever the site is redeployed.
  const lastmod = new Date().toISOString().slice(0, 10);

  const urls = AGENT_PAGES.map((page) => {
    const hint = HINTS[page.path] ?? { changefreq: 'monthly', priority: '0.5' };
    return (
      `  <url><loc>${SITE.domain}${page.path}</loc>` +
      `<lastmod>${lastmod}</lastmod>` +
      `<changefreq>${hint.changefreq}</changefreq>` +
      `<priority>${hint.priority}</priority></url>`
    );
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};

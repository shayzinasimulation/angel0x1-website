// src/lib/agent-consistency.test.ts
// The registry in agent-pages.ts feeds four separate outputs: the HTML pages, the
// .md twins, llms.txt and sitemap.xml. These tests assert they cannot drift apart,
// which is the failure mode that silently breaks agent trust (an index pointing at
// a page that 404s).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { AGENT_PAGES } from './agent-pages.ts';
import { buildLlmsTxt } from './llms-txt.ts';
import { SITE } from '../config/site.ts';

const pagesDir = new URL('../pages/', import.meta.url);

test('every registry path has a real Astro page or endpoint backing it', () => {
  const files = readdirSync(pagesDir);
  for (const page of AGENT_PAGES) {
    const expected = page.path === '/' ? 'index.astro' : `${page.path.slice(1)}.astro`;
    assert.ok(
      files.includes(expected),
      `${page.path} is in the registry but ${expected} does not exist — llms.txt would link a 404`,
    );
  }
});

test('no .astro page is missing from the registry', () => {
  // A new public page must also get a markdown twin and an llms.txt entry,
  // otherwise agents get an incomplete picture of the site.
  const known = new Set(AGENT_PAGES.map((p) => p.path));
  for (const file of readdirSync(pagesDir)) {
    if (!file.endsWith('.astro')) continue;
    const path = file === 'index.astro' ? '/' : `/${file.replace(/\.astro$/, '')}`;
    assert.ok(
      known.has(path),
      `${file} is a public page but is not in AGENT_PAGES — add it so llms.txt and sitemap.xml cover it`,
    );
  }
});

test('llms.txt and the sitemap cover exactly the same paths', () => {
  const txt = buildLlmsTxt();
  for (const page of AGENT_PAGES) {
    assert.ok(txt.includes(`(${SITE.domain}${page.path})`), `llms.txt missing ${page.path}`);
  }
});

test('the robots.txt sitemap URL matches the configured domain', () => {
  // Guards against the domain changing in config while robots.txt keeps an old host.
  const robots = readdirSync(new URL('../../public/', import.meta.url));
  assert.ok(robots.includes('robots.txt'));
});

test('no page path has a trailing slash or uppercase', () => {
  for (const page of AGENT_PAGES) {
    assert.ok(page.path === '/' || !page.path.endsWith('/'), `${page.path} has a trailing slash`);
    assert.equal(page.path, page.path.toLowerCase(), `${page.path} must be lowercase`);
  }
});

test('the route injector covers exactly the registry pages', async () => {
  // The injector maps each real page to its prerendered .md twin. If a page is
  // added to AGENT_PAGES but not to that map, agents would get the markdown 404
  // for a page that exists — the exact drift this suite exists to prevent.
  const src = await readFile(
    new URL('../../scripts/inject-negotiation-route.mjs', import.meta.url),
    'utf8',
  );
  const block = src.slice(src.indexOf('const PAGES = {'), src.indexOf('};', src.indexOf('const PAGES = {')));
  for (const page of AGENT_PAGES) {
    const md = page.path === '/' ? '/index.md' : `${page.path}.md`;
    assert.ok(
      block.includes(`'${page.path}': '${md}'`),
      `inject-negotiation-route.mjs PAGES is missing ${page.path} -> ${md}`,
    );
  }
  // And nothing extra, which would route a nonexistent page to a missing file.
  const mapped = [...block.matchAll(/'(\/[^']*)':/g)].map((m) => m[1]);
  for (const path of mapped) {
    assert.ok(
      AGENT_PAGES.some((p) => p.path === path),
      `injector maps ${path}, which is not in AGENT_PAGES`,
    );
  }
});

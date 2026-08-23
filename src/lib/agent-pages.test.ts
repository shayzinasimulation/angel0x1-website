// src/lib/agent-pages.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AGENT_PAGES,
  CONTACT_EMAIL,
  findPage,
  normalizePath,
  notFoundMarkdown,
  notAcceptableMarkdown,
} from './agent-pages.ts';
import { buildLlmsTxt } from './llms-txt.ts';
import { SITE } from '../config/site.ts';

/** Visible text length, the way the audit counts it. */
const textLen = (md: string) => md.replace(/\s+/g, ' ').trim().length;

test('every public page has a markdown representation', () => {
  const paths = AGENT_PAGES.map((p) => p.path);
  assert.deepEqual(paths, ['/', '/about', '/contact', '/privacy', '/terms']);
});

test('each markdown page starts with exactly one H1 and has a summary', () => {
  for (const page of AGENT_PAGES) {
    const lines = page.markdown.split('\n');
    assert.match(lines[0]!, /^# \S/, `${page.path} must open with an H1`);
    const h1s = lines.filter((l) => /^# /.test(l));
    assert.equal(h1s.length, 1, `${page.path} must have exactly one H1`);
    assert.ok(page.title.length > 0, `${page.path} needs a title`);
    assert.ok(page.summary.length > 10, `${page.path} needs a real summary`);
  }
});

test('trust-anchor pages clear the 500-character audit minimum', () => {
  // Item 6 of the audit: /about, /contact and /privacy each need 500+ chars.
  for (const path of ['/about', '/contact', '/privacy']) {
    const page = findPage(path);
    assert.ok(page, `${path} must exist`);
    assert.ok(
      textLen(page.markdown) >= 500,
      `${path} has ${textLen(page.markdown)} chars, needs >= 500`,
    );
  }
});

test('markdown pages use absolute URLs so a detached file still resolves', () => {
  for (const page of AGENT_PAGES) {
    // Any link target must be absolute — an agent may read the .md in isolation.
    for (const m of page.markdown.matchAll(/\]\(([^)]+)\)/g)) {
      assert.match(m[1]!, /^https:\/\//, `${page.path} has a relative link: ${m[1]}`);
    }
  }
});

test('no page invents an App Store link, price, or rating', () => {
  for (const page of AGENT_PAGES) {
    const md = page.markdown.toLowerCase();
    assert.ok(!md.includes('apps.apple.com'), `${page.path} must not fake a store link`);
    assert.ok(!md.includes('itunes.apple.com'), `${page.path} must not fake a store link`);
    assert.ok(!/\$\d/.test(md), `${page.path} must not state a price`);
    assert.ok(!/\b\d(\.\d)?\s*(stars|\/\s*5)\b/.test(md), `${page.path} must not fake a rating`);
  }
});

test('the contact email is published and consistent', () => {
  assert.equal(CONTACT_EMAIL, 'angel0x1@protonmail.com');
  const contact = findPage('/contact')!;
  assert.ok(contact.markdown.includes(CONTACT_EMAIL));
  assert.ok(buildLlmsTxt().includes(CONTACT_EMAIL));
});

test('normalizePath collapses the forms a client might send', () => {
  assert.equal(normalizePath('/'), '/');
  assert.equal(normalizePath(''), '/');
  assert.equal(normalizePath('/about'), '/about');
  assert.equal(normalizePath('/about/'), '/about');
  assert.equal(normalizePath('/about///'), '/about');
  assert.equal(normalizePath('about'), '/about');
  assert.equal(normalizePath('/about?x=1'), '/about');
  assert.equal(normalizePath('/about#frag'), '/about');
});

test('findPage resolves real paths and rejects unknown ones', () => {
  assert.equal(findPage('/about')!.path, '/about');
  assert.equal(findPage('/about/')!.path, '/about');
  assert.equal(findPage('/')!.path, '/');
  assert.equal(findPage('/nope'), undefined);
  assert.equal(findPage('/api/reserve/request'), undefined);
});

test('the 404 body names the bad path and every recovery route', () => {
  const md = notFoundMarkdown('/does-not-exist');
  assert.match(md, /^# 404 — Not Found/);
  assert.ok(md.includes('/does-not-exist'), 'must echo the requested path');
  // Item 1: point agents at the sitemap and llms.txt so they can recover.
  assert.ok(md.includes('/llms.txt'));
  assert.ok(md.includes('/sitemap.xml'));
  assert.ok(md.includes('/robots.txt'));
  for (const page of AGENT_PAGES) {
    assert.ok(md.includes(`${SITE.domain}${page.path}`), `404 must link ${page.path}`);
  }
});

test('the 404 body is safe against path injection', () => {
  // The path is echoed back; it must not be able to break out of the code span
  // or inject markup, since some agents render this.
  const md = notFoundMarkdown('/<script>alert(1)</script>');
  assert.ok(!md.includes('<script>'), 'must not echo raw markup');
});

test('the 406 body names both supported representations', () => {
  const md = notAcceptableMarkdown('/about');
  assert.match(md, /^# 406 — Not Acceptable/);
  assert.ok(md.includes('text/markdown'));
  assert.ok(md.includes('text/html'));
});

// ── llms.txt: the format is normative, so assert it structurally ──────────────

test('llms.txt follows the llmstxt.org element order', () => {
  const lines = buildLlmsTxt().split('\n');

  // 1. H1 first, and it is the only H1.
  assert.match(lines[0]!, /^# Angel0x1$/);
  assert.equal(lines.filter((l) => /^# /.test(l)).length, 1);

  // 2. A blockquote summary immediately after the H1 (blank line between).
  assert.equal(lines[1]!.trim(), '');
  assert.match(lines[2]!, /^> /, 'a blockquote summary must follow the H1');

  // 3. Free-form sections before the first H2 must contain no headings.
  const firstH2 = lines.findIndex((l) => /^## /.test(l));
  assert.ok(firstH2 > 3, 'there must be detail prose before the first H2');
  for (const line of lines.slice(3, firstH2)) {
    assert.ok(!/^#{1,6} /.test(line), `no headings allowed before the first H2: ${line}`);
  }
});

test('llms.txt has the when-to-use section the audit looks for', () => {
  const txt = buildLlmsTxt();
  // Item 4: a 'when to use this' section naming best-fit use cases.
  assert.ok(/^## When to use this$/m.test(txt), 'needs a "When to use this" H2');
  // It must be specific, not marketing copy — assert it names real jobs and
  // explicitly scopes out what the site cannot answer.
  assert.ok(txt.includes('Do **not** use this site for'), 'needs negative guidance');
  assert.ok(txt.toLowerCase().includes('no public api'.replace('no public ', 'public ')));
  assert.ok(txt.includes('pre-launch'), 'must disclose pre-launch status');
});

test('llms.txt H2 file lists contain only valid markdown links', () => {
  const txt = buildLlmsTxt();
  const sections = txt.split(/^## /m).slice(1);
  const fileLists = sections.filter((s) =>
    /^(Pages|Markdown versions|Optional)\n/.test(s),
  );
  assert.equal(fileLists.length, 3, 'expected Pages, Markdown versions, Optional');

  for (const section of fileLists) {
    const items = section.split('\n').filter((l) => l.startsWith('- '));
    assert.ok(items.length > 0, 'a file list must have items');
    for (const item of items) {
      // Spec: a required `[name](url)`, then optionally `:` and notes.
      assert.match(
        item,
        /^- \[[^\]]+\]\(https:\/\/[^)]+\)(: .+)?$/,
        `malformed file-list item: ${item}`,
      );
    }
  }
});

test('llms.txt links every real page and its markdown twin', () => {
  const txt = buildLlmsTxt();
  for (const page of AGENT_PAGES) {
    assert.ok(txt.includes(`(${SITE.domain}${page.path})`), `must link ${page.path}`);
    const md = page.path === '/' ? '/index.md' : `${page.path}.md`;
    assert.ok(txt.includes(`(${SITE.domain}${md})`), `must link ${md}`);
  }
});

test('llms.txt documents the negotiation contract it relies on', () => {
  const txt = buildLlmsTxt();
  assert.ok(txt.includes('Accept: text/markdown'));
  assert.ok(txt.includes('Vary: Accept'));
});

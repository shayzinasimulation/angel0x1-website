// src/lib/accept.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { negotiate, mentionsMarkdown } from './accept.ts';

test('no Accept header serves HTML (RFC 9110: absent means anything)', () => {
  assert.equal(negotiate(null), 'html');
  assert.equal(negotiate(undefined), 'html');
  assert.equal(negotiate(''), 'html');
  assert.equal(negotiate('   '), 'html');
});

test('markdown-only Accept serves markdown', () => {
  assert.equal(negotiate('text/markdown'), 'markdown');
  assert.equal(negotiate('text/markdown; charset=utf-8'), 'markdown');
  // case-insensitive per RFC 9110
  assert.equal(negotiate('TEXT/MARKDOWN'), 'markdown');
});

test('a real browser Accept serves HTML', () => {
  const chrome =
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8';
  assert.equal(negotiate(chrome), 'html');
});

test('q-values decide when both are acceptable', () => {
  // markdown preferred
  assert.equal(negotiate('text/markdown;q=0.9, text/html;q=0.1'), 'markdown');
  // HTML preferred — the case a CDN regex cannot get right
  assert.equal(negotiate('text/markdown;q=0.1, text/html;q=0.9'), 'html');
  // exact tie goes to markdown
  assert.equal(negotiate('text/markdown;q=0.5, text/html;q=0.5'), 'markdown');
  assert.equal(negotiate('text/markdown, text/html'), 'markdown');
});

test('q=0 is an explicit rejection', () => {
  // markdown explicitly rejected and nothing else named → 406, same category as
  // `application/pdf`: the client named only things we do not serve.
  assert.equal(negotiate('text/markdown;q=0'), 'unacceptable');
  assert.equal(negotiate('text/markdown;q=0, text/html'), 'html');
  assert.equal(negotiate('text/markdown, text/html;q=0'), 'markdown');
  // both rejected → 406
  assert.equal(negotiate('text/markdown;q=0, text/html;q=0'), 'unacceptable');
  // rejected but a wildcard still accepts something → HTML
  assert.equal(negotiate('text/markdown;q=0, */*'), 'html');
});

test('wildcards express no preference and yield HTML', () => {
  // `*/*` and `text/*` must NOT trigger markdown — curl and many crawlers send
  // these, and the HTML page is the canonical representation.
  assert.equal(negotiate('*/*'), 'html');
  assert.equal(negotiate('text/*'), 'html');
  // the realistic agent header: markdown named, catch-all fallback, equal q →
  // the named type wins the tie
  assert.equal(negotiate('text/markdown, */*'), 'markdown');
  // but a *lower* explicit q loses to the q=1.0 that text/html inherits from
  // `*/*` — that is correct RFC 9110 §12.5.1 arithmetic, not a quirk
  assert.equal(negotiate('*/*, text/markdown;q=0.9'), 'html');
  // a specific range overrides a broader one even when its q is lower
  assert.equal(negotiate('*/*;q=1, text/markdown;q=0'), 'html');
  // markdown matches via text/* and HTML is explicitly refused → markdown is
  // the only acceptable representation left
  assert.equal(negotiate('text/*;q=1, text/html;q=0'), 'markdown');
});

test('unsupported-only Accept is unacceptable (caller answers 406)', () => {
  assert.equal(negotiate('application/pdf'), 'unacceptable');
  assert.equal(negotiate('image/png, application/zip'), 'unacceptable');
  assert.equal(negotiate('application/json'), 'unacceptable');
});

test('malformed ranges degrade to HTML rather than erroring', () => {
  assert.equal(negotiate('garbage'), 'html');
  assert.equal(negotiate('/'), 'html');
  assert.equal(negotiate('text/'), 'html');
  assert.equal(negotiate('/markdown'), 'html');
  assert.equal(negotiate(',,,'), 'html');
  // a bad q invalidates only that range
  assert.equal(negotiate('text/markdown;q=abc, text/html'), 'html');
});

test('q is clamped and only the first q parameter counts', () => {
  assert.equal(negotiate('text/markdown;q=5'), 'markdown'); // clamps to 1
  assert.equal(negotiate('text/markdown;q=-1'), 'unacceptable'); // clamps to 0 → rejected
  assert.equal(negotiate('text/markdown;q=-1, text/html'), 'html');
  // trailing accept-ext must not be read as a second q
  assert.equal(negotiate('text/markdown;q=1;foo=q=0'), 'markdown');
});

test('whitespace and ordering are irrelevant', () => {
  assert.equal(negotiate('  text/html ;q=0.9 ,  text/markdown ;q=1.0 '), 'markdown');
  assert.equal(negotiate('text/html;q=1.0,text/markdown;q=0.9'), 'html');
});

test('mentionsMarkdown mirrors the coarse vercel.json regex', () => {
  assert.equal(mentionsMarkdown('text/markdown'), true);
  assert.equal(mentionsMarkdown('TEXT/MARKDOWN;q=0.2'), true);
  assert.equal(mentionsMarkdown('text/html'), false);
  assert.equal(mentionsMarkdown(null), false);
  assert.equal(mentionsMarkdown(''), false);
});

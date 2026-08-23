// scripts/inject-negotiation-route.mjs
//
// Adds markdown content-negotiation routes to the Vercel Build Output config after
// `astro build` has written it.
//
// Design forced by three constraints, each established empirically rather than
// assumed:
//
// 1. It cannot live in vercel.json. Rewrite destinations there resolve against the
//    filesystem, and the SSR function is not a file. On a preview deploy an
//    unconditional rewrite to a real static file worked, while the identical
//    rewrite aimed at the function fell through to the 404 catch-all.
// 2. It cannot be an Astro integration. @astrojs/vercel writes
//    .vercel/output/config.json from its own astro:build:done hook, after every
//    user integration hook, so the file does not exist while integrations run.
//    Confirmed by a polling hook that timed out.
// 3. The SSR function cannot serve the real pages. Vercel invokes it with the
//    original path and Astro's router only knows non-prerendered routes, so
//    prerendered pages shadow a catch-all. Reproduced locally against the built
//    function: every real page returned Astro's HTML 404 while an unknown path
//    correctly returned the markdown body.
//
// So each concern is routed to whatever can actually serve it:
//   • the five real pages -> their prerendered .md twins (pure static, no cold start)
//   • every other path    -> the SSR function, for the markdown 404 / 406 body
//
// Both groups sit ahead of the `handle: filesystem` phase so they win over the
// prerendered HTML, and both are gated on an Accept condition, so a browser never
// matches them and keeps being served static HTML at the edge.

import { readFile, writeFile } from 'node:fs/promises';

const CONFIG = new URL('../.vercel/output/config.json', import.meta.url);

// Path -> prerendered markdown twin. Mirrors AGENT_PAGES in src/lib/agent-pages.ts;
// a test asserts the two stay in step.
const PAGES = {
  '/': '/index.md',
  '/about': '/about.md',
  '/contact': '/contact.md',
  '/privacy': '/privacy.md',
  '/terms': '/terms.md',
};

// Names text/markdown, but not with an explicit q=0 rejection.
//
// A CDN regex cannot compare q-values, so for these five static paths a request
// that names markdown at all receives markdown. The one case this gets wrong —
// markdown named at a strictly lower q than text/html — is handled correctly by
// the function for every other path, and is listed as a known limitation in the
// change summary rather than papered over.
const WANTS_MARKDOWN = '.*text/markdown(?!\\s*;\\s*q=0(?:\\.0+)?(?:\\s|,|$)).*';

const ROUTES = [
  ...Object.entries(PAGES).map(([path, md]) => ({
    src: `^${path === '/' ? '/' : path}/?$`,
    has: [{ type: 'header', key: 'accept', value: WANTS_MARKDOWN }],
    dest: md,
    headers: { Vary: 'Accept, Accept-Encoding' },
  })),
  {
    // Dot-free paths only, so /llms.txt, /sitemap.xml, /robots.txt and the .md
    // files keep serving as themselves even under Accept: text/markdown.
    src: '^/([^.]*)$',
    has: [{ type: 'header', key: 'accept', value: '.*text/markdown.*' }],
    dest: '_render',
  },
];

const config = JSON.parse(await readFile(CONFIG, 'utf8')); // throws if build did not run

if (!Array.isArray(config.routes)) {
  throw new Error('unexpected Build Output config: routes[] missing');
}

// Idempotent — a rebuild must not stack duplicates.
const ours = new Set(ROUTES.map((r) => r.src));
config.routes = config.routes.filter((r) => !ours.has(r.src));

const fsPhase = config.routes.findIndex((r) => r.handle === 'filesystem');
config.routes.splice(fsPhase === -1 ? 0 : fsPhase, 0, ...ROUTES);

await writeFile(CONFIG, `${JSON.stringify(config, null, 2)}\n`);

// Verify, so item 3 cannot silently regress on a future adapter upgrade.
const verify = JSON.parse(await readFile(CONFIG, 'utf8'));
const fsAt = verify.routes.findIndex((r) => r.handle === 'filesystem');
for (const route of ROUTES) {
  const at = verify.routes.findIndex((r) => r.src === route.src);
  if (at === -1) throw new Error(`negotiation route missing after write: ${route.src}`);
  if (fsAt !== -1 && at > fsAt) {
    throw new Error(`negotiation route must precede the filesystem phase: ${route.src}`);
  }
}
if (!verify.routes.some((r) => r.dest === '_render')) {
  throw new Error('adapter no longer emits a _render function — negotiation would break');
}
console.log(
  `[negotiation] injected ${ROUTES.length} routes before filesystem phase (at ${fsAt})`,
);

// scripts/inject-negotiation-route.mjs
//
// Adds the markdown content-negotiation route to the Vercel Build Output config
// after `astro build` has written it.
//
// Why this is not in vercel.json: rewrites there resolve their `destination`
// against the filesystem. `/agent` exists only as a serverless function inside the
// adapter's own route table, never as a file, so a vercel.json rewrite pointing at
// it falls through to the 404 catch-all. This was verified on a preview deploy —
// an unconditional rewrite to a real static file worked, the identical rewrite
// aimed at /agent returned the HTML 404.
//
// Why not an Astro integration: @astrojs/vercel writes .vercel/output/config.json
// from its own `astro:build:done` hook, which runs after every user integration
// hook, so there is no in-build moment when the file exists and can be amended.
//
// Placing the route in the same table as the function, ahead of the
// `handle: filesystem` phase, means `dest` resolves and the `has` condition is
// evaluated at the edge before any cache lookup. Requests without
// `Accept: text/markdown` never match and keep being served as prerendered HTML.

import { readFile, writeFile } from 'node:fs/promises';

const CONFIG = new URL('../.vercel/output/config.json', import.meta.url);

// Two routes are needed, and the order matters.
//
// 1. Rewrite the request PATH to /agent, carrying the original path in a request
//    header (not the query string — Vercel drops the query on this rewrite, which
//    a preview probe confirmed: search was empty while the header survived).
//    `continue: true` means routing proceeds with the new path instead of
//    treating this as a final destination.
// 2. The adapter's own `^/agent/?$ -> _render` rule then matches the rewritten
//    path and invokes the function.
//
// `dest` cannot point at "/agent" as a final destination: without `continue` it is
// resolved against the filesystem, where no such file exists, and the request falls
// through to the 404 catch-all. Verified on preview — the function was never
// reached, because its response is always text/markdown and the observed response
// was Astro's HTML 404.
const ROUTES = [
  {
    // Any dot-free path except /agent itself. Dotted paths are excluded so
    // /llms.txt, /sitemap.xml, /robots.txt and the .md twins serve as themselves
    // even under Accept: text/markdown.
    src: '^/(?!agent(?:/|$))([^.]*)$',
    has: [{ type: 'header', key: 'accept', value: '.*text/markdown.*' }],
    // Preserve what the client actually asked for before the path is rewritten.
    transforms: [
      {
        type: 'request.headers',
        op: 'set',
        target: { key: 'x-agent-path' },
        args: '/$1',
      },
    ],
    dest: '/agent',
    check: true,
  },
];

const raw = await readFile(CONFIG, 'utf8'); // throws loudly if the build did not run
const config = JSON.parse(raw);

if (!Array.isArray(config.routes)) {
  throw new Error('unexpected Build Output config: routes[] missing');
}

// Idempotent — a rebuild must not stack duplicates.
const ours = new Set(ROUTES.map((r) => r.src));
config.routes = config.routes.filter((r) => !ours.has(r.src));

const fsPhase = config.routes.findIndex((r) => r.handle === 'filesystem');
config.routes.splice(fsPhase === -1 ? 0 : fsPhase, 0, ...ROUTES);

await writeFile(CONFIG, `${JSON.stringify(config, null, 2)}\n`);

// Fail the build if the routes are absent or mis-ordered, so item 3 cannot
// silently regress on a future adapter upgrade.
const verify = JSON.parse(await readFile(CONFIG, 'utf8'));
const fsAt = verify.routes.findIndex((r) => r.handle === 'filesystem');
for (const route of ROUTES) {
  const at = verify.routes.findIndex((r) => r.src === route.src);
  if (at === -1) throw new Error(`negotiation route missing after write: ${route.src}`);
  if (fsAt !== -1 && at > fsAt) {
    throw new Error(`negotiation route must precede the filesystem phase: ${route.src}`);
  }
}
// The adapter must still expose /agent as a function for the rewrite to land on.
if (!verify.routes.some((r) => r.src === '^/agent/?$' && r.dest === '_render')) {
  throw new Error('adapter no longer routes /agent to _render — negotiation would 404');
}
console.log(
  `[negotiation] injected ${ROUTES.length} route(s) before filesystem phase (at ${fsAt})`,
);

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

const ROUTE = {
  // Any dot-free path: the real pages, plus unknown paths, which must reach the
  // function to receive the markdown 404 body. Excluding dotted paths keeps
  // /llms.txt, /sitemap.xml, /robots.txt and the .md twins serving as themselves
  // even when an agent sends Accept: text/markdown.
  //
  // /agent itself is excluded, otherwise `check: true` re-entry would match this
  // same rule again and rewrite /agent to /agent?p=/agent.
  src: '^/(?!agent(?:/|$))([^.]*)$',
  has: [{ type: 'header', key: 'accept', value: '.*text/markdown.*' }],
  dest: '/agent?p=/$1',
  // Without `check`, the rewritten path is treated as final and resolved against
  // the filesystem — where /agent does not exist, producing a 404. `check: true`
  // re-runs the filesystem and rewrite phases so the adapter's own
  // `^/agent/?$ -> _render` rule matches and the function actually runs. This was
  // the missing piece: the route fired but its destination never resolved.
  check: true,
};

const raw = await readFile(CONFIG, 'utf8'); // throws loudly if the build did not run
const config = JSON.parse(raw);

if (!Array.isArray(config.routes)) {
  throw new Error('unexpected Build Output config: routes[] missing');
}

// Idempotent — a rebuild must not stack duplicates.
config.routes = config.routes.filter((r) => r.src !== ROUTE.src);

const fsPhase = config.routes.findIndex((r) => r.handle === 'filesystem');
config.routes.splice(fsPhase === -1 ? 0 : fsPhase, 0, ROUTE);

await writeFile(CONFIG, `${JSON.stringify(config, null, 2)}\n`);

// Fail the build if the route is not actually present, so item 3 cannot
// silently regress on a future adapter upgrade.
const verify = JSON.parse(await readFile(CONFIG, 'utf8'));
const injected = verify.routes.find((r) => r.src === ROUTE.src);
if (!injected?.has?.[0]?.value) {
  throw new Error('negotiation route missing after write');
}
const before = verify.routes.findIndex((r) => r.src === ROUTE.src);
const fsAt = verify.routes.findIndex((r) => r.handle === 'filesystem');
if (fsAt !== -1 && before > fsAt) {
  throw new Error('negotiation route must precede the filesystem phase');
}
console.log(
  `[negotiation] route injected at index ${before} (filesystem phase at ${fsAt})`,
);

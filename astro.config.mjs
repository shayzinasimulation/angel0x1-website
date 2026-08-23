// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Static-first: every marketing page is prerendered HTML (fast, cacheable, nothing
// to leak). Only the waitlist endpoints and the markdown-negotiation endpoint opt
// into on-demand rendering (`export const prerender = false`) so they run as
// isolated serverless functions where a storage secret can live in the host env —
// never in the client bundle.
//
// The Accept-based route that sends markdown requests to /agent is added to the
// Vercel Build Output config by scripts/inject-negotiation-route.mjs, which runs
// as part of `npm run build`. It cannot live in vercel.json (rewrites there resolve
// destinations against the filesystem, and /agent is a function, not a file) nor in
// an Astro integration (the adapter writes that config after all integration hooks).
export default defineConfig({
  output: 'static',
  adapter: vercel(),
  site: 'https://angel0x1.fun',
  build: { inlineStylesheets: 'never' }, // external CSS → CSP can forbid inline scripts/styles cleanly
  devToolbar: { enabled: false },
});

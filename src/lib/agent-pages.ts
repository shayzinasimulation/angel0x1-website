// src/lib/agent-pages.ts
// The markdown representation of each public page, plus the agent-facing files
// (llms.txt, the 404 recovery body) generated from the same data.
//
// One source of truth: `src/pages/[...slug].md.ts` emits these as static `.md`
// files at build time, and `src/pages/agent.ts` serves them for
// `Accept: text/markdown` requests. Keeping them here means the markdown can
// never drift from the llms.txt index that links to it.
//
// Content rule: only claims the HTML pages already make. Nothing invented —
// agents cross-check these against the rendered pages.

import { SITE } from '../config/site.ts';

/** Where a human or agent can actually reach a person. Verified deliverable. */
export const CONTACT_EMAIL = 'angel0x1@protonmail.com';

export interface AgentPage {
  /** Public URL path, no trailing slash except root. */
  path: string;
  /** Human title, reused as the markdown H1 and the llms.txt link text. */
  title: string;
  /** One-line summary for the llms.txt link note. */
  summary: string;
  /** Full markdown body, including the H1. */
  markdown: string;
}

const HOME = `# Angel0x1 — the journal that reads you forward

> A private, on-device AI journal for iOS. It reads your own past entries and
> shows you where you are heading. Nothing ever leaves your phone.

Angel0x1 is a journaling app that runs entirely on your device. It reads back
what you have already written — with on-device retrieval over your own encrypted
entries — and surfaces the recurring words, themes and moods you cannot see from
the inside, plus a projected trajectory of where the writing is taking you.

## What it does

- **Reads your own past entries.** On-device retrieval over months of your
  writing, not generic advice about people in general.
- **Finds what you keep saying.** Counts recurring words, moods and themes
  across months and tells you which one is loudest.
- **Projects a trajectory.** Draws the line you have been walking and where it
  ends up if nothing changes.
- **Local model hub.** Apple Intelligence or any on-device model you prefer —
  Gemma, Qwen, Llama, Phi. Swap whenever.
- **On-device voice input.** Speak an entry; it is transcribed locally.
- **Asks the real question.** Every prompt traces back to a line you actually
  wrote.

## Privacy

Entries, AI reflections, moods, embeddings, voice transcriptions and the
on-device model of your patterns are encrypted with AES-256-GCM and never
transmitted. The key lives in the device keychain. There is no account, and no
server exists that could read your writing.

## Status

Pre-launch. iOS. The first ${SITE.cap.toLocaleString()} people to reserve a spot
get 1 month of Angel0x1 free at launch. Reserving takes an email address and a
6-digit confirmation code, and stores a salted one-way hash of your IP for abuse
prevention — never the address itself.

## Links

- Reserve a spot: ${SITE.domain}/
- About: ${SITE.domain}/about
- Contact: ${SITE.domain}/contact
- Privacy Policy: ${SITE.domain}/privacy
- Terms of Use: ${SITE.domain}/terms
`;

const ABOUT = `# About Angel0x1

> An independent, pre-launch iOS journaling app built around one idea: the most
> useful reader of your writing is your own past writing.

Angel0x1 is a private journal with an on-device AI that reads your entries back
to you. It is built and maintained by a small independent team in the United
States, and it is not backed by an advertising business, so there is no reason
for it to collect anything it does not need.

## Why it exists

Most journaling apps are a text box with a date on it. Most AI chat apps forget
you between sessions and answer from general knowledge about people rather than
knowledge about you. Angel0x1 sits in the gap: it keeps every entry, reads across
months of them, and tells you what it noticed. Day one it knows nothing. By week
six it can finish your sentence, because it has read everything you wrote in
March and has not forgotten it.

## How it is built

Everything runs locally. Retrieval over your entries, the reflections, the
recurring-word counts, the trajectory projection and the voice transcription all
execute on the phone. Entries are encrypted at rest with AES-256-GCM and the key
is held in the device keychain. There is no account system and no server that can
read your writing — not because it is policy, but because the architecture never
sends it anywhere.

You choose the model. Apple Intelligence works out of the box, and a local model
hub lets you run Gemma, Qwen, Llama or Phi instead. None of them phone home.

## What it is not

It is not a therapist, a crisis service, or a medical device. Its reflections are
generated text about your own writing and should not be treated as professional
advice. It is also not a cloud product with an on-device mode — there is no cloud
component to fall back to.

## Status and availability

Angel0x1 is pre-launch on iOS. There is no App Store link yet and no public
pricing beyond the launch offer: the first ${SITE.cap.toLocaleString()} people to
reserve a spot receive 1 month free at launch. Progress is posted publicly on
Instagram and X as it is built.

## Reach us

Email ${CONTACT_EMAIL} — see ${SITE.domain}/contact for what to expect.
`;

const CONTACT = `# Contact Angel0x1

> Email ${CONTACT_EMAIL}. One small independent team, United States. No phone
> line and no support ticket system.

## Email

**${CONTACT_EMAIL}** is the address for every kind of enquiry: questions about
the app, press, partnership, privacy and data requests, security reports, and
anything to do with a reserved early-access spot. It is read by a person, not an
autoresponder. Because the team is small, expect a reply in a few business days
rather than the same hour.

## What to include

- **Waitlist and reservations** — tell us the email address you reserved with so
  we can find it. You can ask us to access or delete it at any time.
- **Privacy and data requests** — say what you want done. Note that your journal
  entries are encrypted on your own device and we hold no copy, so the only data
  we can act on is your reservation email and a salted one-way hash of your IP.
- **Security reports** — include steps to reproduce. Please report privately by
  email first rather than posting publicly, and give us a chance to fix it.
- **Press and partnerships** — say what you are working on and your deadline.

## Social

Launch news is posted first on the accounts linked from ${SITE.domain}/. Public
direct messages are read less reliably than email, so use email for anything
time-sensitive or private.

## What we cannot do

We cannot recover journal entries. Entries are encrypted with a key held only in
your device keychain, so if the device or its backup is lost, the writing is
unrecoverable by anyone — including us. We also cannot see your entries in order
to help debug them; please describe the behaviour instead of sending content.

## Mailing address

Angel0x1 operates remotely in the United States and does not maintain a public
walk-in office. For correspondence that must be posted, email
${CONTACT_EMAIL} first and we will arrange an address.
`;

const PRIVACY = `# Privacy Policy — Angel0x1

> The short version: your journal lives on your device, there is no account
> system, and collection is kept to a minimum. Full policy at
> ${SITE.domain}/privacy.

## What is collected

- **Reservation email** — only if you reserve an early-access spot. A one-time
  code confirms the address is yours.
- **A one-way hash of your IP** — a salted SHA-256 hash, never the address
  itself, used solely to enforce fair per-network limits.
- **Anonymous usage analytics** — only if you turn them on. Coarse,
  content-free, tied to a random per-install identifier.
- **Purchase records** — Apple processes subscriptions; only aggregate anonymous
  sales reports are received.

## What never leaves the device

Journal entries, AI reflections, moods, embeddings, voice transcriptions, any
Health data and the on-device model of your patterns are encrypted with
AES-256-GCM and are never transmitted. The key is in the device keychain. No
server exists that can read this content.

There is no advertising and no third-party tracking. Full text, including
retention, children, international users and your rights:
${SITE.domain}/privacy
`;

const TERMS = `# Terms of Use — Angel0x1

> Terms for this website, the Angel0x1 waitlist and the iOS app. Full text at
> ${SITE.domain}/terms.

## Key points

- **No account** — the app works without one; entries stay on your device.
- **Subscriptions** — processed by Apple, under Apple's terms.
- **Reserving a spot** — the first ${SITE.cap.toLocaleString()} to reserve get 1
  month free at launch. One spot per person; abuse voids it.
- **AI-generated content** — reflections are generated text about your own
  writing. Verify anything important; do not treat it as fact or advice.
- **Not professional help** — Angel0x1 is not a therapist, crisis service or
  medical device. In an emergency contact local emergency services.
- **Your data is your responsibility** — entries are encrypted with a key only
  you hold. Lose the device and its backup and the entries are unrecoverable.
- **Pre-release** — features may change or be removed before launch.

Full text: ${SITE.domain}/terms
`;

/** Every page with a markdown representation, in sitemap order. */
export const AGENT_PAGES: AgentPage[] = [
  {
    path: '/',
    title: 'Angel0x1 — home',
    summary: 'What the app does, how the on-device AI works, and the launch offer',
    markdown: HOME,
  },
  {
    path: '/about',
    title: 'About',
    summary: 'Who builds Angel0x1, why it exists, and how it is architected',
    markdown: ABOUT,
  },
  {
    path: '/contact',
    title: 'Contact',
    summary: `How to reach a person — ${CONTACT_EMAIL} — and what to include`,
    markdown: CONTACT,
  },
  {
    path: '/privacy',
    title: 'Privacy Policy',
    summary: 'What is collected (almost nothing) and what never leaves the device',
    markdown: PRIVACY,
  },
  {
    path: '/terms',
    title: 'Terms of Use',
    summary: 'Subscriptions, the free-month offer, AI content, and liability',
    markdown: TERMS,
  },
];

/** Normalize a request path so `/about`, `/about/` and `about` all agree. */
export function normalizePath(path: string): string {
  if (!path) return '/';
  let p = path.split('?')[0]!.split('#')[0]!;
  if (!p.startsWith('/')) p = `/${p}`;
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p === '' ? '/' : p;
}

export function findPage(path: string): AgentPage | undefined {
  const p = normalizePath(path);
  return AGENT_PAGES.find((page) => page.path === p);
}

/**
 * Make an untrusted path safe to echo inside a markdown code span. The 404 body
 * reflects whatever path was requested, so it must not be possible to inject
 * markup or break out of the span. Strips angle brackets and backticks, drops
 * control characters, and truncates.
 */
function safePathEcho(path: string): string {
  const cleaned = path
    .replace(/[ -]/g, '')
    .replace(/[<>`]/g, '')
    .slice(0, 120);
  return cleaned || '/';
}

/**
 * The body served with a 404 so an agent can recover instead of guessing.
 * Lists every real path plus the machine-readable entry points.
 */
export function notFoundMarkdown(requestedPath = ''): string {
  const asked = safePathEcho(normalizePath(requestedPath));
  const lines = AGENT_PAGES.map(
    (p) => `- [${p.title}](${SITE.domain}${p.path === '/' ? '/' : p.path}): ${p.summary}`,
  );
  return `# 404 — Not Found

> \`${asked}\` does not exist on ${new URL(SITE.domain).host}. Nothing is served
> from this path. The full list of real pages is below.

## Pages

${lines.join('\n')}

## Machine-readable

- [llms.txt](${SITE.domain}/llms.txt): agent instructions, when to use this site, and links
- [sitemap.xml](${SITE.domain}/sitemap.xml): every indexable URL
- [robots.txt](${SITE.domain}/robots.txt): crawl policy

Any page above is also available as markdown: append \`.md\` to its path, or send
\`Accept: text/markdown\`.
`;
}

/** Body for a 406, naming the representations that do exist. */
export function notAcceptableMarkdown(path: string): string {
  const p = normalizePath(path);
  return `# 406 — Not Acceptable

\`${SITE.domain}${p}\` can be served as \`text/html\` or \`text/markdown\` only.

Send \`Accept: text/markdown\` for markdown, \`Accept: text/html\` for HTML, or
request \`${p === '/' ? '/index' : p}.md\` directly.
`;
}

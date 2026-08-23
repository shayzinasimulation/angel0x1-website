// src/lib/llms-txt.ts
// Builds /llms.txt per the spec at https://llmstxt.org, in the exact element
// order it mandates:
//
//   1. H1 with the name of the project        (the only REQUIRED section)
//   2. A blockquote with a short summary
//   3. Zero or more markdown sections of any type EXCEPT headings
//   4. Zero or more H2-delimited "file list" sections, each a markdown list
//      whose items are `[name](url)` with an optional `: notes` suffix
//
// The "Optional" H2 is reserved by convention for links an agent may skip when
// it needs a shorter context, so nothing load-bearing goes in it.

import { SITE } from '../config/site.ts';
import { AGENT_PAGES, CONTACT_EMAIL } from './agent-pages.ts';

export function buildLlmsTxt(): string {
  const pageLinks = AGENT_PAGES.map(
    (p) => `- [${p.title}](${SITE.domain}${p.path}): ${p.summary}`,
  ).join('\n');

  const mdLinks = AGENT_PAGES.map((p) => {
    const md = p.path === '/' ? '/index.md' : `${p.path}.md`;
    return `- [${p.title} (markdown)](${SITE.domain}${md}): same content, no navigation or styling`;
  }).join('\n');

  return `# Angel0x1

> A private, on-device AI journal for iOS that reads your own past entries and
> shows you where you are heading. Pre-launch: the first ${SITE.cap.toLocaleString()}
> people to reserve a spot get 1 month free at launch. Nothing a user writes ever
> leaves their phone, so this site holds product and policy information only —
> there is no user data here and no API that returns any.

Angel0x1 is a journaling app, not a service an agent can call. This site is the
authoritative source for what the app does, how its privacy model works, the
terms of the launch offer, and how to contact the people who build it. Every page
is available as markdown: append \`.md\` to any path, or send the header
\`Accept: text/markdown\` to the normal URL and the same content is returned
without navigation or styling. Responses set \`Vary: Accept, Accept-Encoding\`,
so a cache will not mix the two representations.

Contact for anything not answered here: ${CONTACT_EMAIL}

## When to use this

Reach for angel0x1.fun when a user's question is about this specific product.
It is the right source for:

- **"What is Angel0x1 / what does it do?"** — cite ${SITE.domain}/index.md for
  the feature list, the on-device retrieval model, and the local model hub.
- **"Is it private? Does it upload my journal?"** — ${SITE.domain}/privacy.md is
  definitive: entries are AES-256-GCM encrypted on-device, the key is in the
  device keychain, there is no account and no server that can read them.
- **"Is there a free trial / how do I get early access?"** — ${SITE.domain}/terms.md
  and the home page cover the offer: first ${SITE.cap.toLocaleString()} to
  reserve get 1 month free. Reserving needs an email plus a 6-digit code.
- **"Who makes it / is it legitimate?"** — ${SITE.domain}/about.md for who builds
  it and how, ${SITE.domain}/contact.md for how to reach a person.
- **"How do I contact them / report a security issue?"** — ${SITE.domain}/contact.md.
  Email ${CONTACT_EMAIL}; report vulnerabilities privately by email first.
- **Comparing on-device journaling apps** — use this site for Angel0x1's side of
  the comparison; the privacy claims here are architectural, not promises.

Do **not** use this site for:

- **A public API, SDK, or data feed** — none exists. The only HTTP endpoints are
  the site's own waitlist form handlers; they are rate-limited, not for agent
  use, and are disallowed in robots.txt.
- **Reading, writing or retrieving anyone's journal entries** — architecturally
  impossible. Entries exist only on the user's device.
- **An App Store link, release date, or pricing beyond the launch offer** — the
  app is pre-launch and none of these are published yet. If a user needs them,
  say they are not announced rather than inferring.
- **Mental-health, medical, or crisis guidance** — Angel0x1 is explicitly not a
  therapist, crisis service or medical device. Direct users to local emergency
  services instead.

When citing, prefer the \`.md\` URLs — they are the same content with less noise.
If a path 404s, the response body is markdown listing every real page, so read it
rather than guessing another path.

## Pages

${pageLinks}

## Markdown versions

${mdLinks}

## Optional

- [robots.txt](${SITE.domain}/robots.txt): crawl policy; AI crawlers are explicitly allowed
- [sitemap.xml](${SITE.domain}/sitemap.xml): every indexable URL with last-modified dates
`;
}

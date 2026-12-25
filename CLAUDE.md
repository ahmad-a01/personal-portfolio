# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Ahmad Abdullahi's portfolio, live at ahmadabdullahi.com: a static Astro 5 site with MDX case studies. There is no UI framework, CSS framework or backend.

## Commands

Requires Node 22+.

```bash
npm ci               # install
npm run dev          # http://localhost:4321
npm run build        # astro check (types), then astro build into dist/
npm run preview      # serve dist/
npx astro check      # types only; takes seconds, while a build with a cold image cache is slower
```

There is no test suite or linter. `npm run build` is the only gate, and it is what the deploy runs. Check visual changes in a browser, in light and dark mode and at phone width.

## Deployment

Every push to `main` deploys to GitHub Pages (`.github/workflows/deploy.yml`), so merging a PR publishes it. No workflow runs on pull requests, so run the build locally before opening one.

The workflow sets `SITE_URL` and `BASE_PATH`, which `astro.config.mjs` reads. Pass internal links and `public/` paths through `url()` from `src/lib/url.ts` so they work under any base path. It also checks out the private repository used by locked case studies when the `PRIVATE_CONTENT_TOKEN` secret is set.

## Architecture

**Copy is separate from markup.** Ahmad edits this site through the GitHub web UI, using the README as a manual, so keep editable text in data files with explanatory comments:

- `src/data/site.ts`: nearly all non-case-study copy (hero, nav, about, hobbies, experience, certificates, links). `src/data/tools.ts` holds the tool logos.
- Images named in `site.ts` are strings relative to `src/assets/`, resolved by `asset()` in `src/lib/asset.ts`, which fails the build if the file is missing. Other images are imported directly.
- `src/assets/` images are optimized by Astro. `public/` files are served as they are.
- The first two `about.story` paragraphs go in one card and the rest in another (sliced in `src/pages/index.astro`).

**Case studies** are a content collection with its schema in `src/content.config.ts`. Each `src/content/projects/<slug>/index.mdx` sits beside its images, and the folder name becomes the URL (`/projects/<slug>`), which must stay stable. One file feeds the home page, `/projects`, the case study page and its "Next project" link. Each of those queries filters out `draft` and sorts by `order` separately, so a change to that logic is needed in `src/pages/index.astro`, `src/pages/projects/index.astro` and `src/pages/projects/[slug].astro`. In MDX, `Gallery` and `Feedback` are imported per file.

**Locked case studies** (`locked: true` in the frontmatter) show their `index.mdx` to everyone and put the rest behind a password:

- The private Markdown and images live in a separate private repository, `portfolio-private`, as `<slug>/locked.md`. The deploy checks it out into `private/`, which is gitignored.
- `src/lib/locked.ts` renders and encrypts that content at build time using `CASE_STUDY_PASSPHRASE` (20 characters or more). `src/pages/projects/[slug]/locked.json.ts` publishes only the encrypted result, and `LockedSection.astro` decrypts it in the browser. The key derivation and cipher settings in `locked.ts` and `LockedSection.astro` must match.
- With neither the content nor the passphrase, the page says "More coming soon" and the build passes. With only one of them, the build fails on purpose.
- `locked.md` is plain Markdown, so components such as `Gallery` don't work in it. Its images are embedded in the encrypted data because separate files would be public.
- Build logs are public too, so error messages must not repeat anything from the private files.
- To test locally, put placeholder text in `private/<slug>/locked.md` and run `CASE_STUDY_PASSPHRASE='<20+ character test phrase>' npm run build`, then `npm run preview`.

The optional `banner` field shows a strip over the cover image, such as "Coming Soon", on the card and the case study page.

**Styling** uses design tokens (CSS variables) and shared classes in `src/styles/global.css`, plus scoped `<style>` blocks in each component.

- Use the tokens for color, type size (`--step-*`), radius and spacing. Dark mode redefines the color tokens under `:root[data-theme='dark']`, so a hard-coded color breaks it.
- Scoped styles don't reach child components or rendered MDX, so those rules use `:global()`.
- An inline script in `src/layouts/BaseLayout.astro` sets `data-theme` before first paint, and the toggle is in `Header.astro`.
- `data-reveal` fades an element in on scroll, with an optional `--delay`. The observer is in `BaseLayout.astro`. Respect `prefers-reduced-motion` in any new scripted animation.
- `ProjectCard` and the case study page share a `view-transition-name` (`hero-<slug>`) for the cover image transition. Keep the two matching.

## Conventions

- Use curly quotes and apostrophes (`’`, `“ ”`) in site copy. A straight `'` ends a string in `site.ts` and breaks the build.
- `<`, `{` and `}` in MDX prose are parsed as code.
- When a change affects how something is edited or where it lives, update the matching README section, written for a non-developer using the GitHub website.
- Credit new third-party assets in `src/pages/licensing.astro`.
- This repository is public. Never commit confidential client or employer material, including in drafts: `draft: true` hides a page from the site, not from GitHub. Confidential case study content goes in `portfolio-private`.

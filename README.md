# Pratap Mahalingam — ocean portfolio

Static site (no build step). 14 pages: home + 13 case studies.

## Deploy
- **Vercel:** New Project → Import this repo → Framework preset "Other" → Deploy. No build command, output directory `.`.
- Any static host works (Netlify, GitHub Pages, Cloudflare Pages).
- Case-study pages are generated: edit `tools/build_pages.py`, then run `python3 tools/build_pages.py`.

## History

Static site, no build step. Separate from the live Next.js portfolio.

## v2 design system (approved)
- `styles.css`: tokens → base → components → sections → case-study page
  - Colours from the brief: #031126 / #071C37 / rgba(12,35,65,.48) / #F0F7FF / #B4C6DA / #64CAFF
  - Type: Inter (functional), Instrument Serif (section display), Doto (identity only)
  - Glass: level 1 (open ocean, separators), level 2 (soft glass), level 3 (focused glass, the only blur besides the header)
  - Buttons: one primary, quiet secondary, tertiary text links with arrow icons
- `site.js`: header state, accessible mobile menu (focus trap, Esc, scroll lock, inert), reveal, case-study TOC
- `ocean.js`: canvas only; `data-scene="calm"` on long-read pages (no whale, fewer fish, darker)
- `work/*.html`: 13 case-study pages generated from verified content by `tools/build_pages.py`
- `review/v1/`: rollback copy of the previous build
- `review/v2-screens/`: before/after boards for approval

Run locally: `python3 -m http.server` in this folder.

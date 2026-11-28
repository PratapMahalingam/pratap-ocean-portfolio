# Ocean Portfolio: Phases 1–3 (protect, tools, audit)

Branch `design-upgrade`. Baseline tag `baseline-pre-upgrade` (commit 6a66c2b, the code now live). No design edits have been made yet.

## 1. Codebase protection

| Check | Result |
|---|---|
| Source directory | `/home/user/pratap-ocean-portfolio`, GitHub `PratapMahalingam/pratap-ocean-portfolio` |
| Matches the live site? | Yes. The live HTML (fetched through Firecrawl; this container's proxy blocks vercel.app) has the same markup, Open Graph tags and copy as the local `index.html` |
| Stack | Static HTML/CSS/JS, no build step: `index.html`, `styles.css` (35 KB), `ocean.js` (canvas, 23 KB), `site.js` (4 KB), 13 generated `work/*.html` pages (`tools/build_pages.py`) |
| Git | `main` is clean and in sync with origin. Work happens on `design-upgrade` (local, not pushed). Production is untouched |
| Intelligence Atlas / Dragon projects | Not present in this container; nothing touched |
| Baseline screenshots | `review/baseline/` (38 PNGs: home hero, work, index, research, about, contact, mobile menu and one case study at 1440×900, 768×1024, 390×844 and 320×640). Kept out of git because of their size (45 MB). Captured with the Playwright Node library, the same Chromium engine as Playwright CLI; Playwright CLI was used to open the page, read the console and take a screenshot |

## 2. Tool status

| Tool | Status | Version | Verified by | Notes |
|---|---|---|---|---|
| OpenMotion skill | Installed (`~/.claude/skills/openmotion`) | repo commit 05a2873 | Listed by Claude Code as skill `openmotion` | **The Cloud MCP is not connected.** It needs OAuth 2.1 at `app.open-design.ai`, and this environment's network blocks that host. Nothing paid was started |
| Taste (`design-taste-frontend`) | Installed | tasteskill 2.5.1 (commit 952435f) | Skill loaded; `copy-lint.mjs` and `consistency.mjs` ran on the site | Built for company and product sites, so several of its rules conflict with a research portfolio (see §3.4) |
| Emil Kowalski skills | Installed: `emil-design-eng`, `review-animations`, `improve-animations`, `choreograph`, `animation-performance`, `break-ui`, `find-animation-opportunities` | commit 64eb3de | All listed by Claude Code | `review-animations` is marked user-invoke-only, so you must type `/review-animations` yourself. I used `improve-animations` for the audit. The 14 other skills in the repo (Swift, Expo and so on) were left out as irrelevant |
| Impeccable | Installed (skill + 5 agents), **hook not enabled** | skill 4.12.0, engine 0.1.32 (commit 89dd7ea) | `impeccable context` and `impeccable detect` ran | `npx impeccable install` failed because the proxy blocks impeccable.style, so I used the README's documented manual copy from the official repo. The engine binary downloaded from GitHub Releases with its checksum verified. The design hook runs on every Edit/Write and at Stop. It is off pending your OK |
| Figma MCP | Plugin `figma@claude-plugins-official` installed (user scope) | from the `anthropics/claude-plugins-official` marketplace | `claude mcp list`: **Failed to connect, 403**: `mcp.figma.com` is not allowed by this environment's network | Not authenticated. No Figma file exists or was created. No credentials were invented |
| Playwright CLI | Installed globally; skill installed | `@playwright/cli` 0.1.25 | `playwright-cli open http://127.0.0.1:8765/`, then a snapshot, console read and screenshot all worked | Used the preinstalled Chromium, so `install-browser` was not needed. Node 22.23.5 |

## 3. Baseline audit

Evidence types: **[A]** automated measurement, **[D]** detector or skill output, **[V]** my visual judgement from screenshots.

### 3.1 What already works (keep it)
- **[A]** No horizontal overflow at 1440, 768, 390 or 320. No console errors on the home page apart from a missing `favicon.ico` 404. No broken images. All images have alt text. 6 of 7 home images are lazy-loaded. The seventh, the first featured figure, deliberately loads first (`fetchpriority="high"`).
- **[A]** Project 01 begins at y = 1448 px on desktop, so it is in view after about one viewport of scrolling. On mobile it begins at y = 1267.
- **[A]** Heading order is logical, `:focus-visible` rings exist, reduced motion is honoured by both the canvas and the CSS, and the mobile menu has a focus trap, Esc to close, `inert` and `aria-expanded`.
- **[D]** The Impeccable **mobile (390)** render scan found no contrast or tiny-text failures. Taste's `copy-lint` found 0 FAILs and 2 WARNs. Both WARNs flag verified caveats ("simulated data, not real bank data"), so they stay. The desktop render scan could not run (exit 1, navigation timeout), so desktop contrast rests on the earlier measurement against the live animation.
- **[V]** The hero reads well: name, positioning, credentials and three CTAs, with the whale balanced on the right.

### 3.2 Prioritised findings

| # | Pri | Area | Finding | Evidence |
|---|---|---|---|---|
| 1 | P3 (probably not real) | Nav | In desktop screenshots taken right after a programmatic jump (`scrollIntoView` or an instant click), the fixed header is **drawn 20–104 px lower** than the position the browser reports, until the next manual scroll. **A re-test of the real mobile flow (tap Menu → Research) showed the header correctly placed in both the screenshot and the recorded video.** This is probably a headless screenshot artifact. Please confirm on your phone by tapping Work in the menu | [A] Pixel-row measurement; Playwright video frames at 2.2, 3.0 and 3.6 s with the PM mark at y = 19–29 |
| 2 | P2 | Work / research | Twelve blocks are **hidden until scrolled into view** (`.reveal`, opacity 0). Taste bans "fade-in on every section". A keyboard test found that the first "View case study" link receives focus while its card is at opacity 0; it becomes visible within 500 ms. Not a trap, but content stays hidden by default | [D] Taste `scroll-reveal` ×12; [A] Tab #11: opacity 0, then 0.99 after 500 ms |
| 3 | P1 | Figures | **Scientific figures are unreadable on phones.** 1,350–1,600 px charts shrink to 280–350 px, so axis labels end up about 3–4 px tall. They have "Open full size" links but no zoom affordance on the home page | [A] Rendered widths, e.g. case figures 350 px of 1,600 px at 390 |
| 4 | P2 | Hierarchy | **Heading scale is inconsistent.** The featured h3s (66 px) are larger than the smallest h2 (63 px). The h2s come in three sizes (63–118 px). On mobile, "Selected work" (h2, 48 px) is larger than the h1 name (46 px) | [D] Taste `heading-scale` ×6; Impeccable `flat-type-hierarchy` (source scan) |
| 5 | P2 | Work index | Projects 04–13 read as a long list: about 145 px per row with two text links each. "Index 04–13" sits apart from its note. "Code ↗" repeats ten times as its own row element. No visual for any of the ten | [V] `home-desktop-index.png`; [D] Taste `stagger` |
| 6 | P2 | Section labels | Section labelling is mixed: "01 Work" with the number in accent, but "02 / Research", "03 / About", "04 / Contact" in a different kicker style, plus project numbers (01, 04…) and paper tags (R1…), so there are three numbering schemes on one page | [D] Impeccable `numbered-section-labels` ×3, `kicker-above-heading`; [V] |
| 7 | — | Hero | *Rejected:* Taste reported a 768×372 px "hole" in the hero at 1440. That is where the canvas whale swims, and the checker cannot see canvas pixels. The same blind spot explains its `no-visual` and `effect-kind` flags | [D] false positive |
| 8 | P2 | Motion cost | The canvas redraws the full-screen gradient, rays and vignette at full frame rate even deep in case studies, where it is at 15 % opacity behind text. The contact title runs an **infinite** 7 s background-position shimmer, which repaints | [A] Headless frame rates: desktop 48, tablet 35, mobile 58–60. These are CPU-rendered, **not real-device numbers**; [D] Impeccable `gradient-text`, `dark-glow` |
| 9 | P2 | Touch | `:hover` rules are not wrapped in `@media (hover:hover)`, so hover states can stick after a tap on phones. Only one `:active` press state exists | [A] grep `styles.css` |
| 10 | P3 | Hard-coded colours | 75 literal hex/rgba values outside `:root` versus 446 token uses, plus several patch blocks appended to the end of `styles.css` (duplicate `.site-header` background rules on lines 449 and 483) | [A] |
| 11 | P3 | Typography | 15 one-word last lines ("worse.", "training?", "repository.") at 390 px | [D] Impeccable `straggler` ×15 |
| 12 | P3 | Misc | Missing favicon. Glow `text-shadow` on the hero name (Impeccable `dark-glow`; part of the dot-matrix look, so keep or soften) | [A][D] |

### 3.3 Content accuracy
- All 13 case studies, metrics and caveats are as previously verified. No changes are proposed to any value.
- **"Based in Dubai"** appears in the hero eyebrow and the contact line. Your resume header also says "Dubai". Your brief says not to assume Dubai is your current residence, so **please confirm**. If it is not your residence, the fix is "Seeking roles in Dubai/UAE · Open to relocation".
- J.P. Morgan is labelled "Virtual Experience via Forage". Michigan Tech is labelled "degree not completed". Both are correct.
- The resume PDF has 2 pages and extractable text, and all 14 links point to the right repos, the site, LinkedIn and email. **Issue:** every text line extracts twice ("Pratap Mahalingam | Pratap Mahalingam"). This was already in your original PDF before my URL edit, and ATS parsers may show duplicated text. The fix is a clean re-export from your source document.

### 3.4 Skill recommendations I would *not* apply
- **Taste:** "no caption under any image". Research figures need their source captions. Its "effect-kind" rule bans the canvas ocean, which is your identity. Its "one section per screen" rule conflicts with the dense index professors need. "copy-headline" wants a category h1 instead of your name.
- **Impeccable:** replacing Inter and Instrument Serif. A font swap is a rebrand, which is out of scope unless you want it.

## 4. Proposed Pass B (needs your approval)
1. **Featured project 01 (Fraud Monitor):** move to a glass card with a fixed hierarchy (title → one-line problem → 0.908 result → contribution and stack → caveat → actions), one button style, a figure frame with a tap-to-enlarge affordance, and a removed reveal-hide.
2. **One research case study (Spatial Transcriptomics GNN):** publication layout (question, data, method, baseline/null, evaluation, results, limitations, reproducibility), each figure in a framed plate with a readable caption and a zoom action, and limitations styled as a visible panel rather than a side-stripe.
3. **Mobile navigation:** confirm or fix finding 1 (stable header paint after anchor jumps), a compact 56 px bar with the PM mark, Menu and Resume always reachable, and section headings never under the bar.
4. **Contact buttons:** one primary/secondary pair matching the new tokens, `:active` press, hover gated to pointer devices, and the shimmer run once instead of forever.
5. **Tokens:** add the requested palette (#020B2D … #EAF7FF) as tokens mapped onto the existing ones, without a full colour rewrite yet.

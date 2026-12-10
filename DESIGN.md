# Ocean Portfolio — design system ("Descent")

## World
One continuous water column. The visitor starts above the sea at the surface, drops through it while reading,
and resurfaces at the end. A depth log (metres, tabular figures) is the only instrument on screen: it is real
information about where you are in the page, not decoration.

Mood: calm, exact, deep.

## Sections and depth
| Section | Depth band | Water |
| --- | --- | --- |
| The Surface (intro, CV, contact) | above water, 0 m | daylight sky, glinting sea |
| The Descent (education, experience) | 0–200 m | sunlit teal, god-rays |
| The Exploration (applied projects) | 200–1,000 m | twilight blue, fading rays |
| The Deep (independent research) | 1,000–4,000 m | midnight navy, marine snow, bioluminescent specks |
| The Observatory (evidence index) | 4,000 m | abyss, still |
| The Horizon (contact) | ascent to 0 m | resurfacing into warm dawn light |

Depth figures are a navigational metaphor, not data, and are labelled as such nowhere else.

## Colour (tokens in styles.css)
- `--sky` #dfe8e6 surface sky · `--ink` #0b2230 text on sky
- `--glass` #9cc6bd sea-glass · `--teal` #1e6b72 ocean teal · `--cyan` #8fd6d0 muted cyan (single accent, links/focus)
- `--navy` #071a2a deep navy · `--abyss` #030b13
- `--sand` #efe6d6 warm neutral text on water · `--sand-2` #c9c1b2 secondary text
Rules: one accent (muted cyan). No purple, no neon, no gradient text.

## Type
- Display: Newsreader (variable, optical size; SIL OFL), regular weight, italics for one emphasis per heading.
- Body: IBM Plex Sans 400/500/600 (SIL OFL), tabular numerals for depth and results.
- Scale: display clamp(2.8rem, 7vw, 6rem); h2 clamp(2rem, 4.4vw, 3.6rem); body 1.0625rem/1.65; measure ≤ 68ch.

## Layout
Editorial, left-aligned, generous vertical space. Projects are rows on a hairline grid, not identical cards.
Glass is used only where text sits over moving water (timeline, evidence table) for legibility.

## Motion
One authored moment: the descent (scroll position → depth → light, colour, particles). Everything else is quiet:
headings unmask once, hover states 150–200 ms ease-out. Scroll is never pinned or hijacked.
Fallbacks: no WebGL or reduced motion → CSS depth gradient driven by the same depth value; reduced motion also
stops time-based water movement. Recruiter view is a static page with no animation.

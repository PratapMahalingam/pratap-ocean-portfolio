# Portfolio showcase video: style brief and rundown (needs your approval)

Tool: **Bang Motion** v1.19.0. It makes a single HTML file animated with GSAP, then renders it frame by frame to an MP4 (16:9, 1920×1080, 60 fps). Its rules say the style brief and rundown must be approved before any code is written.
OpenMotion is installed locally (Studio built). Its cloud service (app.open-design.ai) returns 404, so this plan uses Bang Motion. OpenMotion can render the same plan if you prefer.

## Style brief
- **Theme and feeling:** the portfolio's ocean. Three words: *deep, precise, alive*.
- **Concept:** "the same particles". One dot population tells the whole story: whale → name → evidence → whale. This is the website's own idea (the whale disintegrates and reassembles), so the video and the site match.
- **Palette (from the site, not invented):** ground #020B2D → #061B52, light #0646A8, accent #72D9FF, text #EAF7FF.
- **Fonts:** Doto (dot-matrix display, already your name font) and Instrument Serif italic for the one small label per shot. No Inter.
- **Text emphasis:** none. Each number is the emphasis.
- **Motion signature:** dots disintegrate (a radial breakup peaking mid-transition) and lock into a new shape.
- **Background motion:** light rays breathe slowly and marine snow rises, at low opacity behind text.
- **Surface:** water-column gradient + rays + grain, at least two layers, never flat.
- **Special moment:** the whale's dots stream into the letters of your name. This is used once.
- **Transitions:** no fades between "slides". Every change is the particles travelling.

## Rundown (10 s)
| Time | Shot | On screen (at most 2 text levels) | Visual |
|---|---|---|---|
| 0.0–2.0 | Wide, camera sinking | — | Light rays; the dot-matrix whale glides in from the right, one tail stroke |
| 2.0–4.0 | Special moment | **PRATAP MAHALINGAM** | The whale's dots break up and stream into the Doto letters |
| 4.0–5.2 | Medium | *Finance × Data × AI* | The subtitle prints dot by dot; the name breathes |
| 5.2–6.3 | Push in | **0.908** · *F1, Fraud Monitor* | The name's dots fly into the number |
| 6.3–7.4 | Whip right | **0.895** · *nDCG@10, BioMed GraphRAG* | The same dots re-form |
| 7.4–8.5 | Whip left, lower | **0.936** · *ROC-AUC, Kepler Vetting* | The same dots re-form |
| 8.5–10.0 | Wide | **pratap-ocean-portfolio.vercel.app** | Dots rebuild the whale, which swims off; the URL settles |

## Facts used (all verified on the site; nothing else)
- 0.908 F1: Fintech Fraud Monitor (on simulated data).
- 0.895 nDCG@10: BioMed GraphRAG Evidence.
- 0.936 ROC-AUC: Kepler Exoplanet Vetting.
- Name, "Finance × Data × AI", and the URL.

Caveats such as "simulated data" don't fit in a 1-second shot. If you plan to post the video, put the caveat in the post text, or tell me to add a small "simulated data" tag to the 0.908 shot.

## Deliverables after approval
- `showcase/index.html` (plays on double-click and loops).
- `showcase.mp4` (rendered frame by frame, so no dropped frames).
- A contact sheet of the key frames.

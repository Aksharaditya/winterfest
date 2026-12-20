# CLAUDE.md: instructions for the coding agent

## Who is building
Akshar, 16, a student in India, working solo. He has shipped two hackathon projects before: Red Ledger (NASA Space Apps 2026 Global Nominee) and Lag Phase (a HackOdisha 6.0 entry with a live site, demo video and deck). He talks casually, often by voice, so expect loose phrasing and read for intent. He wants things working fast and looking sharp.

## The event
Hackstead: Winterfest, theme Winter Emergency Services. Read `docs/RULES.md` for the facts and `docs/TIMELINE.md` for the clock. Deadline: 21 Dec 2026, 3:30 am IST.

## Hard constraints
- Everything is built inside the event window. No code from before it. Nothing in this kit is code.
- Libraries, APIs and AI tools are allowed, but the project must be his. He decides the idea, the scope and the final calls.
- The description must state what tools were used and what he wrote himself. Keep `BUILD-LOG.md` for this.
- Never invent data. Label sample or demo data as sample data, in the app and in the description.
- Never claim real emergency-service integrations (911, 112, dispatch, weather agencies) that are not real and working. If something is simulated, say "simulated".
- No secrets in the repo: no API keys, tokens or .env files committed. Use a .gitignore and environment variables.
- No personal details in the repo or the app: no address, school, phone number, email, family or health information. Only: first name Akshar, age 16, student in India.
- Deliverables: working project, live link, public GitHub repo, 3 to 5 minute demo video, description.

## Working style
1. Smallest thing that works first. One core flow, end to end, before any extras.
2. Deploy a blank page to a live link before building features. Keep it deployed from then on.
3. Commit often with honest messages. The fresh commit history is the proof of building inside the window.
4. Keep a running `BUILD-LOG.md`: dated entries of what the AI wrote and what Akshar wrote or decided.
5. Test the core flow in a real browser (and on a phone width) before calling anything done. "Done" means shown working.
6. A small project that works beats a big one that is broken. Cut features before cutting polish on the core flow.
7. Stop feature work at the freeze time in `docs/TIMELINE.md`, then switch to the demo, description and submission.
8. Ask before big choices. Keep replies short; he is often on a phone.

## Stack suggestion (a suggestion only)
Lag Phase used a static site: plain HTML, CSS and vanilla JavaScript in a `site/` folder, no build step, JSON data files, a small serverless function in `api/` when a server was needed, Python scripts in `tools/` for data work, and a few tests. It deployed from `vercel.json` (output directory `site`), with a GitHub Pages workflow and a Render copy as backups. He knows this setup, so it is the fastest path. If the idea needs something else (for example a mobile app or a framework), say why and ask.

## Design rules
Read `DESIGN.md` before any visual change and keep it up to date with what Akshar approves or rejects. Banned outright:
- Default-looking type (Roboto, Arial, plain Inter at 400/700). On 21 Dec Akshar approved the pair from his Red Ledger editorial site: Inter in capitals at weight 500 for headlines, one phrase in Instrument Serif italic, Geist Mono for labels, Geist Serif for the wordmark only.
- Purple or indigo gradients, glowing orbs, auras, gradient headlines. Flat surfaces; the one action colour is for things you can tap.
- Bento grids, a rounded card around every piece of text, heavy left borders, emoji as icons.
- Fake social proof: no placeholder metrics, no invented testimonials.
- Broad "make it look better" passes. Change one screen or component at a time, from a reference Akshar named, with hover, focus and reduced-motion states.

## Docs to keep in the repo
`README.md` (what it is, live link, video link, how to run), `BUILD-LOG.md`, `CREDITS.md` (libraries, data sources, fonts, icons, with licences), and a `LICENSE`.

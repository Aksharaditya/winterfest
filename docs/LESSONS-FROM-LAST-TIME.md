# Lessons from Lag Phase (HackOdisha 6.0)

How the last project was organised and packaged, as reusable practice.

1. Static site in a `site/` folder: plain HTML, CSS and vanilla JS, no build step. Fast to deploy and hard to break.
2. Data lived in JSON files under `site/data/`; every number on screen came from them, never typed by hand.
3. Data work in Python scripts under `tools/`, one script per job, with a few tests in `tests/`.
4. A small serverless function in `api/` for the one thing that needed a server.
5. Deploy config was tiny: `vercel.json` pointing the output directory at `site/`, plus a GitHub Pages workflow and a Render copy as backups.
6. Relative links only, so the site works on any host or sub-path.
7. A working-rules `CLAUDE.md` at the repo root (clock, who does what, wording rules, file map) kept the AI agents consistent.
8. Briefs per agent job in a `briefs/` folder, and a `HANDOFF.md` state file. Strip these before a repo goes public: they stay in git history.
9. `README.md` led with the live link, the demo video and a table of "open this, see this". `CREDITS.md` listed fonts, icons and sources with licences.
10. A `slides/` folder held the deck (pptx and a PDF copy served from the site).
11. Demo: a screen recording of the live site, with a longer second video as a backup; both linked from the README.
12. First commit was made inside the window and commits were frequent, so the history shows the work.

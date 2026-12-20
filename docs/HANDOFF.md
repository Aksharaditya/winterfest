# Handoff: submitting Umbles Test

Written 21 Dec 2026, about 02:45 IST. **Deadline: 03:30 IST. Aim to submit by 03:10.**

## Where things stand

- The project is finished and live. Feature work has stopped.
- Tests pass (25 Python, 48 JavaScript). All eight pages load clean at phone width. One run of the test worked end to end in a browser.
- The Devpost account is registered for Hackstead: Winterfest as a solo entrant.
- **Not done:** the project draft on Devpost, the video, the final submit.
- **Not checked by anyone:** a real phone or iPhone; the animations playing in a visible browser; the crew board with real people.

## Links

| What | Link |
|---|---|
| Hackathon page | https://hackstead.devpost.com/ |
| Start or edit the submission | https://devpost.com/submit-to/32161-hackstead-winterfest/manage/submissions |
| Rules | https://hackstead.devpost.com/rules |
| Website (live) | https://aksharaditya.github.io/winterfest/ |
| App (live) | https://aksharaditya.github.io/winterfest/app.html |
| Backup copy | https://umbles-test.onrender.com/ |
| Code | https://github.com/Aksharaditya/winterfest |
| Tour in a phone frame, for recording | https://aksharaditya.github.io/winterfest/reel.html |

## Steps left, in order

1. **Start the project on Devpost.** On the hackathon page press "Start project". A picture CAPTCHA appears; only a person can solve it. Then the project form opens.
2. **Fill the form.** Paste from `docs/DESCRIPTION.md`:
   - Project name: `Umbles Test`
   - Tagline: `The cold slows your hands before you notice. A 60-second phone test, a frostbite clock, a stuck-in-the-car timer and a crew board.`
   - About the project: everything in `docs/DESCRIPTION.md` from "What it does" to "What I learned".
   - Built with: `html, css, javascript, python, github-pages, render, open-meteo, noaa`
   - "Try it out" links: the website, the app and the code links above.
   - Image: `docs/img/cover.jpg` (or a fresh screenshot of the website title).
3. **Record the video.** The rules ask for 3 to 5 minutes; a screen recording is fine. `docs/LAUNCH-VIDEO-BRIEF.md` has the order of screens, the numbers with safe wording, and the words to avoid. Upload it (YouTube unlisted or public) and paste the link into the form.
4. **Read the description once** and change anything that is not true in your own words, above all "What I did myself" and "What I learned".
5. **Submit.** Then open the public project page in a private window and check the links and the video play.

## Things that must stay true in the video and the description

- It is a screen for cold-slowed hands, **not a diagnosis**. It has not been validated.
- It is **not an emergency service** and cannot call anyone or share a location.
- No AI runs in the product. AI (Claude Code) wrote the code to Akshar's decisions; say so.
- Deaths are "in NOAA's record". Texas and Cook County "count different things".
- Do not say "shot on iPhone": the phone frame is drawn in CSS.
- Nothing is simulated and there is no sample data.

## Open question

The Devpost eligibility list says "Team required", but the registration form offered "Working solo" and accepted it. If there is time, ask in the Hackstead Discord whether solo entries are fine.

## If something breaks

- Site looks old on a phone: pull to refresh twice (the phone keeps a saved copy).
- GitHub Pages down: use the Render backup link.
- To redeploy: `./deploy.sh` for GitHub Pages; on Render, Dashboard → umbles-test → Manual Deploy → Deploy latest commit.
- Run it locally: `python3 -m http.server 8000 --directory site`

# Devpost description: working draft

Drafted by the AI from the build log on 20 Dec 2026. Akshar edits this into his own words before submitting. Lines marked TODO are his to fill.

## What it does
**Umbles Test** is a 60-second "sobriety test for the cold" on your phone. You tap as fast as you can, hit 12 circles, and stand still while the phone measures sway. Your first go is a practice run. The next one, done warm, is saved as your baseline. Later runs show how far the cold has slowed your hands, as a percent change against your own baseline. A built-in cold-hand challenge lets anyone try it: three minutes with a hand in cold water, then retest.

Behind the test is a record of why it matters: NOAA's storm records from 1996 to 2026 (343,354 winter weather events, 4,069 recorded deaths). Pick a state to see where people died, read NOAA's own account of each fatal event, and get official safety guidance for the most common way people died there. Two comparisons show what the national record misses: Texas confirmed 246 deaths in the February 2021 storm where NOAA has 132, and the Cook County Medical Examiner flagged 653 cold-related deaths from 2015 to 2025 where NOAA has 58 for all of Illinois. Those records count different things from NOAA's, and the site says so.

## How I built it
- A static website: plain HTML, CSS and JavaScript, no framework and no build step, hosted on GitHub Pages.
- The test times taps from the touch events themselves and scores pointing with Fitts's law. Scores and the baseline stay in the phone's own storage.
- Python scripts download the NOAA Storm Events Database and count the winter events. The counts on the record page come from data files those scripts write. The Texas report's tables and the quoted guidance were copied by hand from their sources, and tests check that the Texas tables add up.
- Tests check the scoring, the data counting and the documents: every figure in the README and the method page is checked against the data files.

## What I used
- Libraries and assets: no JavaScript libraries. Fonts: Fira Sans, Fira Sans Compressed and Fira Mono (SIL Open Font Licence). See CREDITS.md.
- Data sources: NOAA NCEI Storm Events Database; Texas Department of State Health Services report on the February 2021 winter storm; Cook County Medical Examiner Case Archive (counts only); Open-Meteo (optional local temperature); safety guidance quoted from the National Weather Service, CDC, FEMA Ready.gov, NHTSA and the National Park Service.
- Research behind the test: Heus, Daanen and Havenith (1995); Cheung and others (2003); MacKenzie on Fitts's law. All linked on the site's method page.
- AI tools: Claude Code (model Claude Fable 5.2) wrote the code, the data scripts and the tests, and ran research agents that found and checked sources. Three AI chats worked in parallel (data and logic, design, motion), and review agents scored the site as a blind judge would.
- Hosting: GitHub Pages.

## What I wrote and decided myself
TODO (Akshar): put this in your own words. From the build log: I researched about 55 rival entries and wrote a list of 25 ideas with the mechanism, demo and catch for each; I picked the Umbles Test because none of the entries I found measures the body with the phone; I decided to merge it with a large real record instead of choosing one; United States data only; I turned down an idea based on police records; I chose and described the design references; I tested on my own phone and found that the first version was broken. Add: the name, the cold test you ran for the video, the video itself.

## What the AI tools wrote
All of the code: the pages, the JavaScript, the Python data scripts and the tests. BUILD-LOG.md in the repository has a dated list, including a bug the AI introduced and how it was found.

## What is simulated or sample data
Nothing is simulated and there is no sample data. All figures are real records, and the test measures the real person using it. The site is not an emergency service and cannot contact one.

Limits I state on the site:
- The test is a screen for cold-slowed hands. It is not a diagnosis, it does not measure body temperature, and no study has validated it.
- The evidence that cold affects standing sway is mixed, so sway is shown as an extra reading only.
- The "slower" and "much slower" labels use my own cut-offs, not medical thresholds.
- NOAA's record does not capture every death. The Texas and Cook County records count different things from NOAA's, so the comparisons are not error counts.

## What I learned
TODO (Akshar): 2 to 4 sentences in your own words.

## Links
- Live: https://aksharaditya.github.io/winterfest/
- Repo: https://github.com/Aksharaditya/winterfest
- Video: TODO

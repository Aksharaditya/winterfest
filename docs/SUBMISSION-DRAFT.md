# Devpost description: working draft

Drafted by the AI from the build log on 20 Dec 2026. Akshar edits this into his own words before submitting. Lines marked TODO are his to fill.

## What it does
TODO (Akshar): name and one-line pitch.

Pick a US state and see how winter storms have actually killed people there, using 31 years of NOAA records: how many died, where they died (in a vehicle, outside, at home), and NOAA's own written account of each fatal event. Beside the numbers it shows official US government safety guidance for the most common way people died in that state. For Texas it also sets NOAA's record beside the state's own death count for the February 2021 storm.

## How I built it
- A static website: plain HTML, CSS and JavaScript, no framework and no build step, hosted on GitHub Pages.
- Python scripts download the NOAA Storm Events Database (1996 to 2026) and count the winter events: 343,354 events and 4,069 recorded deaths, 3,109 fatal events.
- Every number on the site comes from data files those scripts write. None is typed by hand. Six automated tests check the counting.
- The data is split into one small file per state so it loads quickly on a phone.

## What I used
- Libraries: TODO (list the map shapes, fonts and icons once the design is merged; see CREDITS.md).
- Data sources: NOAA NCEI Storm Events Database (public domain); Texas Department of State Health Services report on the February 2021 winter storm; safety guidance quoted from the National Weather Service, CDC, FEMA Ready.gov, NHTSA and the National Park Service.
- AI tools: Claude Code (model Claude Fable 5.2) wrote the code, the data scripts and the tests, and ran research agents to find and test data sources.
- Hosting: GitHub Pages.

## What I wrote and decided myself
TODO (Akshar): put this in your own words. From the build log so far: entering solo; building on a large body of real records; United States only; turning down an idea based on police records; the look and motion direction from reference designs I chose; running three AI chats with separate jobs. Add: the idea shape, the name, the testing you did, the video.

## What the AI tools wrote
All of the code so far: the page, the JavaScript, the Python data scripts and the tests. See BUILD-LOG.md for a dated list.

## What is simulated or sample data
Nothing is simulated and there is no sample data: all figures are real records. The site is not an emergency service and cannot contact one.

Limits I state on the site:
- NOAA's record does not capture every death. In Texas in 2021 it has 132 deaths where the state confirmed 246.
- County figures in the Texas comparison are matched by name and are approximate.
- The safety guidance is quoted from government pages. It is general guidance, not medical advice.

## What I learned
TODO (Akshar): 2 to 4 sentences in your own words.

## Links
- Live: https://aksharaditya.github.io/winterfest/
- Repo: https://github.com/Aksharaditya/winterfest
- Video: TODO

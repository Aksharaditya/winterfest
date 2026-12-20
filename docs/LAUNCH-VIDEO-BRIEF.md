# Launch video brief: Umbles Test

Everything here is copied from the project (site pages, data files, `docs/RULES.md`, `BUILD-LOG.md`) on 21 Dec 2026. Anything the project does not say is marked **UNSURE**. Lines in "quotes" are the site's own words.

Read first: the rules ask for a demo video of **3 to 5 minutes**. A 2-minute video is under that. See part 10.

---

## 1. ONE LINE

Umbles Test is a phone kit for winter weather: a 60-second test of whether the cold has slowed your hands, a frostbite clock, a stuck-in-the-car timer and a crew board, with NOAA's record of US winter-weather deaths behind it.

## 2. THE PROBLEM (3 sentences)

1. NOAA's record holds 4,069 deaths from winter weather (storms, cold and avalanches) in the US from 1996 to 2026, and no year in it is without a death.
2. "The cold slows your hands before you notice": cold hands lose dexterity, so the person shovelling, driving or working outside is the last to know they are in trouble.
3. **UNSURE** (the project does not claim why nobody fixes it): the nearest it says is that the official record itself misses deaths (Texas counted 246 storm-related deaths in February 2021 where NOAA's record has 132), and that no study has tested a phone check like this one.

## 3. FEATURES, in showing order

| # | PROBLEM -> FIX | Page | Screenshot |
|---|---|---|---|
| 1 | PROBLEM: You cannot feel your own hands getting slow in the cold. -> FIX: A 60-second phone test compares your hands with your own warm baseline. | `app.html` | `video/01-hands-test.png` |
| 2 | PROBLEM: You do not know how long bare skin lasts in this wind. -> FIX: The frostbite clock gives the wind chill and the minutes to frostbite from the National Weather Service chart. | `frost.html` | `video/02-frostbite-clock.png` |
| 3 | PROBLEM: A car is the most common place of death in NOAA's winter-weather records. -> FIX: The National Weather Service's steps as a tick list, plus an engine timer: 10 minutes on, 50 off. | `car.html` | `video/03-stuck-in-car.png` |
| 4 | PROBLEM: On a crew, nobody checks the others before a cold job. -> FIX: One phone, a warm baseline each, and a board that lists who most needs a look first. | `crew.html` | `video/04-crew-board.png` |
| 5 | PROBLEM: Winter deaths are scattered across files nobody reads. -> FIX: The record: pick a state, see deaths, where people died and NOAA's own accounts. | `record.html` | `video/05-the-record.png` |
| 6 | PROBLEM: A safety tool that overstates itself is dangerous. -> FIX: A page that says what the test measures, the studies behind it and what it cannot tell you. | `method.html` | `video/06-how-it-works.png` |
| 7 | PROBLEM: A number like 4,069 is hard to feel. -> FIX: The website tells it as a story, ending in a wall with one square per person. | `index.html` | none yet (see note) |

Notes:
- The four parts of the hands test: Tap (10 s), Circles (about 15 s), 1 to 9 (about 10 s), Stand still (15 s).
- No screenshot of the website title screen or the result screen: my captures of those were mid-animation. Record them live.
- The wall only shows on screens 900 px wide or more, so show it on a laptop.

## 4. HOW IT WORKS (3 steps)

1. **What goes in:** your taps and the phone's motion sensor, first warm and indoors (a practice run, then a baseline run), then later in the cold. For the frostbite clock: air temperature and wind, typed in or fetched for where you are.
2. **What the system does:** it scores tap speed, pointing (Fitts's law) and standing sway, and compares each with your own baseline; the headline is "the weaker of two percent changes". The frostbite clock runs the National Weather Service wind chill formula.
3. **What you get:** a percent change from your baseline with a plain verdict and quoted official guidance; minutes to frostbite; an engine timer that beeps, buzzes and flashes.

**Where AI is used:** not in the product. No AI model runs in the app or the website. The only outside service is Open-Meteo, for the weather, and only when you tap. Everything else is saved "on this phone only".

**Where AI was used:** in building it. From the README: "The idea, the scope and the final calls are Akshar's" and "The code, data scripts and tests were written by an AI coding tool (Claude Code) working to his decisions."

## 5. NUMBERS for the screen

| Figure | Source | Years | Link | Safe wording |
|---|---|---|---|---|
| 4,069 deaths | NOAA Storm Events Database | 1996 to 2026 (2026 is a part year) | https://www.ncei.noaa.gov/pub/data/swdi/stormevents/csvfiles/ | "deaths from winter weather (storms, cold and avalanches) in NOAA's record, 1996–2026" |
| 31 years, none without a death | same | 1996 to 2026 | same | "31 years. Not one without a death." |
| 236 deaths in the worst year | same | 2021 | same | "2021 is the highest year in NOAA's record: 236." |
| 1,680 of 4,056 in a vehicle | NOAA individual death records | 1996 to 2026 | same | "A vehicle or towed trailer is the most common place of death in NOAA's individual records of US winter-weather deaths, 1996 to 2026: 1,680 of 4,056." |
| 1,527 outside, 363 at home (of 4,056) | same | 1996 to 2026 | same | "Place of death as NOAA recorded it, in 4,056 individual death records." |
| Texas: 246 vs 132 | Texas DSHS report (31 Dec 2021) vs NOAA | February 2021 | https://www.dshs.texas.gov/sites/default/files/news/updates/SMOC_FebWinterStorm_MortalitySurvReport_12-30-21.pdf | "The state confirmed 246 storm-related deaths. NOAA's record has 132. They count different things, so the gap is not an error count." |
| Cook County: 653 vs 58 | Cook County Medical Examiner Case Archive vs NOAA (all of Illinois) | 2015 to 2025 | https://datacatalog.cookcountyil.gov/d/cjeq-bs86 | "They count different things: the examiner flags any death where cold was a factor." |
| 0 °F and 15 mph = wind chill -19 °F, frostbite in 30 minutes | National Weather Service wind chill chart | chart effective 1 Nov 2001 | https://www.weather.gov/safety/cold-wind-chill-chart | "At 0 °F with a 15 mph wind, the National Weather Service chart gives 30 minutes." |
| 10 minutes each hour | National Weather Service, "What To Do If You're Caught in a Winter Storm" | checked 21 Dec 2026 | https://www.weather.gov/safety/winter-during | "Run the motor about 10 minutes each hour for heat." (NWS, word for word) |
| 49.0 -> 40.2 pegboard pieces after 300 s in 10 °C water | Cheung et al. | 2003 | on `method.html` | "In one study, pegboard scores fell from 49.0 to 40.2 pieces after 300 seconds in 10 °C water." Read from the abstract. |

Do not mix the two NOAA files: 4,069 is the event total, 4,056 is the count of individual death records. Never say "1,680 of the 4,069".

**To check before using:** the wall draws 4,046 squares while the "Where" screen says 4,056. Do not put a number on the wall shot until that is settled.

## 6. WHO IT'S FOR

- Anyone about to "shovel, drive or work outside" (app start screen).
- Crews: "before a plow run, a line job, a patrol or a search" (crew page).
- "A driver stuck in a winter storm" (car page).
- Families, elderly people, schools, officials: **UNSURE**, the project does not name them.

## 7. THE ONE THING

The cold slows your hands before you notice, and this is a 60-second way to notice, measured against your own warm baseline.

## 8. DEMO

- **Live link (website):** https://aksharaditya.github.io/winterfest/
- **App:** https://aksharaditya.github.io/winterfest/app.html
- **Backup copy:** https://umbles-test.onrender.com/
- **Code:** https://github.com/Aksharaditya/winterfest
- **Login:** none. No account anywhere.
- **Tour in a phone frame:** `reel.html` (the frame is drawn in CSS).

Screens to show, in order:
1. Website title: "The cold slows your hands before you notice." and 4,069.
2. App start, then a run of the test and the result screen.
3. Frostbite clock with 0 °F and 15 mph typed in.
4. Stuck in the car: the 911 line, the tick list, the engine timer.
5. Crew board, then the record with one state open.

## 9. NAMES

- **Product:** Umbles Test (short: Umbles; wordmark "Umbles." with a frosted U and a copper full stop).
- **Where the word comes from:** "the umbles", a wilderness-safety phrase for the signs of cold: "grumbles, fumbles, mumbles, stumbles and crumbles" (credited on `method.html`).
- **Team name:** **UNSURE**, none in the project. Akshar is solo.
- **How to say it:** **UNSURE**, nothing written down. My guess, not from the project: "UM-bulls", rhymes with "fumbles".

## 10. RULES (from `docs/RULES.md`)

- **Video length:** "A demo video, 3 to 5 minutes (a screen recording is fine)". No separate "launch video" is mentioned. A 2-minute cut does not meet this.
- **Deadline:** "21 Dec 2026, 3:30 am IST (Dec 20, 4:00 pm CST)". Our own plan: submit by 03:10 IST.
- **To submit:** working project, demo video, public GitHub repo link, app or website link, and a description of "what it does, what you used to build it, what you learned".
- **AI disclosure:** "You can use libraries, APIs, and AI tools, but the project has to be yours." and "In your description, state what tools you used and what you wrote yourself."
- **Banned:** "Writing the project beforehand is not" allowed. Ages 13 to 18, students only. "Never share address, school, passwords or phone number in public channels."
- **Judged on:** Creativity; Does it work? ("A small project that works beats a big one that's broken."); How well you explain it.

## 11. WORDS TO AVOID

- Do not say it **diagnoses** hypothermia or anything else. It is "a screen for cold-slowed hands, not a diagnosis".
- Do not say it is **validated**, **clinically tested** or **medical**. "It has not been validated. No study has tested this test." The cut-offs (10% and 25%) are "this project's own", "not medical thresholds".
- Do not say it **measures body temperature**. It does not.
- Do not say it **calls 911**, **alerts** anyone, **shares your location** or is **connected to dispatch**. "It is not an emergency service and cannot contact one."
- Do not say it **saves lives** or **prevents deaths**. Nothing in the project shows that.
- Do not say the crew board decides who is **fit for duty**. It is "not a medical or fitness-for-duty decision".
- Do not say the 1-to-9 part tests **thinking** or **cognition** as a fact. It is "our own simple timing task, not a validated test" and is "never part of the headline score".
- Do not say **"AI-powered"**. No AI runs in the product.
- Do not say **"all winter deaths"** or **"every death"**. Say "in NOAA's record". NOAA's record "does not capture every death".
- Do not call the Texas or Cook County gap an **error** or an **undercount of X**. "They count different things."
- Do not say **"shot on iPhone"**. The phone frame is drawn in CSS.
- Do not say **"real-time weather alerts"** or **"official"** about the app. The weather comes from Open-Meteo on a tap; the guidance is quoted from the National Weather Service, and the app is not theirs.
- No personal details beyond: Akshar, 16, student in India.

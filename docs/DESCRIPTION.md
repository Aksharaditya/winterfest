# Devpost description: ready to paste

Drafted by the AI on 21 Dec 2026 at Akshar's request ("you can describe it"), from the site and the build log. Akshar: read it once and change anything that is not how you would say it. The "What I learned" part is drawn from the build log; make sure it is true for you before you submit.

---

## Umbles Test: a winter emergency kit for your phone

**The cold slows your hands before you notice.** Umbles Test is a phone kit for winter weather, with NOAA's record of US winter-weather deaths behind it.

### What it does

**The app** (four tools, no account, works with no signal once loaded):

- **Umbles Test.** A 60-second check of how far the cold has slowed your hands, against your own warm baseline. You tap as fast as you can for 10 seconds, hit 12 circles, tap 1 to 9 in order, and stand still while the phone measures sway. A practice run comes first, then a warm run is saved as your baseline. Later runs show the percent change.
- **Frostbite clock.** Type the air temperature and wind, or use the weather where you are. It gives the wind chill and the minutes until bare skin can freeze, from the National Weather Service chart.
- **Stuck in the car.** The National Weather Service's steps as a tick list, and an engine timer: 10 minutes on, 50 off, with a beep, a buzz and a flash at each change.
- **Crew board.** One phone, a warm baseline for each person. The board lists who most needs a look first, before a plow run, a line job, a patrol or a search.

**The website** tells why it matters: 4,069 deaths from winter weather (storms, cold and avalanches) in NOAA's record, 1996 to 2026, and not one year without a death. A vehicle is the most common place of death in NOAA's individual death records: 1,680 of 4,056. You can pick any state, read NOAA's own account of each fatal event, and see two places where other records count more: Texas confirmed 246 storm-related deaths in February 2021 where NOAA's record has 132, and the Cook County Medical Examiner flagged 653 cold-related deaths from 2015 to 2025 where NOAA has 58 for all of Illinois. They count different things, so those gaps are not error counts, and the site says so.

### How I built it

- A static site: plain HTML, CSS and JavaScript. No framework, no JavaScript libraries, no build step.
- The test times taps from the touch events themselves and scores pointing with Fitts's law. Baselines, scores, crew names and the car timer stay in the phone's own storage. Nothing is sent anywhere, except a rough location (about 1 km) to Open-Meteo when you tap to get the weather.
- Python scripts download NOAA's Storm Events files and count the winter events. Every number on the site is read from the data files those scripts write.
- 73 automated tests check the scoring, the wind chill maths, the engine timer, the crew storage and the data counts, and check the figures in the documents against the data.
- Hosted on GitHub Pages, with a copy on Render.

### What I used

- **Data:** NOAA NCEI Storm Events Database; Texas Department of State Health Services report on the February 2021 winter storm; Cook County Medical Examiner Case Archive (counts only); Open-Meteo for current weather.
- **Guidance, quoted word for word with links:** National Weather Service, CDC, FEMA Ready.gov, NHTSA, National Park Service.
- **Research behind the test:** Heus, Daanen and Havenith (1995); Cheung and others (2003); MacKenzie on Fitts's law. Linked on the "How it works" page.
- **Fonts:** Inter, Instrument Serif, Geist Serif and Geist Mono (all SIL Open Font Licence).
- **Icons:** Lucide (ISC) and Tabler (MIT). **Photos:** public domain and CC0, each credited on the page.
- **AI tools:** Claude Code (model Claude Fable 5.2), with open design and animation skill files listed in CREDITS.md.

### What I did myself, and what the AI did

I work solo. I am 16 and a student in India.

**Mine:** the idea and the choice of it from a list of 25 I wrote up; the decision to join a body test with a large real record instead of picking one; United States data only; the four-tool kit ("other teams are doing one thing, we can do several"); splitting it into a website that explains and an app that is only the important things; the design direction, references, colour palette, fonts and logo, including several rounds where I rejected what was made; testing on my own phone, where I found the first version was broken; the demo video.

**The AI's:** all of the code (pages, JavaScript, Python data scripts, tests), the research runs that found and checked sources, and the first draft of this description. `BUILD-LOG.md` in the repository is a dated list of what the AI wrote and what I wrote or decided, including bugs the AI introduced and how they were found.

### What is simulated or sample data

Nothing. Every figure is a real record with its source, and the test measures the real person using it.

Limits the site states:

- The test is a screen for cold-slowed hands. It is not a diagnosis, it does not measure body temperature, and no study has validated it.
- The "slower" and "much slower" labels use this project's own cut-offs (10% and 25% below baseline), not medical thresholds. The 1-to-9 part is our own timing task and is never part of the headline score.
- The evidence that cold affects standing sway is mixed, so sway is shown as an extra reading only.
- It is not an emergency service. It cannot call anyone or share your location. In an emergency in the US, call 911.
- NOAA's record does not capture every death.

### What I learned

- Test on a real phone early. The first version passed its scripted checks and was still broken when I tried it on my own phone.
- Official records disagree with each other, and the honest thing is to show both counts and say they count different things.
- Less text and one clear action per screen beats a page that explains everything.

### Links

- Website: https://aksharaditya.github.io/winterfest/
- App: https://aksharaditya.github.io/winterfest/app.html
- Backup copy: https://umbles-test.onrender.com/
- Code: https://github.com/Aksharaditya/winterfest
- Video: (add the link)

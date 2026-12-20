# Umbles Test (working name)

A 60-second phone test of how far the cold has slowed your hands and balance, measured against your own warm baseline, backed by a 31-year record of how winter storms have killed people in each US state.

An entry for [Hackstead: Winterfest](https://hackstead.devpost.com/), theme Winter Emergency Services. Built by Akshar, 16, a student in India, working solo.

- **Live:** https://aksharaditya.github.io/winterfest/
- **Demo video:** to come
- **Status:** working, design in progress

## See it in two minutes

| Open this | See this |
|---|---|
| [The test](https://aksharaditya.github.io/winterfest/) on a phone | Tap fast for 10 seconds, hit 12 circles, stand still for 15 seconds. Save the run as your warm baseline, then retest with cold hands and see the change. |
| [The record](https://aksharaditya.github.io/winterfest/record.html), pick Illinois | 708 cold-related deaths flagged by one county's medical examiner, against 83 in the national storm record for the whole state. |
| [The record](https://aksharaditya.github.io/winterfest/record.html), pick Texas | The state confirmed 246 deaths in the February 2021 storm. The national record has 132. |
| [The record](https://aksharaditya.github.io/winterfest/record.html), any state | Where people died (in a vehicle, outside, at home), official guidance for that place, and NOAA's written account of each fatal event. |
| [How it works](https://aksharaditya.github.io/winterfest/method.html) | What the test measures, the studies behind it, and what it cannot tell you. |

## What it measures and what it does not

- The test measures tap speed, pointing speed and accuracy (Fitts's law throughput) and standing sway, and compares them with your own baseline.
- It is a screen for cold-slowed hands. It is not a diagnosis, it does not measure body temperature, and it has not been validated in a study.
- The record uses 343,354 winter events and 4,069 recorded deaths from NOAA's Storm Events Database, 1996 to 2026. NOAA's record does not capture every death; the Texas and Cook County comparisons show how large the difference can be.
- Nothing is simulated and there is no sample data. The site is not an emergency service and cannot contact one.

## Run it locally

The site is plain HTML, CSS and JavaScript in `site/`, with no build step.

```bash
python3 -m http.server 8000 --directory site
```

Then open http://localhost:8000.

## Rebuild the data

```bash
python3 tools/fetch_storm_events.py
```

```bash
python3 tools/build_storm_summary.py
```

```bash
python3 tools/fetch_cook_county.py
```

```bash
python3 tools/build_extras.py
```

The first script downloads about 340 MB of NOAA files into `cache/`, which is not in the repo.

## Tests

```bash
python3 -m unittest discover tests
```

```bash
node --test tests/umbles-score.test.mjs
```

## Repo map

- `site/`: the website (`index.html` the test, `record.html` the record, `method.html` how it works)
- `site/data/`: data files built by the scripts; every number on the site comes from these
- `data/official/`: figures copied or fetched from official sources, with their source
- `tools/`: Python scripts that fetch and build the data
- `tests/`: tests for the scoring and the data scripts
- `docs/`: event rules, timeline and templates written while planning (no code)
- `BUILD-LOG.md`: what the AI tools wrote and what Akshar wrote or decided
- `CREDITS.md`: data sources, libraries, fonts and icons, with licences

## How AI was used

The idea, the scope and the final calls are Akshar's. The code, data scripts and tests were written by an AI coding tool (Claude Code) working to his decisions, and research agents found and checked the sources. `BUILD-LOG.md` has dated entries that separate the two.

## Licence

MIT. See `LICENSE`. Data sources keep their own terms; see `CREDITS.md`.

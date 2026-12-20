# Credits

Libraries, data sources, fonts and icons used, with licences. Updated as things are added.

| What | Used for | Licence | Link |
|---|---|---|---|
| NOAA NCEI Storm Events Database (bulk CSV, 1996 to 2026) | Winter weather events (storms, cold and avalanches), written accounts and deaths in the US | US Government work, public domain | https://www.ncei.noaa.gov/pub/data/swdi/stormevents/csvfiles/ |
| Texas Department of State Health Services, "February 2021 Winter Storm-Related Deaths - Texas" (31 Dec 2021) | The state's own count of deaths, by county and cause, held against NOAA's record | Texas state government publication; figures quoted with source | https://www.dshs.texas.gov/sites/default/files/news/updates/SMOC_FebWinterStorm_MortalitySurvReport_12-30-21.pdf |
| Safety guidance quoted from National Weather Service, NHTSA, CDC, FEMA Ready.gov and National Park Service pages (links in `site/data/guidance.json`) | Official advice shown beside each place of death | US Government works, public domain | https://www.weather.gov/safety/winter-during |
| Cook County Medical Examiner Case Archive (counts only, fetched 20 Dec 2026) | Cold-related deaths in Cook County, Illinois, held against NOAA's record | Public Domain (as stated on the dataset) | https://datacatalog.cookcountyil.gov/d/cjeq-bs86 |
| Open-Meteo weather API | Optional: the current temperature where the visitor is, shown beside their test result | Data under CC BY 4.0; free for non-commercial use | https://open-meteo.com/ |
| `qrcode` Python library (build time only) | Made the QR code image that opens the site on a phone | BSD | https://github.com/lincolnloop/python-qrcode |
| us-atlas 3.0.1, `states-albers-10m.json` (build time only) | The state outlines in the map on the record page | ISC, copyright Michael Bostock; made from US Census Bureau cartographic boundary files, public domain | https://github.com/topojson/us-atlas |
| Lucide icons 1.94.0 (`site/img/icons/`) | Icons across the app and website, pasted inline | ISC (some icons MIT, from Feather); licence in `site/img/icons/LICENSE.txt` | https://github.com/lucide-icons/lucide |
| Tabler Icons 3.60.0 (`site/img/icons/github.svg` only) | The GitHub mark | MIT; licence in `site/img/icons/LICENSE-tabler.txt` | https://github.com/tabler/tabler-icons |
| Pillow Python library (build time only) | Drew the PNG home-screen icons | MIT-CMU | https://github.com/python-pillow/Pillow |
| Motion layer (`site/js/motion/`, `site/css/motion.css`) | Countdown ring, ripples, snow | Written for this project, no outside library | |
| Geist Serif and Geist Mono (Vercel, with basement.studio) | The wordmark (Geist Serif); labels, units and photo credits (Geist Mono) | SIL Open Font Licence 1.1; licence text in `site/fonts/Geist-OFL.txt`; original files | https://github.com/vercel/geist-font |
| Inter (The Inter Project Authors) | Headlines and text | SIL Open Font Licence 1.1; licence text in `site/fonts/Inter-OFL.txt`; original file | https://github.com/rsms/inter |
| Instrument Serif (The Instrument Serif Project Authors) | The italic phrase in each headline | SIL Open Font Licence 1.1; licence text in `site/fonts/InstrumentSerif-OFL.txt`; original file | https://github.com/Instrument/instrument-serif |

## Photographs
Each licence was checked on the photo's Wikimedia Commons page. Five are works of the US federal government, in the public domain; one is CC0. They are resized and cropped by the page, and faded at the bottom edge.
- Record page, top: Iowa Army National Guard on patrol in a blizzard near Iowa City, February 2011. Master Sgt. Mike Battien, Iowa National Guard. https://commons.wikimedia.org/wiki/File:Defense.gov_photo_essay_110201-F-2039B-018.jpg
- Record page, lower: Illinois Army National Guard on Interstate 55 near Sherman, Illinois, February 2011. Staff Sgt. Kassidy Snyder, US Army. https://commons.wikimedia.org/wiki/File:Defense.gov_photo_essay_110201-A-2050S-008.jpg
- Method page, top: Houston's night lights, 16 February 2021. NASA Earth Observatory, from the NOAA and NASA Suomi NPP satellite. https://commons.wikimedia.org/wiki/File:Houston_bmhd_2021047_lrg_Feb_16_2021.jpg (source: https://earthobservatory.nasa.gov/images/147941/extreme-winter-weather-causes-us-blackouts)
- Car page: cars stuck on Lake Shore Drive, Chicago, uploaded 2 February 2011. Victorgrigas (Wikimedia Commons), CC0 1.0. https://commons.wikimedia.org/wiki/File:Cars_stuck_on_Lake_shore_drive_Chicago_Feb_2_2011_storm.JPG
- Frostbite clock: a resident shovels snow in Fargo, North Dakota, 30 March 2009. Andrea Booher, FEMA, public domain. https://commons.wikimedia.org/wiki/File:FEMA_-_40421_-_North_Dakota_resident_shovels_snow_off_his_sidewalk.jpg
- Crew board: DC National Guard members free a vehicle from the snow, Washington, DC, 23 January 2016. Sgt. 1st Class Khalia Jackson, DC National Guard, public domain. https://commons.wikimedia.org/wiki/File:DC_National_Guard_(24279353519).jpg
- App start screen, backdrop: heavy, wet snow in Germantown, Maryland, 26 January 2011. Aaron Skolnik, FEMA, public domain. https://commons.wikimedia.org/wiki/File:FEMA_-_45967_-_Snow_blankets_a_street_and_cars.jpg
- Method page, lower: an ambulance in the Denver, Colorado blizzard of 20 December 2006. Michael Rieger, FEMA, public domain. https://commons.wikimedia.org/wiki/File:FEMA_-_27670_-_Photograph_by_Michael_Rieger_taken_on_12-20-2006_in_Colorado.jpg

## Sources for the frostbite clock and the car page
- US National Weather Service, Wind Chill Chart page and chart PDF (formula, valid range, frostbite bands). https://www.weather.gov/safety/cold-wind-chill-chart and https://www.weather.gov/media/safety/windchillchart3.pdf . US Government work, public domain.
- US National Weather Service, "During Extreme Cold" guidance. https://www.weather.gov/safety/cold-during
- US National Weather Service, "What To Do If You're Caught in a Winter Storm" (the car checklist and the 10-minutes-each-hour line). https://www.weather.gov/safety/winter-during
- Each quote, with how it was checked, is in `site/data/frost.json` and `site/data/car.json`.

## Studies and writing the site quotes
- Heus, Daanen and Havenith, "Physiological criteria for functioning of hands in the cold: a review", Applied Ergonomics (1995). https://europepmc.org/article/MED/15676995
- Cheung, Montie, White and Behm, "Changes in manual dexterity following short-term hand and forearm immersion in 10 degrees C water", Aviation, Space, and Environmental Medicine (2003). https://europepmc.org/article/MED/14503680
- Magnusson, Enbom, Johansson and Pyykkö, on body sway with cooled feet, Acta Oto-Laryngologica (1990). https://europepmc.org/article/MED/2239205
- Smith and others, on cold-water immersion and balance, European Journal of Applied Physiology (2026). https://europepmc.org/article/MED/41128912
- MacKenzie, "Fitts' Law", Handbook of Human-Computer Interaction (2018). https://www.yorku.ca/mack/hhci2018.html
- NCOAE, "Let's Add Humble to the 5 Umbles of Hypothermia". https://ncoae.org/blog/lets-add-humble-to-the-5-umbles-of-hypothermia/
- Short quotes only, each with its source beside it on the site.

## AI tools
- Claude Code (model Claude Fable 5.2): see `BUILD-LOG.md` for what it wrote.
- Design and motion guidance files the AI chats followed (instructions for the AI, no code from them is in the site):
  - unslop by Damir Sokolovsky (@heydamir), CC BY 4.0. https://github.com/heydamir/unslop . Ideas used on the test page: a 4 px spacing grid and grouping by space, one accent used rarely with hairline borders, no side stripes or uppercase tracked labels, no idle loops or breathing glows, one easing curve.
  - Impeccable by Paul Bakaus, Apache 2.0 (its "animate" guidance only). https://github.com/pbakaus/impeccable
  - better-ui by Jakub Krehel, MIT. https://github.com/jakubkrehel/skills
  - web-animation-skills by iart.ai, MIT. https://github.com/iart-ai/web-animation-skills

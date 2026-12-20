// The story on the front page (index.html), built from the data files.
// Every figure on it is read here at runtime; none is typed in.
// If the data cannot load, #story stays hidden and the plain fallback stays.

const root = document.getElementById("story");
const fallback = document.getElementById("story-fallback");
const wide = window.matchMedia("(min-width: 900px)");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const fmt = (n) => Number(n).toLocaleString("en-US");
const dataUrl = (name) => new URL(`../data/${name}`, import.meta.url);

const PHOTOS = {
  iowa: {
    name: "photo-iowa-2011", w: 1600, h: 1066,
    alt: "A National Guard Humvee, tail lights glowing red, driving into a blizzard at night.",
    caption: "Iowa Army National Guard on patrol in a blizzard near Iowa City, February 2011. Photo: Master Sgt. Mike Battien, Iowa National Guard. Public domain.",
  },
  fargo: {
    name: "photo-fargo-2009", w: 1600, h: 1067,
    alt: "A person in a hooded jacket and gloves shovels a snowy sidewalk as snow falls, face hidden by the hood.",
    caption: "Heavy snow falls in the Oak Grove neighborhood of Fargo, North Dakota, as residents dig out, 30 March 2009. Photo: Andrea Booher, FEMA. Public domain.",
  },
  i55: {
    name: "photo-i55-2011", w: 1600, h: 1067,
    alt: "Through an iced-over windshield: a truck and a police car with lights flashing on a snowbound interstate.",
    caption: "Illinois Army National Guard standing by on Interstate 55 near Sherman, Illinois, to help stranded drivers, February 2011. Photo: Staff Sgt. Kassidy Snyder, US Army. Public domain.",
  },
  houston: {
    name: "photo-houston-2021", w: 1600, h: 1312,
    alt: "Satellite image of Houston at night, city lights in orange and purple over dark ground.",
    caption: "Houston's night lights during the February 2021 winter storm, when many homes were without power. Image: NASA Earth Observatory, from the NOAA and NASA Suomi NPP satellite. Public domain.",
  },
  chicago: {
    name: "photo-chicago-lsd-2011", w: 1600, h: 1195,
    alt: "A row of cars buried in snow, stopped on a wide city road in heavy snowfall.",
    caption: "Cars stuck on Lake Shore Drive, Chicago, in heavy snow. Uploaded 2 February 2011. Photo: Victorgrigas, Wikimedia Commons. CC0.",
  },
  crew: {
    name: "photo-dc-crew-2016", w: 1600, h: 1067,
    alt: "Two Guard members and a third person push a red and white fire chief's SUV stuck in deep snow.",
    caption: "DC National Guard members work with the local fire department to free a vehicle from the snow, Washington, DC, 23 January 2016. Photo: Sgt. 1st Class Khalia Jackson, DC National Guard. Public domain.",
  },
};

// Simple stroke icons, drawn on a 24 grid.
const ICONS = {
  arrow: "M5 12h14M13 6l6 6-6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  car: "M3 16v-3l2-5h14l2 5v3M3 16h18M3 16v2h3v-2M18 16v2h3v-2M7 13h.01M17 13h.01",
  open: "M3 20c3-6 6-9 9-9s6 3 9 9M12 11V4M9 6l3-2 3 2",
  home: "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5",
  hand: "M8 13V6a1.5 1.5 0 0 1 3 0v6M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7c0 4-2.5 7-6 7-2.5 0-4-1.2-5.5-3.5L4 13.5a1.5 1.5 0 0 1 2.6-1.5L8 14",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  crew: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3.5 2.7-6 6-6s6 2.5 6 6M14.5 14.2c.5-.1 1-.2 1.5-.2 3.3 0 6 2.5 6 6",
  file: "M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9 14l3 3 3-3",
};

// ---------- Small DOM helpers ----------

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function icon(name, cls = "st-icon") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", cls);
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  return svg;
}

// A number that counts up when its screen is first seen. The final value is
// always in the DOM for screen readers; the ghost holds the width steady.
function num(value, cls = "") {
  return h("span", { class: `st-num ${cls}`, "data-to": value },
    h("span", { class: "st-ghost", "aria-hidden": "true" }, fmt(value)),
    h("span", { class: "st-live", "aria-hidden": "true" }, fmt(value)),
    h("span", { class: "st-sr" }, fmt(value)));
}

// Words in a claim wrapped in *stars* come out in the accent colour.
function claim(text, d = 1) {
  const p = h("p", { class: "st-claim", "data-r": "", style: `--d:${d}` });
  text.split(/(\*[^*]+\*)/).forEach((part) => {
    if (!part) return;
    if (part.startsWith("*")) p.append(h("em", null, part.slice(1, -1)));
    else p.append(part);
  });
  return p;
}

const label = (text, d = 0) => h("p", { class: "st-label", "data-r": "", style: `--d:${d}` }, text);
const onward = (href, text) => h("a", { class: "st-on", href }, text, icon("arrow"));

function photo(key) {
  const p = PHOTOS[key];
  return h("figure", { class: "st-photo", "aria-hidden": "false" },
    h("img", {
      src: `img/${p.name}-1600.jpg`,
      srcset: `img/${p.name}-800.jpg 800w, img/${p.name}-1600.jpg 1600w`,
      sizes: "100vw", width: p.w, height: p.h, alt: p.alt,
      loading: key === "iowa" ? "eager" : "lazy", decoding: "async",
    }));
}

const credit = (key) => h("p", { class: "st-credit" }, PHOTOS[key].caption);

function screen(id, name, kids, opts = {}) {
  const section = h("section", {
    class: `st-screen${opts.photo ? " has-photo" : ""}${opts.cls ? " " + opts.cls : ""}`,
    id, "aria-label": name, "data-name": name,
  });
  if (opts.photo) section.append(photo(opts.photo));
  section.append(h("div", { class: "st-wrap" }, kids));
  if (opts.photo) section.append(credit(opts.photo));
  return section;
}

async function getJson(name) {
  const res = await fetch(dataUrl(name));
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return res.json();
}

function safe(fn, ...args) {
  try {
    return fn(...args);
  } catch (error) {
    return null;
  }
}

// ---------- Screens ----------

function titleScreen(totals, years) {
  const kids = [
    h("h1", { class: "st-h1", "data-r": "", style: "--d:0" }, "The cold slows your hands ", h("em", null, "before you notice.")),
    h("div", { class: "st-title-row" },
      h("div", { class: "st-title-figure", "data-r": "", style: "--d:1" },
        num(totals.deaths, "st-ice st-mid"),
        h("p", { class: "st-who" }, `deaths from winter weather (storms, cold and avalanches) in NOAA's record, ${years[0]}–${years[1]}`)),
      h("div", { class: "st-actions", "data-r": "", style: "--d:2" },
        h("a", { class: "st-btn", href: "app.html" }, "Open the app", icon("arrow")),
        h("div", { class: "st-qr" },
          h("img", { src: "img/qr-live.svg", alt: "QR code that opens the app on a phone", width: 88, height: 88 }),
          h("span", null, "Open on your phone")))),
  ];
  const section = screen("st-title", "Start", kids, { photo: "iowa" });
  const cue = h("button", { class: "st-cue", type: "button" }, h("span", null, "Scroll"), icon("down"));
  cue.addEventListener("click", () => {
    const next = section.nextElementSibling;
    if (next) next.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth" });
  });
  section.append(cue);
  return section;
}

function yearsScreen(summary) {
  const rows = Object.entries(summary.deaths_by_year).sort((a, b) => Number(a[0]) - Number(b[0]));
  if (rows.length < 2) return null;
  const max = Math.max(...rows.map(([, v]) => v));
  const peakIndex = rows.findIndex(([, v]) => v === max);
  const everyYear = rows.every(([, v]) => v > 0);
  const strip = h("div", {
    class: "st-strip", role: "img",
    "aria-label": `Deaths per year in NOAA's record, ${rows[0][0]} to ${rows[rows.length - 1][0]}. Highest: ${rows[peakIndex][0]}, ${fmt(max)}.`,
  });
  rows.forEach(([year, v], i) => {
    strip.append(h("span", {
      class: `st-bar st-bar-ice${i === peakIndex ? " is-peak" : ""}`,
      style: `--h:${(v / max).toFixed(4)};--i:${i}`, title: `${year}: ${fmt(v)}`,
    }));
  });
  strip.append(h("span", {
    class: "st-peak", style: `--x:${((peakIndex + 0.5) / rows.length * 100).toFixed(2)}%`,
  }, h("b", null, fmt(max)), ` in ${rows[peakIndex][0]}`));
  const events = summary.totals && summary.totals.events;
  const kids = [
    h("div", { class: "st-top" },
      h("p", { class: "st-huge st-ice", "data-r": "", style: "--d:0" }, num(rows.length)),
      h("div", { class: "st-top-text" },
        label("years of NOAA's record", 1),
        claim(everyYear ? "Not one *without a death.*" : "Deaths in *every winter* of the record.", 2))),
    h("div", { class: "st-chart", "data-r": "", style: "--d:2" },
      strip,
      h("div", { class: "st-axis" }, h("span", null, rows[0][0]), h("span", null, `${rows[rows.length - 1][0]}, so far`))),
    h("div", { class: "st-foot", "data-r": "", style: "--d:3" },
      events ? h("p", { class: "st-stat" }, num(events, "st-ice"), h("span", { class: "st-stat-what" }, "winter weather events recorded")) : null,
      onward("record.html", "Every state")),
  ];
  return screen("st-years", "Every year", kids, { photo: "fargo", cls: "is-dark" });
}

function whereScreen(places, rows) {
  const car = places["Vehicle/Towed Trailer"];
  const out = places["Outside/Open Areas"];
  const home = places["Permanent Home"];
  if (![car, out, home].every(Number.isFinite)) return null;
  const total = rows || Object.values(places).reduce((a, b) => a + b, 0);
  const rest = total - car - out - home;
  const item = (value, ic, what, d, cls) => h("div", { class: `st-place ${cls}`, "data-r": "", style: `--d:${d}` },
    icon(ic, "st-icon st-icon-lg"),
    h("p", { class: "st-huge st-ice" }, num(value)),
    h("p", { class: "st-who" }, what));
  const share = h("div", { class: "st-share", "aria-hidden": "true" },
    h("span", { class: "is-a", style: `flex-grow:${car}` }),
    h("span", { class: "is-b", style: `flex-grow:${out}` }),
    h("span", { class: "is-c", style: `flex-grow:${home}` }),
    rest > 0 ? h("span", { class: "is-rest", style: `flex-grow:${rest}` }) : null);
  const claimText = car > home && out > home ? "*On the road.* Out in the open." : "Where *they died.*";
  const kids = [
    label("Where they died", 0),
    claim(claimText, 1),
    h("div", { class: "st-three" },
      item(car, "car", "in a vehicle", 2, ""),
      item(out, "open", "outside", 3, ""),
      item(home, "home", "at home", 4, "is-quiet")),
    h("div", { "data-r": "", style: "--d:5" }, share),
    h("div", { class: "st-foot", "data-r": "", style: "--d:5" },
      h("p", { class: "st-cap" }, `Place of death as NOAA recorded it, in ${fmt(total)} individual death records.`),
      onward("car.html", "Stuck in the car")),
  ];
  return screen("st-where", "Where", kids, { photo: "i55" });
}

function pairs(rows, { a, b, labelOf, ariaLabel, axis }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r[a], r[b])));
  const strip = h("div", { class: "st-pairs", role: "img", "aria-label": ariaLabel });
  rows.forEach((r, i) => {
    strip.append(h("span", { class: "st-pair", title: labelOf(r) },
      h("span", { class: "st-bar st-bar-red", style: `--h:${(r[a] / max).toFixed(4)};--i:${i}` }),
      h("span", { class: "st-bar st-bar-ice", style: `--h:${(r[b] / max).toFixed(4)};--i:${i}` })));
  });
  return h("div", { class: "st-chart" }, strip, axis ? h("div", { class: "st-axis" }, axis.map((t) => h("span", null, t))) : null);
}

function duel(redValue, redWho, iceValue, iceWho) {
  return h("div", { class: "st-duel" },
    h("div", { "data-r": "", style: "--d:2" }, h("p", { class: "st-huge st-red" }, num(redValue)), h("p", { class: "st-who" }, redWho)),
    h("div", { "data-r": "", style: "--d:3" }, h("p", { class: "st-huge st-ice" }, num(iceValue)), h("p", { class: "st-who" }, iceWho)));
}

const legend = (red, ice) => h("p", { class: "st-legend" },
  h("span", { class: "st-key st-key-red" }), red, h("span", { class: "st-key st-key-ice" }), ice);

function texasScreen(t) {
  const sr = t.state_report.total;
  const noaa = t.noaa.total;
  if (!Number.isFinite(sr) || !Number.isFinite(noaa)) return null;
  const counties = (t.counties || []).filter((c) => Number.isFinite(c.state_report) && Number.isFinite(c.noaa));
  const kids = [
    label(`${t.state}, February ${t.year}`, 0),
    claim("One storm. *Two counts.*", 1),
    duel(sr, "confirmed as storm-related by the state health department", noaa, "in NOAA's record"),
    counties.length ? h("div", { "data-r": "", style: "--d:4" },
      pairs(counties, {
        a: "state_report", b: "noaa",
        labelOf: (c) => `${c.county}: state ${fmt(c.state_report)}, NOAA ${fmt(c.noaa)}`,
        ariaLabel: `${counties.length} counties, the state's count beside NOAA's for each`,
      }),
      legend(`State, by county (${counties.length})`, "NOAA")) : null,
    h("div", { class: "st-foot", "data-r": "", style: "--d:5" },
      h("p", { class: "st-cap" }, "They count different things, so the gap is not an error count."),
      onward("record.html#texas", "Texas in the record")),
  ];
  return screen("st-texas", "Texas 2021", kids, { photo: "houston" });
}

function cookScreen(c) {
  const me = c.medical_examiner && c.medical_examiner.total;
  const il = c.noaa && c.noaa.illinois_total;
  if (!Number.isFinite(me) || !Number.isFinite(il)) return null;
  const years = c.years || [];
  const byYear = (c.by_year || []).filter((r) => Number.isFinite(r.medical_examiner_cook_county) && Number.isFinite(r.noaa_illinois));
  const kids = [
    label(`Cook County, Illinois, ${years[0]}–${years[1]}`, 0),
    claim("One county. *A whole state.*", 1),
    duel(me, "cold-related deaths flagged by the Cook County Medical Examiner", il, "in NOAA's record for all of Illinois"),
    byYear.length > 1 ? h("div", { "data-r": "", style: "--d:4" },
      pairs(byYear, {
        a: "medical_examiner_cook_county", b: "noaa_illinois",
        labelOf: (r) => `${r.year}: Medical Examiner ${fmt(r.medical_examiner_cook_county)}, NOAA Illinois ${fmt(r.noaa_illinois)}`,
        ariaLabel: "Each year, the Medical Examiner's count beside NOAA's count for Illinois",
        axis: [byYear[0].year, byYear[byYear.length - 1].year],
      }),
      legend("Medical Examiner, Cook County", "NOAA, all of Illinois")) : null,
    h("div", { class: "st-foot", "data-r": "", style: "--d:5" },
      h("p", { class: "st-cap" }, "They count different things: the examiner flags any death where cold was a factor."),
      onward("record.html#illinois", "Illinois in the record")),
  ];
  return screen("st-cook", "Cook County", kids, { photo: "chicago" });
}

function wordsScreen(states, words) {
  const picks = [...states.states].filter((s) => s.slug && s.deaths > 0)
    .sort((a, b) => b.deaths - a.deaths).slice(0, 6);
  if (!picks.length) return null;
  const count = words && Number.isFinite(words.accounts_searched) ? words.accounts_searched : null;
  const rows = h("div", { class: "st-rows", "aria-busy": "true" });
  const kids = [
    count ? h("div", { class: "st-top" },
      h("p", { class: "st-huge st-ice", "data-r": "", style: "--d:0" }, num(count)),
      h("div", { class: "st-top-text" },
        label("In NOAA's own words", 1),
        claim("fatal events, each with *a written account.*", 2)))
      : h("div", null, label("In NOAA's own words", 0), claim("Each fatal event, *written down.*", 1)),
    h("div", { "data-r": "", style: "--d:3" }, rows),
    h("div", { class: "st-foot", "data-r": "", style: "--d:4" },
      h("p", { class: "st-cap" }, "First sentences, as NOAA wrote them."),
      onward("record.html", "Read them all")),
  ];
  const section = screen("st-words", "In their words", kids, { cls: "is-plain" });
  section._picks = picks;
  section._rows = rows;
  return section;
}

const ABBR = /(?:^|[\s(])(?:[A-Za-z]|St|Mt|Ft|Dr|Mr|Mrs|Ms|Jr|Sr|Co|Hwy|Rd|No|approx|U\.S|a\.m|p\.m|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec)$/;

function firstSentence(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  const ends = /[.!?](?=\s+["'A-Z0-9]|$)/g;
  let m;
  while ((m = ends.exec(t))) {
    const head = t.slice(0, m.index);
    if (ABBR.test(head)) continue;
    const s = t.slice(0, m.index + 1);
    return s.length >= 40 && s.length <= 210 ? s : null;
  }
  return null;
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

async function fillWords(section) {
  const picks = section._picks;
  const results = await Promise.allSettled(picks.map((s) => getJson(`states/${s.slug}.json`)));
  const perState = results.map((r, i) => {
    if (r.status !== "fulfilled" || !Array.isArray(r.value.events)) return [];
    const slug = picks[i].slug;
    const found = r.value.events
      .filter((e) => e.account && e.account_scope !== "episode")
      .map((e) => ({ e, s: firstSentence(e.account), slug }))
      .filter((x) => x.s);
    return shuffle(found).slice(0, 6);
  });
  // Interleave the states so neither row is all one state.
  const all = [];
  for (let i = 0; i < 6; i += 1) for (const list of perState) if (list[i]) all.push(list[i]);
  if (all.length < 4) throw new Error("too few accounts");
  const still = reduced.matches || !wide.matches;
  const quote = ({ e, s, slug }, dup) => h("a", {
    class: "st-quote", href: `record.html#${slug}`,
    "aria-hidden": dup ? "true" : null, tabindex: dup ? "-1" : null,
  }, h("span", { class: "st-meta" }, [e.date, e.state, e.area].filter(Boolean).join(" · ")), h("span", { class: "st-text" }, s));
  const half = Math.ceil(all.length / 2);
  const groups = [all.slice(0, half), all.slice(half)];
  const rows = section._rows;
  rows.replaceChildren();
  if (still) {
    rows.append(h("div", { class: "st-list" }, all.slice(0, 4).map((x) => quote(x, false))));
  } else {
    groups.forEach((g, gi) => {
      const track = h("div", { class: "st-track", style: `--dur:${Math.max(60, g.length * 11)}s` },
        g.map((x) => quote(x, false)), g.map((x) => quote(x, true)));
      rows.append(h("div", { class: `st-row${gi ? " is-back" : ""}` }, track));
    });
  }
  rows.removeAttribute("aria-busy");
}

function wallScreen() {
  return screen("st-wall", "Every death", [
    label("Every death in the record", 0),
    claim("One square *for each one.*", 1),
  ], { cls: "is-plain" });
}

// A phone shape drawn in CSS (no real phone's artwork) with the app running
// live inside it. Wide screens only: on a phone the visitor just opens the app.
function phoneFrame() {
  const frame = h("iframe", { class: "st-phone-screen", title: "The app, running live in a phone-sized frame", src: "app.html", loading: "lazy" });
  const clock = h("span", null, "9:41");
  const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/i, ""); };
  tick(); setInterval(tick, 20000);
  const phone = h("div", { class: "st-phone", "data-r": "", style: "--d:2" },
    h("div", { class: "st-phone-status", "aria-hidden": "true" }, clock,
      h("span", { class: "st-phone-icons" }, h("span", { class: "st-phone-sig" }, h("i"), h("i"), h("i"), h("i")), h("span", { class: "st-phone-batt" }))),
    frame);
  // Room for the drawn status bar and home indicator, as a phone's own safe areas give.
  frame.addEventListener("load", () => {
    try {
      const doc = frame.contentDocument;
      const style = doc.createElement("style");
      style.textContent = "html { scrollbar-width: none; } ::-webkit-scrollbar { display: none; }" +
        " .topbar { padding-top: 50px !important; height: calc(var(--bar, 3.75rem) + 50px) !important; }" +
        " main { padding-top: calc(var(--bar, 3.75rem) + 50px + 1.25rem) !important; }" +
        " .tabbar { padding-bottom: calc(0.25rem + 28px) !important; }" +
        " body.is-app main { padding-bottom: calc(5.5rem + 28px) !important; }";
      doc.head.append(style);
    } catch (error) {
      // the frame still shows the app without the extra room
    }
  });
  const fit = () => { phone.style.zoom = Math.min(1, Math.max(0.45, (window.innerHeight - 150) / 960)).toFixed(3); };
  fit(); window.addEventListener("resize", fit);
  return { phone, frame };
}

function kitScreen() {
  const card = (href, ic, title, line, main) => h("a", { class: `st-card${main ? " is-main" : ""}`, href },
    icon(ic, "st-icon st-icon-lg"),
    h("span", { class: "st-card-title" }, title),
    h("span", { class: "st-card-line" }, line),
    icon("arrow", "st-icon st-card-go"));
  const cards = [
    card("app.html", "hand", "Umbles Test", "Your hands against your own warm baseline", true),
    card("frost.html", "clock", "Frostbite clock", "Wind chill where you are, and how long bare skin has"),
    card("car.html", "car", "Stuck in the car", "The official steps and an engine timer. Works with no signal"),
    card("crew.html", "crew", "Crew board", "Check a whole crew against their own warm baselines"),
  ];
  const kit = h("div", { class: "st-kit", "data-r": "", style: "--d:2" }, cards);
  if (!wide.matches) {
    return screen("st-kit", "The kit", [label("The kit", 0), claim("Check yourself *before you go out.*", 1), kit], { photo: "crew" });
  }
  // Wide screens: the cards drive a live phone beside them.
  const { phone, frame } = phoneFrame();
  const pick = (chosen) => cards.forEach((c) => c.classList.toggle("is-main", c === chosen));
  cards.forEach((c) => c.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    frame.src = c.getAttribute("href");
    pick(c);
  }));
  const kids = [
    h("div", { class: "st-show" },
      h("div", { class: "st-show-text" },
        label("The kit, live", 0),
        claim("Four tools. *Try them here.*", 1),
        kit,
        h("a", { class: "st-on", href: "app.html", "data-r": "", style: "--d:3" }, "Open it on your own phone", icon("arrow"))),
      phone),
  ];
  return screen("st-kit", "The kit", kids, { cls: "is-plain is-show" });
}

function reportsScreen() {
  const card = (href, ic, title, line) => h("a", { class: "st-card", href },
    icon(ic, "st-icon st-icon-lg"),
    h("span", { class: "st-card-title" }, title),
    h("span", { class: "st-card-line" }, line),
    icon("arrow", "st-icon st-card-go"));
  const kids = [
    label("The reports", 0),
    claim("Read the record *yourself.*", 1),
    h("div", { class: "st-kit st-reports", "data-r": "", style: "--d:2" },
      card("record.html", "file", "The record", "Deaths, where people died and NOAA's own accounts, state by state"),
      card("record.html#texas", "open", "Texas, February 2021", "What the state confirmed and what NOAA's record holds"),
      card("record.html#illinois", "home", "Cook County", "The medical examiner's cold cases beside the storm record"),
      card("method.html", "hand", "How it works", "What the test measures, the studies, and what it cannot tell you")),
  ];
  return screen("st-reports", "Reports", kids, { cls: "is-plain" });
}

function closeScreen(sources) {
  const link = (href, text, attrs = {}) => h("a", { class: "st-on", href, ...attrs }, text, icon("arrow"));
  const kids = [
    claim("Every number here is *read from the data,* not typed in.", 0),
    h("div", { class: "st-links", "data-r": "", style: "--d:1" },
      link("method.html", "How it works"),
      link("record.html", "The record"),
      link("https://github.com/Aksharaditya/winterfest", "Code on GitHub", { rel: "noopener" })),
    h("p", { class: "st-download", "data-r": "", style: "--d:2" },
      icon("file"), "Download the data: ",
      h("a", { href: "data/storm_summary.json", download: "" }, "storm_summary.json"), " · ",
      h("a", { href: "data/states.json", download: "" }, "states.json")),
    sources.length ? h("p", { class: "st-cap st-sources", "data-r": "", style: "--d:3" }, "Sources: ",
      sources.map(([name, url], i) => [i ? " · " : "", h("a", { href: url, rel: "noopener" }, name)])) : null,
  ];
  return screen("st-close", "Data", kids, { cls: "is-plain is-close" });
}

// ---------- Motion ----------

function countUp(el) {
  const to = Number(el.dataset.to);
  const live = el.querySelector(".st-live");
  if (!live || !Number.isFinite(to)) return;
  if (reduced.matches) {
    live.textContent = fmt(to);
    return;
  }
  const duration = 1400 + Math.min(1200, Math.log10(to + 1) * 260);
  const start = performance.now();
  live.textContent = "0";
  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    live.textContent = fmt(Math.round(to * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  // Finish on a timer too, so a paused tab can never leave a number short.
  setTimeout(() => { live.textContent = fmt(to); }, duration + 120);
}

function reveal(section) {
  if (section.classList.contains("is-seen")) return;
  section.classList.add("is-seen");
  section.querySelectorAll(".st-num").forEach(countUp);
}

function removeScreen(section, rail) {
  if (!section.isConnected) return;
  const dot = rail && rail.querySelector(`[data-for="${section.id}"]`);
  if (dot) dot.remove();
  section.remove();
}

function mountWall(section, rail) {
  if (!wide.matches) {
    removeScreen(section, rail);
    return;
  }
  const cssUrl = new URL("../css/story-wall.css?v=2", import.meta.url);
  fetch(cssUrl, { method: "HEAD" })
    .then((res) => {
      if (!res.ok) throw new Error("no wall stylesheet");
      document.head.append(h("link", { rel: "stylesheet", href: cssUrl.href }));
      return import("./story-wall.js?v=2");
    })
    .then((m) => m.mount(section))
    .catch(() => removeScreen(section, rail));
}

function makeRail(sections) {
  const rail = h("nav", { class: "st-rail is-off", "aria-label": "Story screens" });
  for (const s of sections) {
    const dot = h("button", { type: "button", "data-for": s.id, "aria-label": s.dataset.name });
    dot.addEventListener("click", () => s.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth" }));
    rail.append(dot);
  }
  return rail;
}

function watch(sections, rail) {
  if (!("IntersectionObserver" in window)) {
    sections.forEach(reveal);
    sections.forEach((s) => {
      if (s.id === "st-words") fillWords(s).catch(() => removeScreen(s, rail));
      if (s.id === "st-wall") mountWall(s, rail);
    });
    return;
  }
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      reveal(e.target);
      seen.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -18% 0px" });

  const near = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      near.unobserve(e.target);
      if (e.target.id === "st-words") fillWords(e.target).catch(() => removeScreen(e.target, rail));
      if (e.target.id === "st-wall") mountWall(e.target, rail);
    }
  }, { rootMargin: "120% 0px 120% 0px" });

  const visible = new Set();
  const current = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) visible.add(e.target.id);
      else visible.delete(e.target.id);
    }
    rail.classList.toggle("is-off", visible.size === 0);
    for (const dot of rail.children) {
      dot.setAttribute("aria-current", visible.has(dot.dataset.for) ? "true" : "false");
    }
  }, { rootMargin: "-50% 0px -50% 0px" });

  for (const s of sections) {
    seen.observe(s);
    current.observe(s);
    if (s.id === "st-words" || s.id === "st-wall") near.observe(s);
  }
  // Keyboard users who tab into a screen see it at once.
  root.addEventListener("focusin", (event) => {
    const s = event.target.closest && event.target.closest(".st-screen");
    if (s) reveal(s);
  });
}

// ---------- Build ----------

async function build() {
  const names = ["storm_summary.json", "states.json", "gap_texas_2021.json", "gap_cook_county.json", "words.json"];
  const settled = await Promise.allSettled(names.map(getJson));
  const [summary, states, texas, cook, words] = settled.map((r) => (r.status === "fulfilled" ? r.value : null));

  const totals = (summary && summary.totals) || (states && states.totals);
  const years = (summary && summary.years) || (states && states.years);
  if (!totals || !Number.isFinite(totals.deaths) || !Array.isArray(years)) return false;

  const title = safe(titleScreen, totals, years);
  if (!title) return false;

  const sections = [title];
  const add = (s) => { if (s) sections.push(s); };
  if (summary && summary.deaths_by_year) add(safe(yearsScreen, summary));
  const places = (summary && summary.place_of_death) || (states && states.place_of_death);
  if (places) add(safe(whereScreen, places, totals.fatality_rows));
  if (texas) add(safe(texasScreen, texas));
  if (cook) add(safe(cookScreen, cook));
  if (states && Array.isArray(states.states)) add(safe(wordsScreen, states, words));
  if (wide.matches) add(safe(wallScreen));
  add(safe(kitScreen));
  add(safe(reportsScreen));

  const sources = [];
  const src = (summary && summary.source) || (states && states.source);
  if (src && src.url) sources.push(["NOAA Storm Events Database", src.url]);
  if (texas && texas.state_report && texas.state_report.source && texas.state_report.source.url) {
    sources.push(["Texas DSHS report", texas.state_report.source.url]);
  }
  if (cook && cook.medical_examiner && cook.medical_examiner.source && cook.medical_examiner.source.url) {
    sources.push(["Cook County Medical Examiner", cook.medical_examiner.source.url]);
  }
  add(safe(closeScreen, sources));

  const rail = makeRail(sections);
  if (!reduced.matches) root.classList.add("st-motion");
  root.replaceChildren(rail, ...sections);
  root.hidden = false;
  if (fallback) fallback.hidden = true;
  watch(sections, rail);
  return true;
}

if (root) {
  build().catch(() => {
    root.replaceChildren();
    root.hidden = true;
    if (fallback) fallback.hidden = false;
  });
}

// Core flow: pick a US state, see how winter weather killed people there,
// and read NOAA's own account of each fatal event.
// All numbers come from data/states.json and data/states/<slug>.json,
// which tools/build_storm_summary.py builds from the NOAA Storm Events Database.

const PAGE_SIZE = 10;

// A tile map: one square per state, placed roughly where the state is.
// [abbreviation, column, row, slug]. Positions are a layout choice, not data.
const TILES = [
  ["AK", 0, 0, "alaska"], ["ME", 10, 0, "maine"],
  ["VT", 9, 1, "vermont"], ["NH", 10, 1, "new-hampshire"],
  ["WA", 0, 2, "washington"], ["ID", 1, 2, "idaho"], ["MT", 2, 2, "montana"], ["ND", 3, 2, "north-dakota"],
  ["MN", 4, 2, "minnesota"], ["WI", 5, 2, "wisconsin"], ["MI", 6, 2, "michigan"], ["NY", 8, 2, "new-york"],
  ["MA", 9, 2, "massachusetts"], ["RI", 10, 2, "rhode-island"],
  ["OR", 0, 3, "oregon"], ["NV", 1, 3, "nevada"], ["WY", 2, 3, "wyoming"], ["SD", 3, 3, "south-dakota"],
  ["IA", 4, 3, "iowa"], ["IL", 5, 3, "illinois"], ["IN", 6, 3, "indiana"], ["OH", 7, 3, "ohio"],
  ["PA", 8, 3, "pennsylvania"], ["NJ", 9, 3, "new-jersey"], ["CT", 10, 3, "connecticut"],
  ["CA", 0, 4, "california"], ["UT", 1, 4, "utah"], ["CO", 2, 4, "colorado"], ["NE", 3, 4, "nebraska"],
  ["MO", 4, 4, "missouri"], ["KY", 5, 4, "kentucky"], ["WV", 6, 4, "west-virginia"], ["VA", 7, 4, "virginia"],
  ["MD", 8, 4, "maryland"], ["DE", 9, 4, "delaware"],
  ["AZ", 1, 5, "arizona"], ["NM", 2, 5, "new-mexico"], ["KS", 3, 5, "kansas"], ["AR", 4, 5, "arkansas"],
  ["TN", 5, 5, "tennessee"], ["NC", 6, 5, "north-carolina"], ["SC", 7, 5, "south-carolina"],
  ["DC", 8, 5, "district-of-columbia"],
  ["OK", 3, 6, "oklahoma"], ["LA", 4, 6, "louisiana"], ["MS", 5, 6, "mississippi"], ["AL", 6, 6, "alabama"],
  ["GA", 7, 6, "georgia"],
  ["HI", 0, 7, "hawaii"], ["TX", 3, 7, "texas"], ["FL", 8, 7, "florida"],
];
const $ = (id) => document.getElementById(id);

const state = { index: null, guidance: null, gap: null, cook: null, words: null, current: null, events: [], place: "All", shown: 0 };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function number(value) {
  return value.toLocaleString("en-US");
}

function formatDate(iso) {
  const parts = iso.split("-").map(Number);
  if (parts.length < 3) return iso;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return date.toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
  });
}

function drawBars(target, counts, limit = 6, totalOverride = null) {
  target.replaceChildren();
  const entries = Object.entries(counts);
  const total = totalOverride || entries.reduce((sum, [, n]) => sum + n, 0);
  if (!total) {
    target.append(el("p", "muted", "NOAA recorded no place of death for these deaths."));
    return;
  }
  const max = Math.max(...entries.map(([, n]) => n));
  for (const [place, n] of entries.slice(0, limit)) {
    const row = el("div", "bar-row");
    row.dataset.place = place; // markup only: lets the stylesheet give each place its icon
    row.append(el("span", "bar-label", place));
    const track = el("span", "bar-track");
    const fill = el("span", "bar-fill");
    fill.style.width = Math.max(2, (n / max) * 100) + "%";
    track.append(fill);
    row.append(track);
    row.append(el("span", "bar-value", number(n) + " (" + Math.round((n / total) * 100) + "%)"));
    target.append(row);
  }
}

// Official guidance for a NOAA place of death, quoted from data/guidance.json.
// The section is created here so the page markup does not have to change.
function drawGuidance(place) {
  let box = $("guidance");
  if (!box) {
    box = el("section", "guidance");
    box.id = "guidance";
    $("places").parentNode.append(box);
  }
  box.replaceChildren();
  const data = state.guidance;
  const group = data && data.groups.find((item) => item.noaa_places.includes(place));
  if (!group) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.append(el("h2", "", "Official guidance: " + group.label.toLowerCase()));
  box.append(el("p", "muted", "For deaths recorded as \u201c" + place + "\u201d. Quoted word for word from US government sources."));
  for (const quote of group.quotes) {
    const source = data.sources[quote.source];
    const block = el("blockquote", "guidance-quote");
    block.append(el("p", "", quote.text));
    const cite = el("p", "muted");
    const link = el("a", "", source.publisher + ", \u201c" + source.title + "\u201d");
    link.href = source.url;
    link.rel = "noopener";
    cite.append(link);
    block.append(cite);
    box.append(block);
  }
  box.append(el("p", "muted", "General guidance, not medical advice. In an emergency in the US, call 911."));
}

// Texas only: the state's own death count for the February 2021 storm, held
// against NOAA's record. Numbers come from data/gap_texas_2021.json.
async function drawGap(row) {
  let box = $("gap");
  if (!box) {
    box = el("section", "gap");
    box.id = "gap";
    $("places").parentNode.append(box);
  }
  box.replaceChildren();
  box.hidden = true;
  if (!row || row.slug !== "texas") return;
  if (!state.gap) {
    try {
      const response = await fetch("data/gap_texas_2021.json");
      if (!response.ok) return;
      state.gap = await response.json();
    } catch (error) {
      return;
    }
  }
  if (state.current !== row) return;
  const gap = state.gap;
  box.hidden = false;
  box.append(el("h2", "", "What this record misses: Texas, February 2021"));
  const figures = el("div", "gap-figures");
  const ours = el("p", "gap-figure");
  ours.append(el("strong", "big", number(gap.noaa.total)), el("span", "muted", " deaths in NOAA's record"));
  const theirs = el("p", "gap-figure");
  theirs.append(el("strong", "big", number(gap.state_report.total)), el("span", "muted", " deaths confirmed by the state of Texas"));
  figures.append(ours, theirs);
  box.append(figures);
  box.append(el("p", "", "The state\u2019s count is " + number(gap.difference) + " higher than the national storm record."));
  const table = el("table", "gap-table");
  const head = el("tr");
  head.append(el("th", "", "County"), el("th", "", "State report"), el("th", "", "NOAA"));
  table.append(head);
  for (const county of gap.counties.slice(0, 8)) {
    const line = el("tr");
    line.append(el("td", "", county.county), el("td", "", number(county.state_report)), el("td", "", number(county.noaa)));
    table.append(line);
  }
  box.append(table);
  box.append(el("p", "muted", "The eight counties with the most deaths in the state report. " + gap.note));
  const cite = el("p", "muted");
  const link = el("a", "", gap.state_report.source.name);
  link.href = gap.state_report.source.url;
  link.rel = "noopener";
  cite.append("State figures: ", link);
  box.append(cite);
}

// A section that this script adds after the place-of-death bars.
function sectionBox(id) {
  let box = $(id);
  if (!box) {
    box = el("section", id);
    box.id = id;
    $("places").parentNode.append(box);
  }
  box.replaceChildren();
  box.hidden = true;
  return box;
}

async function loadOnce(key, file) {
  if (state[key]) return state[key];
  try {
    const response = await fetch("data/" + file);
    if (!response.ok) return null;
    state[key] = await response.json();
    return state[key];
  } catch (error) {
    return null;
  }
}

function sourceLine(prefix, source) {
  const cite = el("p", "muted");
  const link = el("a", "", source.name);
  link.href = source.url;
  link.rel = "noopener";
  cite.append(prefix, link);
  return cite;
}

// Illinois only: one county's medical examiner against NOAA's record for the
// whole state. Numbers come from data/gap_cook_county.json.
async function drawCook(row) {
  const box = sectionBox("gap-cook");
  if (!row || row.slug !== "illinois") return;
  const gap = await loadOnce("cook", "gap_cook_county.json");
  if (!gap || state.current !== row) return;
  box.hidden = false;
  box.append(el("h2", "", "The cold deaths no storm record holds: Chicago"));
  const figures = el("div", "gap-figures");
  const theirs = el("p", "gap-figure");
  theirs.append(el("strong", "big", number(gap.medical_examiner.total)),
    el("span", "muted", " cold-related deaths flagged by the Cook County Medical Examiner, " +
      gap.years[0] + " to " + gap.years[1] + " (whole years only)"));
  const ours = el("p", "gap-figure");
  ours.append(el("strong", "big", number(gap.noaa.illinois_total)),
    el("span", "muted", " deaths in NOAA's storm record for all of Illinois, same years"));
  figures.append(theirs, ours);
  box.append(figures);
  const table = el("table", "gap-table");
  const head = el("tr");
  head.append(el("th", "", "Year"), el("th", "", "Medical Examiner, Cook County"), el("th", "", "NOAA, all Illinois"));
  table.append(head);
  for (const year of gap.by_year) {
    const line = el("tr");
    line.append(el("td", "", year.year), el("td", "", number(year.medical_examiner_cook_county)),
      el("td", "", number(year.noaa_illinois)));
    table.append(line);
  }
  box.append(table);
  const months = gap.medical_examiner.by_month;
  const offSeason = ["4", "5", "6", "9", "10"].reduce((sum, m) => sum + (months[m] || 0), 0);
  box.append(el("p", "", number(offSeason) + " of the " + number(gap.medical_examiner.total_all_dates) +
    " cold-related deaths the Medical Examiner has flagged since late " + gap.medical_examiner.first_flagged_death.slice(0, 4) +
    " were in April, May, June, September or October."));
  box.append(el("p", "muted", "The Medical Examiner's flag starts part-way through 2014 and both records are still open for 2026, so those two years are left out of the comparison. " + gap.note));
  box.append(sourceLine("Medical Examiner figures: ", gap.medical_examiner.source));
}

// National view only: words that NOAA's own accounts use. data/words.json.
async function drawWords(show) {
  const box = sectionBox("words");
  if (!show) return;
  const data = await loadOnce("words", "words.json");
  if (!data || state.current) return;
  box.hidden = false;
  box.append(el("h2", "", "What the accounts mention"));
  box.append(el("p", "muted", "Out of " + number(data.accounts_searched) + " fatal events that NOAA wrote up individually."));
  const bars = el("div", "word-bars");
  const counts = {};
  for (const word of data.words) counts[word.word] = word.accounts;
  drawBars(bars, counts, data.words.length, data.accounts_searched);
  box.append(bars);
  box.append(el("p", "muted", data.note));
}

// The place where most deaths were recorded, skipping "Unknown" and "Other".
function topPlace(counts) {
  const named = Object.entries(counts).filter(([place]) => place !== "Unknown" && place !== "Other");
  named.sort((a, b) => b[1] - a[1]);
  return named.length ? named[0][0] : null;
}

// NOAA keeps two things: a death total on each event, and a separate file of
// individual death records with a place. They do not always add up to the
// same number, in either direction. Say both.
function placesNote(counts, deaths) {
  const note = $("places-note");
  if (!note) return;
  const listed = Object.values(counts).reduce((sum, n) => sum + n, 0);
  note.textContent = "These bars count NOAA\u2019s individual death records: " + number(listed) +
    " here. Its event totals add up to " + number(deaths) +
    (listed === deaths ? "." : ". The two files do not always match.") +
    " \u201cUnknown\u201d is NOAA\u2019s own label.";
}

// Draw the tile map above the picker. Shade follows recorded deaths; a state
// with no deaths in the record is drawn empty and cannot be picked.
function drawTiles() {
  const picker = $("state-picker");
  const grid = el("div", "tiles");
  grid.id = "tiles";
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Pick a state on the map");
  const bySlug = new Map(state.index.states.map((row) => [row.slug, row]));
  const most = Math.max(...state.index.states.map((row) => row.deaths));
  for (const [abbr, column, line, slug] of TILES) {
    const row = bySlug.get(slug);
    const tile = el("button", "tile", abbr);
    tile.type = "button";
    tile.style.gridColumn = String(column + 1);
    tile.style.gridRow = String(line + 1);
    tile.dataset.slug = slug;
    if (row) {
      // Square-root scale, so small states still show against Texas and Illinois.
      tile.style.setProperty("--heat", (0.12 + 0.88 * Math.sqrt(row.deaths / most)).toFixed(3));
      tile.setAttribute("aria-label", row.state + ", " + number(row.deaths) + " recorded deaths");
      tile.title = row.state + ": " + number(row.deaths);
      tile.addEventListener("click", () => {
        picker.value = picker.value === slug ? "" : slug;
        picker.dispatchEvent(new Event("change"));
      });
    } else {
      tile.disabled = true;
      tile.setAttribute("aria-label", abbr + ", no winter deaths in NOAA's record");
      tile.title = "No winter deaths in NOAA's record";
    }
    grid.append(tile);
  }
  const key = el("p", "muted tiles-key", "Brighter means more deaths in NOAA's record. Tap a state, or use the list.");
  const label = document.querySelector('label[for="state-picker"]');
  label.before(grid, key);
}

// The real map, for screens wide enough to pick out a small state. Phones keep
// the squares, which are easier to hit with a finger. The shapes are in
// img/us-states.svg (made by tools/build_map_svg.py). If the file does not
// load, the squares stay on every screen.
async function drawMap() {
  const SVG = "http://www.w3.org/2000/svg";
  try {
    const response = await fetch("img/us-states.svg");
    if (!response.ok) return;
    const parsed = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
    if (parsed.documentElement.nodeName !== "svg") return;
    const map = document.adoptNode(parsed.documentElement);
    map.id = "state-map";
    map.setAttribute("role", "group");
    map.setAttribute("aria-label", "Pick a state on the map");
    const picker = $("state-picker");
    const bySlug = new Map(state.index.states.map((row) => [row.slug, row]));
    const most = Math.max(...state.index.states.map((row) => row.deaths));
    for (const shape of map.querySelectorAll("path[data-slug]")) {
      const row = bySlug.get(shape.dataset.slug);
      const title = document.createElementNS(SVG, "title");
      if (!row) {
        shape.classList.add("no-data");
        title.textContent = shape.dataset.name + ": no winter deaths in NOAA's record";
        shape.append(title);
        continue;
      }
      // The same square-root scale as the squares.
      shape.style.setProperty("--heat", (0.12 + 0.88 * Math.sqrt(row.deaths / most)).toFixed(3));
      shape.setAttribute("tabindex", "0");
      shape.setAttribute("role", "button");
      shape.setAttribute("aria-label", row.state + ", " + number(row.deaths) + " recorded deaths");
      title.textContent = row.state + ": " + number(row.deaths) + " recorded deaths";
      shape.append(title);
    }
    const pick = (shape) => {
      if (!shape || shape.classList.contains("no-data")) return;
      picker.value = picker.value === shape.dataset.slug ? "" : shape.dataset.slug;
      picker.dispatchEvent(new Event("change"));
    };
    map.addEventListener("click", (event) => pick(event.target.closest("path[data-slug]")));
    map.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      pick(event.target.closest("path[data-slug]"));
    });
    // The outline of the picked state, drawn last so it sits above its neighbours.
    const outline = document.createElementNS(SVG, "path");
    outline.setAttribute("class", "map-outline");
    outline.id = "state-map-outline";
    map.append(outline);
    $("tiles").before(map);
    $("app").classList.add("has-map");
    markTile(picker.value);
  } catch (error) {
    // no map: the squares and the list still pick a state
  }
}

function markTile(slug) {
  for (const tile of document.querySelectorAll(".tile")) {
    tile.setAttribute("aria-pressed", String(tile.dataset.slug === slug && slug !== ""));
  }
  const outline = $("state-map-outline");
  if (!outline) return;
  let picked = null;
  for (const shape of document.querySelectorAll("#state-map path[data-slug]")) {
    const on = shape.dataset.slug === slug && slug !== "";
    if (shape.hasAttribute("tabindex")) shape.setAttribute("aria-pressed", String(on));
    if (on) picked = shape;
  }
  outline.setAttribute("d", picked ? picked.getAttribute("d") : "");
}

function showNational() {
  const data = state.index;
  $("scope-name").textContent = "United States";
  $("deaths").textContent = number(data.totals.deaths);
  $("deaths-note").textContent =
    "deaths in winter weather events recorded by NOAA (storms, cold and avalanches), " +
    data.years[0] + " to " + data.years[1];
  drawBars($("places"), data.place_of_death);
  placesNote(data.place_of_death, data.totals.deaths);
  drawGuidance(topPlace(data.place_of_death));
  drawGap(null);
  drawCook(null);
  drawWords(true);
  $("accounts-section").hidden = true;
}

function filteredEvents() {
  if (state.place === "All") return state.events;
  return state.events.filter((event) => event.people.some((p) => p.place === state.place));
}

function describePeople(people) {
  return people.map((person) => {
    const who = [];
    if (person.sex === "M") who.push("male");
    if (person.sex === "F") who.push("female");
    if (person.age !== null) who.push("age " + person.age);
    return (who.length ? who.join(", ") : "person, details not recorded") + ": " + person.place;
  });
}

function eventCard(event) {
  const card = el("article", "account");
  const deaths = event.deaths_direct + event.deaths_indirect;
  card.append(el("h3", "", formatDate(event.date) + " · " + event.area));
  card.append(el("p", "meta", event.type + " · " + deaths + (deaths === 1 ? " death" : " deaths")));
  if (event.people.length) {
    const list = el("ul", "people");
    for (const line of describePeople(event.people)) list.append(el("li", "", line));
    card.append(list);
  }
  if (event.account_scope === "none") {
    card.append(el("p", "muted", "NOAA wrote no account of this event."));
  } else {
    card.append(el("p", "account-text", event.account));
    const scope = event.account_scope === "episode"
      ? "NOAA's account of the wider storm, not this event alone."
      : "NOAA's account of this event.";
    card.append(el("p", "muted", scope + " Record " + event.id + "."));
  }
  return card;
}

function drawAccounts(reset) {
  const list = $("accounts");
  const events = filteredEvents();
  if (reset) {
    list.replaceChildren();
    state.shown = 0;
  }
  const next = events.slice(state.shown, state.shown + PAGE_SIZE);
  for (const event of next) list.append(eventCard(event));
  state.shown += next.length;
  $("accounts-count").textContent =
    "Showing " + number(state.shown) + " of " + number(events.length) + " fatal events, newest first";
  $("more").hidden = state.shown >= events.length;
}

function drawPlaceFilter(row) {
  const select = $("place-filter");
  select.replaceChildren(new Option("All places of death", "All"));
  for (const place of Object.keys(row.place_of_death)) select.append(new Option(place, place));
  state.place = "All";
}

async function showState(slug) {
  markTile(slug || "");
  if (!slug) {
    state.current = null;
    showNational();
    return;
  }
  const row = state.index.states.find((item) => item.slug === slug);
  state.current = row;
  $("scope-name").textContent = row.state;
  $("deaths").textContent = number(row.deaths);
  $("deaths-note").textContent =
    "deaths in winter weather events recorded by NOAA (storms, cold and avalanches), " +
    state.index.years[0] + " to " + state.index.years[1];
  drawBars($("places"), row.place_of_death);
  placesNote(row.place_of_death, row.deaths);
  drawGuidance(topPlace(row.place_of_death));
  drawGap(row);
  drawCook(row);
  drawWords(false);
  drawPlaceFilter(row);
  $("accounts-section").hidden = false;
  $("accounts").replaceChildren(el("p", "muted", "Loading accounts…"));
  try {
    const response = await fetch("data/states/" + slug + ".json");
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    if (state.current !== row) return; // the visitor picked another state meanwhile
    state.events = data.events.slice().reverse();
    drawAccounts(true);
  } catch (error) {
    $("accounts").replaceChildren(el("p", "muted", "Could not load the accounts. Check your connection and try again."));
    $("accounts-count").textContent = "";
    $("more").hidden = true;
  }
}

async function start() {
  try {
    const response = await fetch("data/states.json");
    if (!response.ok) throw new Error("HTTP " + response.status);
    state.index = await response.json();
  } catch (error) {
    $("status").textContent = "Could not load the data. Check your connection and reload.";
    return;
  }
  try {
    const response = await fetch("data/guidance.json");
    if (response.ok) state.guidance = await response.json();
  } catch (error) {
    state.guidance = null; // the page still works without the guidance quotes
  }
  $("status").hidden = true;
  $("app").hidden = false;
  const picker = $("state-picker");
  for (const row of state.index.states) picker.append(new Option(row.state, row.slug));
  drawTiles();
  drawMap();
  picker.addEventListener("change", () => {
    showState(picker.value);
    // Keep the address in step, so a state can be linked to: record.html#texas
    history.replaceState(null, "", picker.value ? "#" + picker.value : location.pathname + location.search);
  });
  $("place-filter").addEventListener("change", (event) => {
    state.place = event.target.value;
    const counts = state.current ? state.current.place_of_death : state.index.place_of_death;
    drawGuidance(state.place === "All" ? topPlace(counts) : state.place);
    drawAccounts(true);
  });
  $("more").addEventListener("click", () => drawAccounts(false));
  const fromLink = () => {
    let slug = "";
    try {
      slug = decodeURIComponent(location.hash.slice(1)).toLowerCase();
    } catch (error) {
      slug = ""; // a broken link shows the national view
    }
    const known = state.index.states.some((item) => item.slug === slug);
    picker.value = known ? slug : "";
    showState(picker.value);
  };
  window.addEventListener("hashchange", fromLink);
  fromLink();
}

start();

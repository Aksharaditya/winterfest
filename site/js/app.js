// Core flow: pick a US state, see how winter storms killed people there,
// and read NOAA's own account of each fatal event.
// All numbers come from data/states.json and data/states/<slug>.json,
// which tools/build_storm_summary.py builds from the NOAA Storm Events Database.

const PAGE_SIZE = 10;
const $ = (id) => document.getElementById(id);

const state = { index: null, current: null, events: [], place: "All", shown: 0 };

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

function drawBars(target, counts) {
  target.replaceChildren();
  const entries = Object.entries(counts);
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  if (!total) {
    target.append(el("p", "muted", "NOAA recorded no place of death for these deaths."));
    return;
  }
  const max = Math.max(...entries.map(([, n]) => n));
  for (const [place, n] of entries.slice(0, 6)) {
    const row = el("div", "bar-row");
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

function showNational() {
  const data = state.index;
  $("scope-name").textContent = "United States";
  $("deaths").textContent = number(data.totals.deaths);
  $("deaths-note").textContent =
    "deaths in winter storms and cold recorded by NOAA, " + data.years[0] + " to " + data.years[1];
  drawBars($("places"), data.place_of_death);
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
    "deaths in winter storms and cold recorded by NOAA, " +
    state.index.years[0] + " to " + state.index.years[1];
  drawBars($("places"), row.place_of_death);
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
  $("status").hidden = true;
  $("app").hidden = false;
  const picker = $("state-picker");
  for (const row of state.index.states) picker.append(new Option(row.state, row.slug));
  picker.addEventListener("change", () => showState(picker.value));
  $("place-filter").addEventListener("change", (event) => {
    state.place = event.target.value;
    drawAccounts(true);
  });
  $("more").addEventListener("click", () => drawAccounts(false));
  showNational();
}

start();

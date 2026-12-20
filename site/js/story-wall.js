// story-wall.js: one square for each person in NOAA's fatality records for
// US winter weather, 1996 to 2026, drawn on a canvas.
//
// Every number here is read from data/people.json (built by
// tools/build_people.py from the state files). Nothing is typed by hand.
// NOAA publishes no names, so the squares carry none.
//
// Called by story.js: import("./story-wall.js").then(m => m.mount(section))

const CSS_URL = new URL("../css/story-wall.css?v=2", import.meta.url).href;
const DATA_URL = new URL("../data/people.json", import.meta.url).href;
const STATE_URL = (slug) => new URL("../data/states/" + slug + ".json", import.meta.url).href;
const RECORD_URL = (slug) => new URL("../record.html#" + slug, import.meta.url).href;

const FILL_MS = 1500;
const DIM = 0.13;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];
const FALLBACK = ["#e8894f", "#91c9df", "#c57e4d", "#6b7694"];

const fmt = (n) => n.toLocaleString("en-US");

function longDate(iso) {
  const [y, m, d] = String(iso).split("-");
  if (!m) return y;
  return (d ? Number(d) + " " : "") + MONTHS[Number(m) - 1] + " " + y;
}

function shortDate(iso) {
  const [y, m, d] = String(iso).split("-");
  if (!m) return y;
  return (d ? Number(d) + " " : "") + MONTHS[Number(m) - 1].slice(0, 3) + " " + y;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function addStyles() {
  const existing = document.querySelector("link[data-story-wall]");
  if (existing) return Promise.resolve();
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = CSS_URL;
  link.dataset.storyWall = "";
  const ready = new Promise((resolve) => {
    link.addEventListener("load", resolve, { once: true });
    link.addEventListener("error", resolve, { once: true });
    setTimeout(resolve, 2000);
  });
  document.head.append(link);
  return ready;
}

export async function mount(section) {
  if (!section || section.dataset.wallMounted) return;
  section.dataset.wallMounted = "1";
  const styles = addStyles();
  let data;
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error("HTTP " + response.status);
    data = await response.json();
    if (!data || !Array.isArray(data.rows) || data.rows.length === 0) throw new Error("no rows");
  } catch (error) {
    section.remove();
    return;
  }
  await styles;
  build(section, data);
}

function build(section, data) {
  const rows = data.rows;
  const N = rows.length;
  const events = data.events;
  const places = data.places;
  const groups = data.groups;

  // Per-square lookups, made once.
  const group = new Uint8Array(N);
  const members = groups.map(() => []);
  const yearStarts = [];
  let lastYear = "";
  for (let i = 0; i < N; i += 1) {
    const g = places[rows[i][1]][1];
    group[i] = g;
    members[g].push(i);
    const year = String(events[rows[i][0]][1]).slice(0, 4);
    if (year !== lastYear) {
      yearStarts.push({ year, index: i });
      lastYear = year;
    }
  }

  // ---- DOM ----
  const root = el("div", "sw");
  const stage = el("div", "sw-stage");
  const canvas = el("canvas", "sw-canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.setAttribute("aria-roledescription", "wall of records");
  canvas.setAttribute("aria-label",
    fmt(N) + " squares, one for each person in NOAA's winter weather fatality records, in date order.");
  canvas.setAttribute("aria-describedby", "sw-help sw-caption");
  const tip = el("div", "sw-tip");
  tip.hidden = true;
  tip.setAttribute("aria-hidden", "true");

  const panel = el("aside", "sw-panel");
  panel.hidden = true;
  panel.setAttribute("aria-labelledby", "sw-panel-title");
  stage.append(canvas, tip, panel);

  const foot = el("div", "sw-foot");
  const key = el("div", "sw-key");
  key.setAttribute("role", "group");
  key.setAttribute("aria-label", "Highlight one place of death");
  const buttons = [];
  const allButton = el("button", "sw-key-btn");
  allButton.type = "button";
  allButton.dataset.group = "-1";
  allButton.append(el("span", "sw-key-label", "All"), el("span", "sw-key-n", fmt(N)));
  buttons.push(allButton);
  groups.forEach((g, index) => {
    const button = el("button", "sw-key-btn");
    button.type = "button";
    button.dataset.group = String(index);
    button.title = "NOAA labels: " + (g.noaa.length ? g.noaa.join(", ") : "none");
    const swatch = el("span", "sw-swatch sw-swatch--" + g.key);
    swatch.setAttribute("aria-hidden", "true");
    button.append(swatch, el("span", "sw-key-label", g.label), el("span", "sw-key-n", fmt(members[index].length)));
    buttons.push(button);
  });
  key.append(...buttons);

  const caption = el("p", "sw-caption");
  caption.id = "sw-caption";
  caption.textContent =
    "Each square is one person in NOAA's Storm Events fatality records for US winter weather " +
    "(storms, snow, ice, cold and avalanches), " + shortDate(data.first) + " to " + shortDate(data.last) +
    ": " + fmt(N) + " records, in order of the event's date and coloured by where NOAA says the person died. " +
    "NOAA publishes no names. Its own death totals for the same events add up to " + fmt(data.event_deaths) +
    "; the two are kept in separate files and do not always match. " +
    "The wall draws the records in the 50 state files; the national count on the earlier screen also includes records outside them.";
  const help = el("p", "sw-help", "Arrow keys move between records, Page Up and Page Down jump a year, Enter opens NOAA's account, Escape closes it.");
  help.id = "sw-help";
  const live = el("p", "sw-vh");
  live.setAttribute("aria-live", "polite");
  foot.append(key, caption, help);
  root.append(stage, foot, live);
  section.append(root);

  // ---- colours ----
  let colours = FALLBACK.slice();
  let ink = "#dce9ef";
  let faint = "#6b7694";
  let mono = 'ui-sans-serif, system-ui, sans-serif';
  function readColours() {
    const style = getComputedStyle(root);
    colours = groups.map((g, i) => style.getPropertyValue("--sw-" + g.key).trim() || FALLBACK[i] || FALLBACK[3]);
    ink = style.getPropertyValue("--sw-ink").trim() || ink;
    faint = style.getPropertyValue("--sw-faint").trim() || faint;
    mono = style.getPropertyValue("--mono").trim() || mono;
  }
  readColours();

  // ---- state ----
  let shown = 0;
  let highlight = -1;
  let hoverI = -1;
  let focusI = -1;
  let openI = -1;
  let hasFocus = false; // keyboard focus only: a mouse click does not draw the focus ring
  let pointerDown = false;
  const L = { dpr: 1, W: 0, H: 0, R: 1, cols: 1, cell: 1, sq: 1, ox: 0, oy: 0, axisY: 0 };

  // ---- layout ----
  function layout() {
    const rect = stage.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return false;
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const W = Math.round(rect.width * dpr);
    const H = Math.round(rect.height * dpr);
    const axis = Math.round(26 * dpr);
    const gridH = H - axis;
    let best = { cell: 0, R: 1 };
    for (let R = 1; R <= N; R += 1) {
      const cols = Math.ceil(N / R);
      const cell = Math.floor(Math.min(W / cols, gridH / R));
      if (cell > best.cell || (cell === best.cell && Math.ceil(N / R) * R - N < Math.ceil(N / best.R) * best.R - N)) {
        best = { cell, R };
      }
      if (R * 1 > gridH) break;
    }
    const cell = Math.max(1, best.cell);
    const R = best.R;
    const cols = Math.ceil(N / R);
    const gap = cell >= 6 ? Math.max(1, Math.round(cell * 0.16)) : cell >= 3 ? 1 : 0;
    const gridW = cols * cell - gap;
    const gridHeight = R * cell - gap;
    canvas.width = W;
    canvas.height = H;
    Object.assign(L, {
      dpr, W, H, R, cols, cell, sq: cell - gap,
      ox: Math.floor((W - gridW) / 2),
      oy: Math.max(0, Math.floor((gridH - gridHeight) / 2)),
    });
    L.axisY = L.oy + gridHeight + Math.round(8 * dpr);
    return true;
  }

  const posX = (i) => L.ox + Math.floor(i / L.R) * L.cell;
  const posY = (i) => L.oy + (i % L.R) * L.cell;

  // ---- drawing ----
  const ctx = canvas.getContext("2d");
  function draw() {
    if (!L.W) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, L.W, L.H);
    const sq = L.sq;
    for (let g = 0; g < members.length; g += 1) {
      ctx.fillStyle = colours[g];
      ctx.globalAlpha = highlight === -1 || highlight === g ? 1 : DIM;
      const list = members[g];
      for (let k = 0; k < list.length; k += 1) {
        const i = list[k];
        if (i >= shown) break;
        ctx.fillRect(posX(i), posY(i), sq, sq);
      }
    }
    ctx.globalAlpha = 1;
    drawAxis();
    const rings = new Set();
    if (openI >= 0) rings.add(openI);
    if (hasFocus && focusI >= 0) rings.add(focusI);
    if (hoverI >= 0) rings.add(hoverI);
    for (const i of rings) if (i < shown) ring(i);
  }

  function ring(i) {
    const x = posX(i);
    const y = posY(i);
    ctx.fillStyle = colours[group[i]];
    ctx.fillRect(x, y, L.sq, L.sq);
    const lw = Math.max(1, Math.round(1.5 * L.dpr));
    const off = Math.round(L.dpr) + lw / 2;
    ctx.lineWidth = lw;
    ctx.strokeStyle = ink;
    ctx.strokeRect(x - off, y - off, L.sq + off * 2, L.sq + off * 2);
  }

  function drawAxis() {
    const d = L.dpr;
    ctx.font = Math.round(11 * d) + "px " + mono;
    ctx.textBaseline = "top";
    ctx.fillStyle = faint;
    let labelEnd = -Infinity;
    for (let k = 0; k < yearStarts.length; k += 1) {
      const { year, index } = yearStarts[k];
      if (index >= shown) break;
      const x = posX(index);
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x, L.axisY, Math.max(1, Math.round(d)), Math.round(5 * d));
      const width = ctx.measureText(year).width;
      if (x > labelEnd + 6 * d && x + width <= L.W) {
        ctx.globalAlpha = 0.9;
        ctx.fillText(year, x, L.axisY + Math.round(8 * d));
        labelEnd = x + width;
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---- hit testing ----
  function indexAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * L.dpr - L.ox;
    const y = (clientY - rect.top) * L.dpr - L.oy;
    if (x < 0 || y < 0) return -1;
    const col = Math.floor(x / L.cell);
    const row = Math.floor(y / L.cell);
    if (col >= L.cols || row >= L.R) return -1;
    const i = col * L.R + row;
    return i < shown ? i : -1;
  }

  // ---- words for one record ----
  function record(i) {
    const row = rows[i];
    const event = events[row[0]];
    const state = data.states[event[2]];
    const age = row[2] == null ? "age not given" : "age " + row[2];
    const sex = row[3] ? data.sex[row[3]] : "sex not given";
    return {
      date: event[1],
      state: state[0],
      slug: state[1],
      id: event[0],
      type: data.types[event[3]],
      place: places[row[1]][0],
      group: groups[group[i]],
      who: sex + ", " + age,
      direct: row[4] ? "Direct" : "Indirect",
    };
  }

  function sentence(i) {
    const r = record(i);
    return "Record " + fmt(i + 1) + " of " + fmt(N) + ". " + longDate(r.date) + ", " + r.state + ". " +
      r.type + ". Place of death: " + r.place + ". " + r.who + ". " + r.direct + " death.";
  }

  // ---- tooltip ----
  function showTip(i) {
    if (i < 0) {
      tip.hidden = true;
      return;
    }
    const r = record(i);
    tip.replaceChildren();
    const top = el("span", "sw-tip-date", shortDate(r.date) + " · " + r.state);
    const place = el("span", "sw-tip-place");
    const swatch = el("span", "sw-swatch sw-swatch--" + r.group.key);
    place.append(swatch, document.createTextNode(r.place));
    const who = el("span", "sw-tip-who", r.who + " · " + r.direct.toLowerCase());
    const type = el("span", "sw-tip-type", r.type);
    tip.append(top, place, who, type);
    tip.hidden = false;
    const d = L.dpr;
    const sx = posX(i) / d;
    const sy = posY(i) / d;
    const size = L.sq / d;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    let left = sx + size + 14;
    if (left + tw > sw - 4) left = sx - tw - 14;
    let topPx = sy - th / 2 + size / 2;
    topPx = Math.max(4, Math.min(sh - th - 4, topPx));
    tip.style.transform = "translate(" + Math.round(Math.max(4, left)) + "px," + Math.round(topPx) + "px)";
  }

  function refreshTip() {
    if (hoverI >= 0) showTip(hoverI);
    else if (hasFocus && focusI >= 0 && focusI < shown) showTip(focusI);
    else showTip(-1);
  }

  // ---- side panel ----
  const stateCache = new Map();
  function loadState(slug) {
    if (!stateCache.has(slug)) {
      stateCache.set(slug, fetch(STATE_URL(slug)).then((response) => {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      }).catch((error) => {
        stateCache.delete(slug);
        throw error;
      }));
    }
    return stateCache.get(slug);
  }

  let panelToken = 0;
  function openPanel(i) {
    if (i < 0 || i >= shown) return;
    openI = i;
    const r = record(i);
    const token = ++panelToken;
    const squareX = (posX(i) + L.sq / 2) / L.dpr;
    const onRight = squareX < stage.clientWidth / 2;
    panel.classList.toggle("sw-panel--right", onRight);
    panel.classList.toggle("sw-panel--left", !onRight);

    panel.replaceChildren();
    const close = el("button", "sw-close", "Close");
    close.type = "button";
    close.addEventListener("click", () => closePanel(true));
    const count = el("p", "sw-panel-meta", "Record " + fmt(i + 1) + " of " + fmt(N));
    const title = el("h3", "sw-panel-title", r.type + ", " + r.state);
    title.id = "sw-panel-title";
    title.tabIndex = -1;
    const when = el("p", "sw-panel-meta", longDate(r.date));
    const facts = el("dl", "sw-facts");
    const fact = (term, value, swatchKey) => {
      const dt = el("dt", "", term);
      const dd = el("dd");
      if (swatchKey) {
        const swatch = el("span", "sw-swatch sw-swatch--" + swatchKey);
        swatch.setAttribute("aria-hidden", "true");
        dd.append(swatch);
      }
      dd.append(document.createTextNode(value));
      facts.append(dt, dd);
    };
    fact("Place of death", r.place, r.group.key);
    fact("Age", rows[i][2] == null ? "Not given" : String(rows[i][2]));
    fact("Sex", rows[i][3] ? data.sex[rows[i][3]] : "Not given");
    fact("NOAA type", r.direct + " death");
    const totals = el("p", "sw-panel-note");
    const heading = el("h4", "sw-panel-sub", "NOAA's account");
    const account = el("div", "sw-account");
    account.append(el("p", "sw-panel-note", "Loading NOAA's account…"));
    const link = el("a", "sw-link", "Open the record for " + r.state);
    link.href = RECORD_URL(r.slug);
    panel.append(close, count, title, when, facts, totals, heading, account, link);
    panel.hidden = false;
    panel.scrollTop = 0;
    live.textContent = sentence(i) + " NOAA's account is open.";
    draw();
    title.focus({ preventScroll: true });

    loadState(r.slug).then((state) => {
      if (token !== panelToken) return;
      const event = (state.events || []).find((item) => item.id === r.id);
      account.replaceChildren();
      if (!event) {
        account.append(el("p", "sw-panel-note", "This event is not in the state file. The record page lists every fatal event."));
        return;
      }
      if (event.area) title.textContent = r.type + ", " + event.area + ", " + r.state;
      const total = event.deaths_direct + event.deaths_indirect;
      totals.textContent = "NOAA counted " + fmt(total) + (total === 1 ? " death" : " deaths") +
        " in this event: " + fmt(event.deaths_direct) + " direct, " + fmt(event.deaths_indirect) + " indirect.";
      if (event.account_scope === "episode") {
        account.append(el("p", "sw-panel-note", "NOAA wrote no account for this one event. This is its account of the wider storm episode."));
      }
      if (event.account) account.append(el("p", "sw-account-text", event.account));
      else account.append(el("p", "sw-panel-note", "NOAA wrote no account for this event."));
    }).catch(() => {
      if (token !== panelToken) return;
      account.replaceChildren(el("p", "sw-panel-note", "NOAA's account could not be loaded. The record page has it."));
    });
  }

  function closePanel(returnFocus) {
    if (panel.hidden) return;
    const hadFocus = panel.contains(document.activeElement);
    panel.hidden = true;
    panelToken += 1;
    openI = -1;
    draw();
    if (returnFocus || hadFocus) canvas.focus({ preventScroll: true });
  }

  // ---- mouse ----
  canvas.addEventListener("mousemove", (event) => {
    const i = indexAt(event.clientX, event.clientY);
    canvas.style.cursor = i >= 0 ? "pointer" : "default";
    if (i === hoverI) return;
    hoverI = i;
    draw();
    refreshTip();
  });
  canvas.addEventListener("mouseleave", () => {
    hoverI = -1;
    canvas.style.cursor = "default";
    draw();
    refreshTip();
  });
  canvas.addEventListener("click", (event) => {
    const i = indexAt(event.clientX, event.clientY);
    if (i < 0) return;
    focusI = i;
    openPanel(i);
  });

  // ---- keyboard ----
  function nearestIn(list, target, direction) {
    // first member at or after target (direction 1) or at or before it (-1)
    let lo = 0;
    let hi = list.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (direction > 0 ? list[mid] >= target : list[mid] <= target) {
        found = mid;
        if (direction > 0) hi = mid - 1;
        else lo = mid + 1;
      } else if (direction > 0) lo = mid + 1;
      else hi = mid - 1;
    }
    return found === -1 ? -1 : list[found];
  }

  function moveTo(target, direction) {
    const last = shown - 1;
    if (last < 0) return;
    let i = Math.max(0, Math.min(last, target));
    if (highlight >= 0) {
      const list = members[highlight];
      let j = nearestIn(list, i, direction || 1);
      if (j < 0 || j > last) j = nearestIn(list, i, -(direction || 1));
      if (j < 0 || j > last) return;
      i = j;
    }
    if (i === focusI) return;
    focusI = i;
    live.textContent = sentence(i);
    draw();
    refreshTip();
  }

  canvas.addEventListener("mousedown", () => { pointerDown = true; });
  canvas.addEventListener("keydown", (event) => {
    if (shown === 0) return;
    hasFocus = true;
    const start = focusI < 0 ? 0 : focusI;
    let handled = true;
    switch (event.key) {
      case "ArrowDown": moveTo(start + 1, 1); break;
      case "ArrowUp": moveTo(start - 1, -1); break;
      case "ArrowRight": moveTo(start + L.R, 1); break;
      case "ArrowLeft": moveTo(start - L.R, -1); break;
      case "Home": moveTo(0, 1); break;
      case "End": moveTo(shown - 1, -1); break;
      case "PageDown": {
        const next = yearStarts.find((y) => y.index > start);
        moveTo(next ? next.index : shown - 1, 1);
        break;
      }
      case "PageUp": {
        // start of this year, or of the year before when already at a start
        let target = 0;
        for (const y of yearStarts) {
          if (y.index < start) target = y.index;
        }
        moveTo(target, -1);
        break;
      }
      case "Enter":
      case " ":
        if (focusI < 0) moveTo(0, 1);
        openPanel(focusI);
        break;
      default: handled = false;
    }
    if (handled) event.preventDefault();
  });
  canvas.addEventListener("focus", () => {
    const viaPointer = pointerDown;
    pointerDown = false;
    if (viaPointer) return;
    hasFocus = true;
    if (focusI < 0 && shown > 0) {
      focusI = highlight >= 0 ? (members[highlight][0] ?? 0) : 0;
      if (focusI >= shown) focusI = 0;
    }
    if (focusI >= 0 && focusI < shown) live.textContent = sentence(focusI);
    draw();
    refreshTip();
  });
  canvas.addEventListener("blur", () => {
    hasFocus = false;
    draw();
    refreshTip();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      closePanel(root.contains(document.activeElement));
    }
  });

  // ---- highlight buttons ----
  function setHighlight(g) {
    highlight = g;
    buttons.forEach((button) => {
      button.setAttribute("aria-pressed", String(Number(button.dataset.group) === g));
    });
    root.dataset.highlight = g >= 0 ? groups[g].key : "all";
    if (g >= 0 && focusI >= 0 && group[focusI] !== g) {
      const j = nearestIn(members[g], focusI, 1);
      focusI = j >= 0 && j < shown ? j : nearestIn(members[g], focusI, -1);
    }
    live.textContent = g >= 0
      ? groups[g].label + ": " + fmt(members[g].length) + " of " + fmt(N) + " records highlighted."
      : "All " + fmt(N) + " records shown.";
    draw();
    refreshTip();
  }
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const g = Number(button.dataset.group);
      setHighlight(g === highlight ? -1 : g);
    });
  });
  setHighlight(-1);
  live.textContent = "";

  // ---- size ----
  let sizeQueued = false;
  function resize() {
    if (sizeQueued) return;
    sizeQueued = true;
    requestAnimationFrame(() => {
      sizeQueued = false;
      if (layout()) {
        draw();
        if (!tip.hidden) refreshTip();
      }
    });
  }
  new ResizeObserver(resize).observe(stage);
  window.addEventListener("resize", resize);
  layout();
  draw();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      readColours();
      draw();
    });
  }

  // ---- fill in once, the first time the wall is seen ----
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function fill() {
    if (reduce) {
      shown = N;
      draw();
      return;
    }
    const start = performance.now();
    const finish = () => {
      if (shown !== N) {
        shown = N;
        draw();
      }
    };
    const step = (now) => {
      const t = (now - start) / FILL_MS;
      if (t >= 1) {
        finish();
        return;
      }
      shown = Math.max(shown, Math.floor(N * t));
      draw();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(finish, FILL_MS + 100); // a throttled tab still ends at the full count
  }
  if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        seen.disconnect();
        fill();
      }
    }, { threshold: 0.35 });
    seen.observe(stage);
  } else {
    fill();
  }
}

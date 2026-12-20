// Crew check on the test page: "Who is testing?" inside #u-crew. Several people
// can share one phone, each with their own warm baseline. With nobody added it
// is a single quiet link, so the solo test stays as it was.
//
// Switching person writes "umbles.person.v1" and fires "umbles:person";
// umbles.js then redraws the start screen with that person's baseline.
// Names stay on this phone. Nothing is sent anywhere.

import {
  CREW_KEY, PERSON_KEY, NAME_MAX, list, add, remove, current, setCurrent,
} from "./crew-store.js";

const root = document.getElementById("u-crew");

function browserStorage() {
  try {
    if (window.localStorage) return window.localStorage;
  } catch (error) {
    // storage blocked: fall through
  }
  return {
    length: 0,
    key: () => null,
    getItem: () => null,
    setItem() { throw new Error("storage blocked"); },
    removeItem() {},
  };
}

function h(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (name === "text") node.textContent = value;
    else if (name === "class") node.className = value;
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children);
  return node;
}

const ERRORS = {
  empty: "Type a first name or call sign.",
  "too-long": "Keep it to " + NAME_MAX + " characters or fewer.",
  duplicate: "That name is already on this phone. Add an initial or use a call sign.",
  storage: "This browser is blocking storage (private mode does this), so a crew cannot be saved here.",
};

if (root) {
  const storage = browserStorage();
  let formOpen = false;
  let armTimer = null;
  let phase = "start";

  root.classList.add("crew-picker");

  const intro = h("button", { type: "button", class: "crew-link", "aria-expanded": "false",
    "aria-controls": "crew-add-form", text: "Testing more than one person? Add a crew" });

  const chips = h("div", { class: "crew-chips" });
  const who = h("fieldset", { class: "crew-who" },
    h("legend", { class: "crew-legend", text: "Who is testing?" }), chips);

  const status = h("p", { class: "crew-status", role: "status", "aria-live": "polite" });

  const addOpener = h("button", { type: "button", class: "crew-link", "aria-expanded": "false",
    "aria-controls": "crew-add-form", text: "Add a person" });
  const boardLink = h("a", { class: "crew-link", href: "crew.html", text: "Crew board" });
  const removeButton = h("button", { type: "button", class: "crew-link crew-remove" });
  const tools = h("div", { class: "crew-tools" }, addOpener, boardLink, removeButton);

  const input = h("input", {
    id: "crew-name", name: "crew-name", type: "text", maxlength: String(NAME_MAX), autocomplete: "off",
    autocapitalize: "words", spellcheck: "false", enterkeyhint: "done", "aria-describedby": "crew-add-error crew-add-note",
  });
  const error = h("p", { id: "crew-add-error", class: "crew-error", "aria-live": "assertive" });
  const cancel = h("button", { type: "button", class: "crew-link", text: "Cancel" });
  const form = h("form", { id: "crew-add-form", class: "crew-add", novalidate: true },
    h("label", { for: "crew-name", class: "crew-legend", text: "First name or call sign" }),
    h("div", { class: "crew-add-row" }, input, h("button", { type: "submit", class: "crew-add-go", text: "Add" })),
    error,
    h("p", { id: "crew-add-note", class: "fine",
      text: "Each person gets their own warm baseline and runs on this phone. Names stay on this phone only." }),
    cancel);

  root.replaceChildren(intro, who, status, tools, form);

  function nameOf(id, crew) {
    if (!id) return "Me";
    const person = crew.find((entry) => entry.id === id);
    return person ? person.name : "Me";
  }

  function tell(message) {
    status.textContent = message;
  }

  // Undo a first "remove" tap, and put the button's words back.
  function disarm() {
    clearTimeout(armTimer);
    armTimer = null;
    delete removeButton.dataset.armed;
    const id = current(storage);
    removeButton.textContent = id ? "Remove " + nameOf(id, list(storage)) : "";
  }

  function personChanged() {
    document.dispatchEvent(new CustomEvent("umbles:person"));
  }

  // Draw the control for the current crew. Status text is set by the caller.
  function render() {
    const crew = list(storage);
    const id = current(storage);
    const hasCrew = crew.length > 0;
    disarm();

    intro.hidden = hasCrew || formOpen;
    who.hidden = !hasCrew;
    tools.hidden = !hasCrew;
    form.hidden = !formOpen;
    intro.setAttribute("aria-expanded", String(formOpen));
    addOpener.setAttribute("aria-expanded", String(formOpen));
    addOpener.hidden = formOpen;

    chips.replaceChildren();
    for (const person of [{ id: "", name: "Me" }, ...crew]) {
      const radio = h("input", { type: "radio", name: "crew-person", value: person.id });
      radio.checked = person.id === id;
      chips.append(h("label", { class: "crew-chip" }, radio, h("span", { text: person.name })));
    }

    removeButton.hidden = !id;
    if (!hasCrew && !formOpen) tell("");
  }

  function open() {
    formOpen = true;
    error.textContent = "";
    input.removeAttribute("aria-invalid");
    render();
    input.focus();
  }

  function close(focusAfter) {
    formOpen = false;
    input.value = "";
    error.textContent = "";
    input.removeAttribute("aria-invalid");
    render();
    if (focusAfter) focusAfter.focus();
  }

  function focusChecked() {
    const checked = chips.querySelector("input:checked");
    if (checked) checked.focus();
  }

  intro.addEventListener("click", open);
  addOpener.addEventListener("click", open);
  cancel.addEventListener("click", () => close(list(storage).length ? addOpener : intro));
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close(list(storage).length ? addOpener : intro);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = add(storage, input.value);
    if (!result.ok) {
      error.textContent = ERRORS[result.reason];
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }
    // Someone is added so they can be tested: they are the one testing now.
    if (!setCurrent(storage, result.person.id)) {
      error.textContent = ERRORS.storage;
      return;
    }
    formOpen = false;
    input.value = "";
    error.textContent = "";
    input.removeAttribute("aria-invalid");
    render();
    tell("Added " + result.person.name + ". Now testing " + result.person.name +
      ", against their own warm baseline.");
    personChanged();
    focusChecked();
  });

  chips.addEventListener("change", (event) => {
    const radio = event.target;
    if (!radio || radio.name !== "crew-person") return;
    const crew = list(storage);
    if (!setCurrent(storage, radio.value)) {
      render();
      tell(ERRORS.storage);
      return;
    }
    disarm();
    removeButton.hidden = !radio.value;
    tell("Now testing " + nameOf(radio.value, crew) + ".");
    personChanged();
  });

  // Two taps: the first one asks, the second one removes.
  removeButton.addEventListener("click", () => {
    const id = current(storage);
    if (!id) return;
    const name = nameOf(id, list(storage));
    if (!removeButton.dataset.armed) {
      removeButton.dataset.armed = "true";
      removeButton.textContent = "Tap again to remove " + name + " and their scores";
      armTimer = setTimeout(disarm, 5000);
      return;
    }
    const result = remove(storage, id);
    render();
    if (!result.ok) {
      tell("Could not remove " + name + ". " + ERRORS.storage);
      return;
    }
    tell("Removed " + name + " and their scores from this phone. Now testing " +
      (result.crew.length ? "Me" : "this phone's owner") + ".");
    personChanged();
    if (result.crew.length) focusChecked();
    else intro.focus();
  });

  // Only shown on the start screen, never during a run or on a result.
  document.addEventListener("umbles:phase", (event) => {
    phase = event.detail && event.detail.phase;
    root.hidden = phase !== "start";
    if (root.hidden) disarm();
  });

  // Another tab changed the crew: redraw, and let the start screen catch up.
  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== CREW_KEY && event.key !== PERSON_KEY) return;
    render();
    if (phase === "start") personChanged();
  });

  // A person id that is no longer on the crew falls back to the owner, so
  // nobody's runs are saved under a removed name.
  let stored = "";
  try {
    stored = storage.getItem(PERSON_KEY) || "";
  } catch (error) {
    stored = "";
  }
  if (stored && !current(storage)) {
    setCurrent(storage, "");
    personChanged();
  }

  // The crew board links here with #u-crew: with no crew yet, open the form.
  formOpen = location.hash === "#u-crew" && list(storage).length === 0;
  render();
  if (list(storage).length) tell("Now testing " + nameOf(current(storage), list(storage)) + ".");
  if (formOpen) input.focus({ preventScroll: true });
}

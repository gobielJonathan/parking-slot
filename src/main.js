import "./styles.css";
import { mountMap } from "./map.js";
import { cameraIcon, closeIcon, el, fullIcon, homeIcon, icon, pinIcon, walkIcon } from "./ui.js";
import { addPlace, compressPhoto, deletePlace, deleteSpot, leaveSpot, loadPlaces, loadSpots, mallCode, requestPersistentStorage, saveSpot, touchPlace } from "./store.js";
import { bestRecent, formatDistance, getFix, mapsUrl, nearestPlace, walkBack, watchFixes } from "./geo.js";
import { FLOORS, LETTERS, PILLAR_COLORS, codeLabel, dotNode, openViewer, pillarArt } from "./pillar.js";

const app = document.querySelector("#app");
const state = {
  screen: "home",
  spots: [],
  places: [],
  gps: "idle",
  draft: blankDraft(),
  photoUrl: "",
  error: "",
};

function blankDraft() {
  return {
    kind: "apartment",
    placeId: "apartment",
    placeName: "Apartment",
    nearbyId: "",
    touched: false,
    stallId: "",
    zone: "",
    slot: 0,
    floor: "",
    letter: "",
    number: "",
    color: "",
    gate: "",
    note: "",
    photo: null,
    fixes: [],
    geo: null,
  };
}

function currentSpot() {
  return state.spots.find((spot) => spot.current) || null;
}

const backIcon = () => icon(`<path d="M13.5 5.5 L7.5 11 L13.5 16.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`);
const clockIcon = () => {
  const svg = icon(`<circle cx="11" cy="11" r="7.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 6.6 V11.2 L13.6 12.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`);
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  return svg;
};
function header(title, onBack, trailing) {
  return el("header", { class: "nav" }, [
    el("button", { class: "icon-btn", type: "button", "aria-label": "Back", onclick: onBack }, [backIcon()]),
    el("h1", { text: title }),
    trailing || el("span"),
  ]);
}

function brandBar() {
  return el("header", { class: "top" }, [
    el("div", { class: "brand" }, [el("span", { class: "mark", "aria-hidden": "true" }), "Parked"]),
    el("button", { class: "link-btn", type: "button", text: "History", onclick: () => go("history") }),
  ]);
}

const blobUrls = new Map();

function blobUrl(id, blob) {
  if (!blob) return "";
  const existing = blobUrls.get(id);
  if (existing?.blob === blob) return existing.url;
  if (existing) URL.revokeObjectURL(existing.url);
  const url = URL.createObjectURL(blob);
  blobUrls.set(id, { blob, url });
  return url;
}

function expandIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("viewBox", "0 0 18 18");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<path d="M3 7 V3 H7 M11 3 H15 V7 M15 11 V15 H11 M7 15 H3 V11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  return svg;
}

function zoomButton(label, action, child) {
  return el("button", { class: "tool icon-tool", type: "button", "data-zoom": action, "aria-label": label }, [child]);
}

function stage(mode) {
  return el("div", { class: "stage", "data-map": mode }, [
    el("div", { class: "map" }),
    el("div", { class: "stage-bar" }, [
      el("button", { class: "tool", type: "button", "data-cam": "spot", text: "My spot" }),
      el("div", { class: "zoom-tools" }, [
        zoomButton("Zoom in", "in", el("span", { text: "+" })),
        zoomButton("Zoom out", "out", el("span", { text: "−" })),
        zoomButton("Full screen", "full", expandIcon()),
      ]),
    ]),
  ]);
}

function parkedAgo(iso) {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 1) return "Parked just now";
  if (minutes < 60) return `Parked ${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Parked ${hours}h ago`;
  return `Parked ${Math.round(hours / 24)}d ago`;
}

function historyWhen(iso) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((startToday - start) / 86400000);
  if (diff === 0) return `Today · ${time}`;
  if (diff === 1) return `Yesterday · ${time}`;
  return `${date.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })} · ${time}`;
}

function emptyArt() {
  const wrap = el("div", { class: "empty-art" });
  wrap.innerHTML = `<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Empty parking bay">
    <defs>
      <linearGradient id="e-bg" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="#3a413c"/><stop offset="100%" stop-color="#171c19"/>
      </linearGradient>
      <pattern id="e-stripes" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
        <rect width="14" height="14" fill="#1a1a1a"/><rect width="7" height="14" fill="#8a6a22"/>
      </pattern>
    </defs>
    <rect width="320" height="200" fill="url(#e-bg)"/>
    <rect width="320" height="16" fill="#0d100e"/>
    <path d="M0 118 H320 V200 H0 Z" fill="#1a201c"/>
    <path d="M96 118 L48 188" stroke="#f0b429" stroke-width="4" fill="none"/>
    <path d="M224 118 L272 188" stroke="#f0b429" stroke-width="4" fill="none"/>
    <path d="M128 34 H192 L204 126 H116 Z" fill="#9a9a90"/>
    <path d="M124 90 H196 L204 126 H116 Z" fill="url(#e-stripes)"/>
  </svg>`;
  return wrap;
}

function renderEmpty() {
  return el("main", { class: "screen" }, [
    brandBar(),
    el("div", { class: "empty-wrap" }, [
      emptyArt(),
      el("h2", { text: "No spot saved" }),
      el("p", { text: "Tap your stall on the map when you park. It stays here, big enough to read in the garage." }),
    ]),
    el("div", { class: "dock" }, [
      el("button", { class: "btn btn-primary", type: "button", text: "Save my spot", onclick: () => go("save") }),
    ]),
  ]);
}

function renderApartmentHome(spot) {
  const photo = spot.photo ? el("div", { class: "photo" }, [
    el("img", { src: blobUrl(spot.id, spot.photo), alt: `Photo of stall ${spot.zone}${spot.slot}` }),
  ]) : null;
  const note = spot.note
    ? el("div", { class: "note" }, [el("span", { class: "label", text: "Note" }), el("p", { text: spot.note })])
    : null;
  return el("main", { class: "screen" }, [
    brandBar(),
    el("div", { class: "scroll" }, [
      el("p", { class: "kicker", text: "Current spot" }),
      el("h1", { class: "level", text: `${spot.zone}${spot.slot}` }),
      el("p", { class: "where", text: `Zone ${spot.zone} · Slot ${spot.slot}` }),
      photo,
      stage("focus"),
      el("p", { class: "when" }, [clockIcon(), ` ${parkedAgo(spot.savedAt)}`]),
      note,
      el("button", { class: "text-btn", type: "button", text: "Show on map", onclick: () => go("plan") }),
    ].filter(Boolean)),
    el("div", { class: "dock" }, [
      el("button", {
        class: "btn btn-leave",
        type: "button",
        text: "I've left",
        onclick: async () => {
          state.spots = await leaveSpot(spot.id);
          go("home");
        },
      }),
    ]),
  ]);
}

function photoBlock(withLabel = true) {
  const block = el("div", { class: "field" });
  const input = el("input", {
    class: "file-input",
    id: "photo-input",
    type: "file",
    accept: "image/*",
    capture: "environment",
  });
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      state.draft.photo = await compressPhoto(file);
      if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
      state.photoUrl = URL.createObjectURL(state.draft.photo);
      state.error = "";
      paintPhoto(block);
    } catch {
      state.error = "Couldn't read that photo.";
      render();
    }
  });
  if (withLabel) block.append(el("span", { class: "label", text: "Photo" }));
  block.append(input);
  paintPhoto(block);
  return block;
}

function paintPhoto(block) {
  block.querySelector(".photo-frame, .photo-empty")?.remove();
  const input = block.querySelector("input");
  const open = () => input.click();
  if (!state.draft.photo) {
    block.append(el("button", { class: "photo-empty", type: "button", onclick: open }, [
      cameraIcon(28),
      "Add photo",
    ]));
    return;
  }
  const frame = el("div", { class: "photo-frame" }, [
    el("img", { src: state.photoUrl, alt: "Photo of the parking spot" }),
    el("button", { class: "photo-remove", type: "button", "aria-label": "Remove photo", onclick: () => {
      state.draft.photo = null;
      if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
      state.photoUrl = "";
      paintPhoto(block);
    } }, [closeIcon()]),
    el("button", { class: "photo-retake", type: "button", onclick: open }, [cameraIcon(15), "Retake"]),
  ]);
  block.append(frame);
}

function renderApartmentSave() {
  const chosen = Boolean(state.draft.stallId);
  const code = el("p", { class: chosen ? "pick-code" : "pick-code is-empty", "data-code": "1", text: chosen ? state.draft.stallId : "—" });
  const where = el("p", {
    class: "pick-where",
    "data-spot": "1",
    text: chosen ? `Zone ${state.draft.zone} · Slot ${state.draft.slot}` : "Tap a slot on the map",
  });
  const note = el("input", {
    class: "input",
    id: "note-input",
    type: "text",
    maxlength: "240",
    placeholder: "near the lift lobby",
    value: state.draft.note,
    "aria-label": "Note",
  });
  note.addEventListener("input", () => {
    state.draft.note = note.value;
    state.draft.touched = true;
  });
  const save = el("button", {
    class: "btn btn-primary",
    type: "button",
    text: "Save my spot",
    disabled: chosen ? null : "",
    onclick: onSave,
  });
  if (!chosen) save.disabled = true;
  const screen = el("main", { class: "screen save-screen" }, [
    header("Save spot", () => go("home")),
    ...placeChrome(),
    el("div", { class: "scroll" }, [
      stage("pick"),
      el("p", { class: "gesture", text: "Drag to pan · pinch to zoom · tap a slot" }),
      el("form", { class: "form" }, [
        el("div", { class: "chosen" }, [el("span", { class: "label", text: "Chosen spot" }), code, where]),
        photoBlock(),
        el("div", { class: "field" }, [
          el("div", { class: "label-row" }, [el("span", { class: "label", text: "Note" }), el("span", { class: "hint", text: "Optional" })]),
          note,
        ]),
        state.error ? el("p", { class: "form-error", text: state.error }) : el("span"),
      ]),
    ]),
    el("div", { class: "dock" }, [save]),
  ]);
  screen._onPick = (stall) => {
    state.draft.touched = true;
    state.draft.stallId = stall.id;
    state.draft.zone = stall.zone;
    state.draft.slot = stall.n;
    code.classList.remove("is-empty");
    code.textContent = stall.id;
    where.textContent = `Zone ${stall.zone} · Slot ${stall.n}`;
    save.disabled = false;
  };
  return screen;
}

async function onSave() {
  const draft = state.draft;
  if (draft.kind === "mall") {
    if (!mallReady(draft)) return;
    draft.geo = bestRecent(draft.fixes);
  } else if (!draft.stallId) {
    return;
  }
  state.spots = await saveSpot(draft);
  if (draft.kind === "mall") {
    try {
      state.places = (await touchPlace(draft.placeId, draft.geo)).places;
    } catch {
      /* The spot is saved. The place list refreshes on the next launch. */
    }
  }
  state.draft = blankDraft();
  if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
  state.photoUrl = "";
  state.error = "";
  go("home");
}

function renderHome(spot) {
  return spot.kind === "mall" ? renderMallHome(spot) : renderApartmentHome(spot);
}

let walkToken = 0;

function walkLink(saved, info) {
  return el("a", {
    class: "btn btn-walk",
    href: mapsUrl(saved),
    target: "_blank",
    rel: "noopener noreferrer",
    "data-walk": "1",
  }, [
    walkIcon(),
    el("span", {}, [
      el("strong", { text: "Walk back to car park" }),
      el("small", { text: `${formatDistance(info.distance)} · ${info.minutes} min walk` }),
    ]),
  ]);
}

function renderMallHome(spot) {
  const url = blobUrl(spot.id, spot.photo);
  const media = el("button", {
    class: "spot-photo",
    type: "button",
    "data-viewer": "1",
    "aria-label": "Tap to view the photo full screen",
    onclick: () => openViewer({ spot, photoUrl: url }),
  }, [
    url ? el("img", { src: url, alt: `Photo of ${codeLabel(spot)}` }) : pillarArt(spot),
    el("span", { class: "photo-hint" }, [fullIcon(), "Tap to view full screen"]),
  ]);
  const note = spot.note
    ? el("div", { class: "note" }, [el("span", { class: "label", text: "Note" }), el("p", { text: spot.note })])
    : null;
  const gateLine = [spot.gate, spot.geo ? "Location saved at entrance" : ""].filter(Boolean).join(" · ");
  const stack = el("div", { class: "dock-stack" }, [
    el("button", {
      class: "btn btn-leave",
      type: "button",
      text: "I've left",
      onclick: async () => {
        state.spots = await leaveSpot(spot.id);
        go("home");
      },
    }),
  ]);
  if (spot.geo) {
    const token = ++walkToken;
    getFix({ timeout: 8000 }).then((fix) => {
      if (token !== walkToken || !stack.isConnected) return;
      const info = walkBack(spot.geo, fix);
      if (!info) return;
      stack.prepend(walkLink(spot.geo, info), el("p", { class: "walk-caption", text: "Opens Maps to the saved entrance" }));
    });
  }
  return el("main", { class: "screen" }, [
    brandBar(),
    el("div", { class: "scroll mall-home" }, [
      el("p", { class: "kicker place-kicker" }, [pinIcon(14), spot.place]),
      el("h1", { class: "level mall-code", "data-code": "1" }, [dotNode(spot.color), codeLabel(spot)]),
      media,
      el("p", { class: "when" }, [clockIcon(), ` ${parkedAgo(spot.savedAt)}`]),
      note,
      gateLine ? el("p", { class: "gate-line", text: gateLine }) : null,
    ].filter(Boolean)),
    el("div", { class: "dock" }, [stack]),
  ]);
}

function mallReady(draft) {
  return Boolean(draft.floor && mallCode(draft));
}

function placeChip(label, { on, onclick, lead, small }) {
  const copy = el("span", {}, [el("strong", { text: label })]);
  if (small) copy.append(el("small", { text: small }));
  return el("button", {
    class: on ? "place-chip is-on" : "place-chip",
    type: "button",
    role: "tab",
    "aria-selected": on ? "true" : "false",
    onclick,
  }, lead ? [lead, copy] : [copy]);
}

function choosePlace(patch) {
  Object.assign(state.draft, patch, { touched: true });
  render();
}

function placeChrome() {
  const draft = state.draft;
  const chips = [
    placeChip("Apartment", {
      on: draft.kind === "apartment",
      lead: homeIcon(18),
      onclick: () => choosePlace({ kind: "apartment", placeId: "apartment", placeName: "Apartment" }),
    }),
    ...state.places.slice(0, 8).map((place) => placeChip(place.name, {
      on: draft.kind === "mall" && draft.placeId === place.id,
      lead: pinIcon(18),
      small: place.id === draft.nearbyId ? "Nearby" : "",
      onclick: () => choosePlace({ kind: "mall", placeId: place.id, placeName: place.name }),
    })),
    el("button", {
      class: "place-chip place-chip-action",
      type: "button",
      "data-new-place": "1",
      onclick: openNewPlace,
    }, [el("span", {}, [el("strong", { text: "+ New place" })])]),
  ];
  if (state.places.length) {
    chips.push(el("button", {
      class: "place-chip place-chip-action",
      type: "button",
      "data-manage-places": "1",
      "aria-label": "Edit saved places",
      onclick: openManagePlaces,
    }, [el("span", {}, [el("strong", { text: "Edit" })])]));
  }
  return [el("div", { class: "place-row", role: "tablist", "aria-label": "Place" }, chips)];
}

const sheets = [];

function closeTopSheet() {
  const top = sheets[sheets.length - 1];
  if (top) top.close();
}

document.addEventListener("keydown", (event) => {
  const top = sheets[sheets.length - 1];
  if (!top) return;
  if (event.key === "Escape") {
    event.preventDefault();
    top.close();
    return;
  }
  if (event.key !== "Tab") return;
  const focusable = [...top.panel.querySelectorAll("button:not([disabled]), input, [href]")];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

function openSheet({ label, centered = false, role = "dialog", content }) {
  const restore = document.activeElement;
  const panel = el("div", { class: "sheet", role, "aria-modal": "true", "aria-label": label }, content);
  const backdrop = el("div", { class: centered ? "sheet-backdrop is-center" : "sheet-backdrop" }, [panel]);
  const entry = {
    panel,
    close: () => {
      const at = sheets.indexOf(entry);
      if (at < 0) return;
      sheets.splice(at, 1);
      backdrop.remove();
      if (!sheets.length) document.body.classList.remove("sheet-open");
      if (restore?.isConnected) restore.focus?.();
    },
  };
  backdrop.addEventListener("pointerdown", (event) => {
    if (event.target === backdrop) entry.close();
  });
  sheets.push(entry);
  document.body.append(backdrop);
  document.body.classList.add("sheet-open");
  return entry;
}

function openNewPlace() {
  const input = el("input", {
    class: "input",
    id: "place-name",
    type: "text",
    maxlength: "40",
    placeholder: "e.g. Grand Indonesia",
    autocomplete: "off",
    autocapitalize: "words",
    enterkeyhint: "done",
    "aria-label": "Place name",
  });
  const hint = el("p", { class: "sheet-hint", role: "status" });
  const add = el("button", { class: "sheet-btn sheet-primary", type: "submit", text: "Add", disabled: "" });
  add.disabled = true;
  const cancel = el("button", { class: "sheet-btn", type: "button", text: "Cancel", onclick: () => entry.close() });
  const form = el("form", { class: "new-place" }, [
    el("label", { class: "label", for: "place-name", text: "Place name" }),
    input,
    hint,
    el("div", { class: "sheet-actions" }, [cancel, add]),
  ]);
  const entry = openSheet({
    label: "New place",
    centered: true,
    content: [el("h2", { class: "sheet-title", text: "New place" }), form],
  });
  const normalize = () => input.value.trim().replace(/\s+/g, " ");
  input.addEventListener("input", () => {
    const name = normalize();
    add.disabled = !name;
    const dupe = state.places.find((place) => place.name.toLowerCase() === name.toLowerCase());
    hint.textContent = name && dupe ? "Already saved. Adding selects it." : "";
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = normalize();
    if (!name || add.disabled) return;
    add.disabled = true;
    try {
      const { places, result } = await addPlace(name);
      state.places = places;
      Object.assign(state.draft, { kind: "mall", placeId: result.id, placeName: result.name, touched: true });
      entry.close();
      render();
    } catch {
      hint.textContent = "Couldn't save that place. Try again.";
      add.disabled = false;
    }
  });
  input.focus();
}

function openManagePlaces() {
  const list = el("ul", { class: "place-list" });
  const empty = el("p", { class: "sheet-hint", text: "No saved places yet." });
  const paint = () => {
    list.replaceChildren(...state.places.map((place) => el("li", { class: "place-item" }, [
      el("span", { class: "place-ico", "aria-hidden": "true" }, [pinIcon(20)]),
      el("span", { class: "place-name", text: place.name }),
      el("button", {
        class: "card-delete place-remove",
        type: "button",
        text: "Delete",
        "aria-label": `Delete ${place.name}`,
        onclick: () => confirmDeletePlace(place, paint),
      }),
    ])));
    empty.hidden = state.places.length > 0;
  };
  paint();
  const entry = openSheet({
    label: "Saved places",
    content: [
      el("div", { class: "sheet-head" }, [
        el("h2", { class: "sheet-title", text: "Saved places" }),
        el("button", { class: "icon-btn sheet-x", type: "button", "aria-label": "Close", onclick: () => entry.close() }, [closeIcon()]),
      ]),
      el("p", { class: "sheet-note", text: "Apartment is always available. Deleting a place never removes spots in your history." }),
      list,
      empty,
    ],
  });
  entry.panel.querySelector(".sheet-x").focus();
}

function confirmDeletePlace(place, repaint) {
  const remove = el("button", { class: "sheet-btn sheet-danger", type: "button", text: "Delete" });
  const cancel = el("button", { class: "sheet-btn", type: "button", text: "Cancel", onclick: () => entry.close() });
  const entry = openSheet({
    label: `Delete ${place.name}?`,
    centered: true,
    role: "alertdialog",
    content: [
      el("h2", { class: "sheet-title", text: `Delete ${place.name}?` }),
      el("p", { class: "sheet-note", text: "It leaves your saved places. Spots already in history keep their place name." }),
      el("div", { class: "sheet-actions" }, [cancel, remove]),
    ],
  });
  remove.addEventListener("click", async () => {
    remove.disabled = true;
    try {
      state.places = (await deletePlace(place.id)).places;
    } catch {
      remove.disabled = false;
      return;
    }
    const draft = state.draft;
    if (draft.placeId === place.id) {
      Object.assign(draft, { kind: "apartment", placeId: "apartment", placeName: "Apartment" });
    }
    if (draft.nearbyId === place.id) draft.nearbyId = "";
    entry.close();
    repaint();
    if (state.screen === "save") render();
  });
  cancel.focus();
}

function renderSave() {
  return state.draft.kind === "mall" ? renderMallSave() : renderApartmentSave();
}

function toggleOne(buttons, active) {
  for (const [value, button] of buttons) {
    button.classList.toggle("is-on", value === active);
    button.setAttribute("aria-pressed", value === active ? "true" : "false");
  }
}

function renderMallSave() {
  const draft = state.draft;
  const save = el("button", { class: "btn btn-primary", type: "button", text: "Save my spot", onclick: onSave });
  const codeField = el("div", { class: "code-field", "data-code": "1", "aria-label": "Pillar or zone code" });
  const refresh = () => {
    const code = mallCode(draft);
    codeField.textContent = code || "Zone code";
    codeField.classList.toggle("is-empty", !code);
    save.disabled = !mallReady(draft);
  };

  const floorButtons = FLOORS.map((floor) => [floor, el("button", {
    class: "floor",
    type: "button",
    "data-floor": floor,
    text: floor,
    onclick: () => {
      draft.floor = floor;
      toggleOne(floorButtons, floor);
      refresh();
    },
  })]);
  const letterButtons = LETTERS.map((letter) => [letter, el("button", {
    class: "key",
    type: "button",
    "data-letter": letter,
    text: letter,
    onclick: () => {
      draft.letter = draft.letter === letter ? "" : letter;
      toggleOne(letterButtons, draft.letter);
      refresh();
    },
  })]);
  const colorButtons = PILLAR_COLORS.map((color) => {
    const button = el("button", {
      class: "color-chip",
      type: "button",
      "data-color": color.id,
      onclick: () => {
        draft.color = draft.color === color.id ? "" : color.id;
        toggleOne(colorButtons, draft.color);
      },
    }, [el("span", { class: "swatch", style: `background:${color.hex}` }), color.label]);
    return [color.id, button];
  });
  toggleOne(floorButtons, draft.floor);
  toggleOne(letterButtons, draft.letter);
  toggleOne(colorButtons, draft.color);

  const number = el("input", {
    class: "input number-input",
    type: "text",
    inputmode: "numeric",
    maxlength: "3",
    placeholder: "No.",
    "aria-label": "Pillar number",
    value: draft.number,
  });
  number.addEventListener("input", () => {
    number.value = number.value.replace(/\D/g, "").slice(0, 3);
    draft.number = number.value;
    refresh();
  });
  const gate = el("input", {
    class: "input",
    type: "text",
    maxlength: "60",
    placeholder: "Gate 3",
    "aria-label": "Entry gate",
    value: draft.gate,
  });
  gate.addEventListener("input", () => { draft.gate = gate.value; });
  const note = el("input", {
    class: "input",
    type: "text",
    maxlength: "240",
    placeholder: "near the shop you came from",
    "aria-label": "Note",
    value: draft.note,
  });
  note.addEventListener("input", () => { draft.note = note.value; });

  const gps = el("div", { class: "gps", role: "status", "data-gps": "1" }, [pinIcon(16), el("span", { "data-gps-text": "1" })]);

  const screen = el("main", { class: "screen save-screen mall-save" }, [
    header("Save spot", () => go("home")),
    ...placeChrome(),
    el("div", { class: "mall-scroll" }, [
      el("div", { class: "spot-grid" }, [
        el("div", { class: "floors", role: "listbox", "aria-label": "Level" }, floorButtons.map(([, button]) => button)),
        el("div", { class: "spot-main" }, [
          el("div", { class: "code-row" }, [codeField, number]),
          el("div", { class: "letters", "aria-label": "Zone letter" }, letterButtons.map(([, button]) => button)),
          el("div", { class: "colors", "aria-label": "Zone color" }, colorButtons.map(([, button]) => button)),
          photoBlock(false),
          el("div", { class: "field" }, [el("span", { class: "label", text: "Entry gate" }), gate]),
          el("div", { class: "field" }, [
            el("div", { class: "label-row" }, [el("span", { class: "label", text: "Note" }), el("span", { class: "hint", text: "Optional" })]),
            note,
          ]),
          state.error ? el("p", { class: "form-error", text: state.error }) : el("span"),
          gps,
        ]),
      ]),
    ]),
    el("div", { class: "dock" }, [save]),
  ]);
  refresh();
  updateGps(screen);
  return screen;
}

function updateGps(root = app) {
  const text = root.querySelector("[data-gps-text]");
  if (!text) return;
  const best = bestRecent(state.draft.fixes);
  let label = "Finding your location. Saves fine without it";
  if (best) label = `Location ready · ±${Math.round(best.accuracy)} m`;
  else if (state.gps === "off") label = "No location. Saves without GPS";
  text.textContent = label;
  root.querySelector(".gps")?.setAttribute("data-state", best ? "fixed" : state.gps);
}

let stopWatch = null;

function syncWatch() {
  const want = state.screen === "save" && state.draft.kind === "mall";
  if (want && !stopWatch) {
    state.draft.fixes = [];
    state.gps = "waiting";
    stopWatch = watchFixes(
      (fix) => {
        state.draft.fixes = [...state.draft.fixes, fix].slice(-60);
        state.gps = "fixed";
        updateGps();
      },
      () => {
        state.gps = "off";
        updateGps();
      },
    );
  } else if (!want && stopWatch) {
    stopWatch();
    stopWatch = null;
    state.gps = "idle";
  }
}

let defaultToken = 0;

async function pickDefaultPlace() {
  if (!state.places.length) return;
  const token = ++defaultToken;
  const fix = await getFix({ timeout: 6000, maximumAge: 5000 });
  const draft = state.draft;
  if (token !== defaultToken || state.screen !== "save" || draft.touched || draft.stallId || draft.note) return;
  const near = nearestPlace(state.places, fix);
  if (!near) return;
  Object.assign(draft, { kind: "mall", placeId: near.id, placeName: near.name, nearbyId: near.id });
  render();
}

function renderPlan() {
  return el("main", { class: "screen plan-screen" }, [
    header("Floor plan", () => go("home")),
    el("p", { class: "plan-note", text: "Top-down · letters are zones, numbers are slots" }),
    stage("plan"),
  ]);
}

function historyTitle(spot) {
  if (spot.kind === "mall") return [spot.place, spot.floor, spot.code].filter(Boolean).join(" · ");
  return `Apartment · ${spot.zone}${spot.slot}`;
}

function renderHistory() {
  const cards = state.spots.map((spot) => {
    const title = historyTitle(spot);
    const lead = el("div", { class: "place-ico", "aria-hidden": spot.photo ? null : "true" });
    if (spot.photo) lead.append(el("img", { class: "place-thumb", src: blobUrl(spot.id, spot.photo), alt: `Photo of ${title}` }));
    else lead.append(spot.kind === "mall" ? pinIcon(20) : homeIcon(20));
    return el("article", { class: "card place-card" }, [
      lead,
      el("div", { class: "place-copy" }, [
        el("h2", {}, [title, spot.current ? el("span", { class: "badge", text: "Now" }) : el("span")]),
        el("p", { class: "card-time", text: historyWhen(spot.savedAt) }),
        spot.note ? el("p", { class: "card-note", text: spot.note }) : el("span"),
      ]),
      el("button", {
        class: "card-delete",
        type: "button",
        text: "Delete",
        "aria-label": `Delete ${title}`,
        onclick: async () => {
          state.spots = await deleteSpot(spot.id);
          render();
        },
      }),
    ]);
  });
  return el("main", { class: "screen" }, [
    header("History", () => go("home")),
    el("div", { class: "scroll list" }, cards.length ? cards : [el("p", { class: "quiet", text: "No spots yet." })]),
  ]);
}

function go(screen) {
  if (screen === "save") {
    state.draft = blankDraft();
    if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
    state.photoUrl = "";
    state.error = "";
  }
  state.screen = screen;
  render();
  if (screen === "save") pickDefaultPlace();
}

function render() {
  const spot = currentSpot();
  let view;
  if (state.screen === "save") view = renderSave();
  else if (state.screen === "plan") view = renderPlan();
  else if (state.screen === "history") view = renderHistory();
  else if (spot) view = renderHome(spot);
  else view = renderEmpty();
  app.replaceChildren(view);
  syncWatch();
  const host = view.querySelector(".map");
  if (!host) return;
  const mode = host.closest(".stage")?.dataset.map || "focus";
  const apartments = state.spots.filter((item) => item.kind === "apartment");
  const latest = apartments.find((item) => item.current) || apartments[0];
  const remembered = latest ? `${latest.zone}${latest.slot}` : null;
  const shown = spot && spot.kind === "apartment" ? spot : null;
  const selectedId = mode === "pick" ? state.draft.stallId || null : shown ? `${shown.zone}${shown.slot}` : null;
  mountMap(host, {
    mode,
    selectedId,
    centerId: selectedId || remembered,
    onSelect: mode === "pick" ? view._onPick : undefined,
  });
}

function mountOfflineChip() {
  const chip = el("p", { class: "net-chip", role: "status", text: "Offline" });
  const sync = () => { chip.hidden = navigator.onLine; };
  sync();
  window.addEventListener("online", sync);
  window.addEventListener("offline", sync);
  document.body.append(chip);
}

function showUpdate(registration) {
  const worker = registration.waiting;
  if (!worker || !navigator.serviceWorker.controller || document.querySelector(".update-toast")) return;
  document.body.append(el("button", {
    class: "update-toast",
    type: "button",
    text: "Update available, Reload",
    onclick: () => {
      const pending = registration.waiting || worker;
      pending.addEventListener("statechange", () => {
        if (pending.state === "activated") window.location.reload();
      });
      pending.postMessage({ type: "SKIP_WAITING" });
    },
  }));
}

function watchWorker(registration, worker) {
  if (!worker) return;
  const offer = () => {
    if (worker.state === "installed") showUpdate(registration);
  };
  if (worker.state === "installed") offer();
  else worker.addEventListener("statechange", offer);
}

function registerWorker() {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
  navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then((registration) => {
    watchWorker(registration, registration.waiting);
    registration.addEventListener("updatefound", () => watchWorker(registration, registration.installing));
  }).catch(() => undefined);
}

async function boot() {
  requestPersistentStorage();
  mountOfflineChip();
  registerWorker();
  state.spots = await loadSpots();
  state.places = await loadPlaces();
  render();
}

boot();

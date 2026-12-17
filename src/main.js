import "./styles.css";
import { mountMap } from "./map.js";
import { compressPhoto, deleteSpot, leaveSpot, loadSpots, requestPersistentStorage, saveSpot } from "./store.js";

const app = document.querySelector("#app");
const state = {
  screen: "home",
  spots: [],
  draft: blankDraft(),
  photoUrl: "",
  error: "",
};

function blankDraft() {
  return { stallId: "", zone: "", slot: 0, note: "", photo: null };
}

function currentSpot() {
  return state.spots.find((spot) => spot.current) || null;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value != null && value !== false) node.setAttribute(key, String(value));
  }
  for (const child of children) node.append(child);
  return node;
}

function icon(path) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 22 22");
  svg.setAttribute("width", "22");
  svg.setAttribute("height", "22");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = path;
  return svg;
}

const backIcon = () => icon(`<path d="M13.5 5.5 L7.5 11 L13.5 16.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`);
const clockIcon = () => {
  const svg = icon(`<circle cx="11" cy="11" r="7.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 6.6 V11.2 L13.6 12.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`);
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  return svg;
};
const cameraIcon = (size) => {
  const svg = icon(`<path d="M3.2 7.2 H6.2 L7.6 5 H14.4 L15.8 7.2 H18.8 a1.6 1.6 0 0 1 1.6 1.6 V16.4 a1.6 1.6 0 0 1 -1.6 1.6 H3.2 a1.6 1.6 0 0 1 -1.6 -1.6 V8.8 a1.6 1.6 0 0 1 1.6 -1.6 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="11" cy="12.2" r="2.7" fill="none" stroke="currentColor" stroke-width="1.6"/>`);
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  return svg;
};
const closeIcon = () => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "12");
  svg.setAttribute("height", "12");
  svg.setAttribute("viewBox", "0 0 12 12");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<path d="M2.4 2.4 L9.6 9.6 M9.6 2.4 L2.4 9.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;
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

function renderHome(spot) {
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

function photoBlock() {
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
  block.append(el("span", { class: "label", text: "Photo" }), input);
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

function renderSave() {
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
  if (!state.draft.stallId) return;
  state.spots = await saveSpot(state.draft);
  state.draft = blankDraft();
  if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
  state.photoUrl = "";
  state.error = "";
  go("home");
}

function renderPlan() {
  return el("main", { class: "screen plan-screen" }, [
    header("Floor plan", () => go("home")),
    el("p", { class: "plan-note", text: "Top-down · letters are zones, numbers are slots" }),
    stage("plan"),
  ]);
}

function renderHistory() {
  const cards = state.spots.map((spot) => {
    const row = el("div", { class: "card-row" }, [
      el("p", { class: "card-time", text: historyWhen(spot.savedAt) }),
      el("button", {
        class: "card-delete",
        type: "button",
        text: "Delete",
        "aria-label": `Delete ${spot.zone}${spot.slot}`,
        onclick: async () => {
          state.spots = await deleteSpot(spot.id);
          render();
        },
      }),
    ]);
    return el("article", { class: "card" }, [
      el("div", { class: "card-top" }, [
        el("h2", { text: `${spot.zone}${spot.slot}` }),
        spot.current ? el("span", { class: "badge", text: "Now" }) : el("span"),
      ]),
      spot.note ? el("p", { class: "card-note", text: spot.note }) : el("span"),
      row,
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
  const host = view.querySelector(".map");
  if (!host) return;
  const mode = host.closest(".stage")?.dataset.map || "focus";
  const latest = state.spots.find((item) => item.current) || state.spots[0];
  const remembered = latest ? `${latest.zone}${latest.slot}` : null;
  const selectedId = mode === "pick" ? state.draft.stallId || null : spot ? `${spot.zone}${spot.slot}` : null;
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
  render();
}

boot();

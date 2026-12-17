import { closeIcon, el, icon } from "./ui.js";

export const PILLAR_COLORS = [
  { id: "red", label: "Red", hex: "#e24b4b" },
  { id: "blue", label: "Blue", hex: "#3b82f6" },
  { id: "green", label: "Green", hex: "#3dae6a" },
  { id: "yellow", label: "Yellow", hex: "#f0b429" },
  { id: "orange", label: "Orange", hex: "#f07a29" },
  { id: "purple", label: "Purple", hex: "#8b5cf6" },
];

export const FLOORS = ["B3", "B2", "B1", "G", "P1", "P2", "P3"];
export const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K", "L", "M"];

export function colorHex(id) {
  return PILLAR_COLORS.find((color) => color.id === id)?.hex || "";
}

export function codeLabel(spot) {
  return [spot.floor, spot.code].filter(Boolean).join(" · ");
}

export function dotNode(colorId) {
  const hex = colorHex(colorId);
  const dot = el("span", { class: "dot", "aria-hidden": "true" });
  if (hex) {
    dot.style.background = hex;
    dot.style.boxShadow = `0 0 0 5px ${hex}2e`;
  } else {
    dot.hidden = true;
  }
  return dot;
}

export function pillarArt(spot) {
  const hex = colorHex(spot.color) || "#8e9b90";
  const wrap = el("span", { class: "pillar-art", "data-pillar": "1" });
  wrap.innerHTML = `<svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration of a pillar signed ${"{"}label}">
    <defs>
      <linearGradient id="pl-wall" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#6d7169"/><stop offset="18%" stop-color="#9aa097"/>
        <stop offset="78%" stop-color="#8b8f87"/><stop offset="100%" stop-color="#5e625b"/>
      </linearGradient>
    </defs>
    <rect width="360" height="640" fill="#1a1e1b"/>
    <rect width="360" height="78" fill="#101310"/>
    <rect x="28" y="22" width="108" height="8" rx="2" fill="#efe6c4" opacity="0.72"/>
    <rect x="214" y="22" width="108" height="8" rx="2" fill="#efe6c4" opacity="0.28"/>
    <rect x="0" y="78" width="70" height="442" fill="#242824"/>
    <rect x="290" y="78" width="70" height="442" fill="#2c312d"/>
    <rect x="108" y="78" width="144" height="462" fill="url(#pl-wall)"/>
    <rect x="108" y="78" width="16" height="462" fill="#5c6058"/>
    <rect x="132" y="236" width="96" height="84" rx="4" fill="#f4f0e6"/>
    <text x="180" y="270" text-anchor="middle" font-family="Outfit, sans-serif" font-size="30" font-weight="700" fill="#1c1608" data-code="1"></text>
    <text x="180" y="304" text-anchor="middle" font-family="Outfit, sans-serif" font-size="20" font-weight="600" fill="#5c5440" data-floor="1"></text>
    <circle cx="180" cy="348" r="9" fill="${hex}"/>
    <rect y="520" width="360" height="120" fill="#1c211e"/>
    <rect y="520" width="360" height="10" fill="${hex}"/>
    <rect y="566" width="360" height="7" fill="#f0b429"/>
  </svg>`;
  wrap.querySelector("[data-code]").textContent = spot.code || "";
  wrap.querySelector("[data-floor]").textContent = spot.floor || "";
  wrap.querySelector("svg").setAttribute("aria-label", `Illustration of a pillar signed ${codeLabel(spot)}`);
  return wrap;
}

function pinchIcon() {
  const svg = icon(`<path d="M6.2 6.6 L3 3.4 M3 3.4 H5.8 M3 3.4 V6.2 M9.8 9.4 L13 12.6 M13 12.6 H10.2 M13 12.6 V9.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`);
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  return svg;
}

const MAX_SCALE = 6;

function attachZoom(stage, layer, onUse) {
  let scale = 1;
  let tx = 0;
  let ty = 0;
  const pointers = new Map();
  let pinch = null;

  const clampPan = () => {
    const limitX = ((scale - 1) * stage.clientWidth) / 2;
    const limitY = ((scale - 1) * stage.clientHeight) / 2;
    tx = Math.max(-limitX, Math.min(limitX, tx));
    ty = Math.max(-limitY, Math.min(limitY, ty));
  };
  const apply = () => {
    if (scale <= 1.001) {
      scale = 1;
      tx = 0;
      ty = 0;
    }
    clampPan();
    layer.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    layer.dataset.scale = scale.toFixed(2);
  };
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  stage.addEventListener("pointerdown", (event) => {
    stage.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) pinch = { dist: spread() || 1, scale };
  });
  stage.addEventListener("pointermove", (event) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size >= 2 && pinch) {
      scale = Math.min(MAX_SCALE, Math.max(1, pinch.scale * (spread() / pinch.dist)));
      onUse();
      apply();
    } else if (scale > 1) {
      tx += dx;
      ty += dy;
      apply();
    }
  });
  const release = (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
  };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  stage.addEventListener("wheel", (event) => {
    event.preventDefault();
    scale = Math.min(MAX_SCALE, Math.max(1, scale * (event.deltaY < 0 ? 1.15 : 0.87)));
    onUse();
    apply();
  }, { passive: false });
  stage.addEventListener("dblclick", () => {
    scale = scale > 1 ? 1 : 2.5;
    onUse();
    apply();
  });
  apply();
}

export function openViewer({ spot, photoUrl }) {
  const previousFocus = document.activeElement;
  const close = () => {
    root.remove();
    document.body.classList.remove("viewer-open");
    document.removeEventListener("keydown", onKey);
    previousFocus?.focus?.();
  };
  const onKey = (event) => {
    if (event.key === "Escape") close();
  };
  const layer = el("div", { class: "viewer-photo" });
  if (photoUrl) layer.append(el("img", { src: photoUrl, alt: `Photo of ${codeLabel(spot)}` }));
  else layer.append(pillarArt(spot));
  const hint = el("p", { class: "pinch" }, [pinchIcon(), "Pinch to zoom"]);
  const stage = el("div", { class: "viewer-stage" }, [layer, hint]);
  const title = el("h1", {}, [dotNode(spot.color), codeLabel(spot)]);
  title.querySelector(".dot")?.classList.add("dot-sm");
  const foot = [spot.gate ? `${spot.gate}` : "", spot.note].filter(Boolean).join(" · ");
  const root = el("div", { class: "viewer", role: "dialog", "aria-modal": "true", "aria-label": "Full screen photo" }, [
    el("header", { class: "viewer-bar" }, [
      el("button", { class: "icon-btn viewer-close", type: "button", "aria-label": "Close", onclick: close }, [closeIcon()]),
      title,
      el("span", { class: "icon-btn", "aria-hidden": "true" }),
    ]),
    stage,
    el("p", { class: "viewer-foot", text: foot }),
  ]);
  attachZoom(stage, layer, () => { hint.hidden = true; });
  document.body.append(root);
  document.body.classList.add("viewer-open");
  document.addEventListener("keydown", onKey);
  root.querySelector(".viewer-close").focus();
  return close;
}

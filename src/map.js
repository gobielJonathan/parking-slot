// B2, counted off the latest sketch.
// West wall: Zone A is 10 stalls (11 divider strokes) opening east, then a gap,
// then Zone E is 11 stalls (12 strokes). Zone B is 5 stalls (6 strokes) opening
// west across the lane; its back line stops just above the cross wall.
// Below that wall, Zones C and D are 6 rows with 11 slots on each side of the aisle.

const NS = "http://www.w3.org/2000/svg";

const P = 24;
const A_COUNT = 10;
const B_COUNT = 5;
const E_COUNT = 11;
const ROWS = 6;
const PER_SIDE = 11;
const LD = 34;
const LANE = 20;
const SW = 22;
const SD = 34;
const ROW_LANE = 18;
const AISLE = 18;

const A_TOP = 28;
const A_PITCH = P;
// The cross wall sits about three-quarters down A. B's five stalls occupy the
// top of the lane, and its back line runs a little past them, stopping one
// stall short of the wall. Two of A's stalls continue below the wall.
const WALL_Y = A_TOP + 7.5 * A_PITCH;
const B_SPINE_END = A_TOP + B_COUNT * A_PITCH + 1.45 * A_PITCH;
const BREAK = 46;
const E_PITCH = 23;
const A_BOTTOM = A_TOP + A_COUNT * A_PITCH;
const E_TOP = A_BOTTOM + BREAK;
const E_BOTTOM = E_TOP + E_COUNT * E_PITCH;

const LEFT_X = 22;
const B_X = LEFT_X + LD + LANE + LD;
const MAIN_X = B_X + 8;
const MAIN_TOP = WALL_Y + 12;
const SIDE = PER_SIDE * SW;
const D_X = MAIN_X + SIDE + AISLE;
const RIGHT = D_X + SIDE;
const MAIN_BOTTOM = MAIN_TOP + ROWS * SD + (ROWS - 1) * ROW_LANE;
const AISLE_X = MAIN_X + SIDE + AISLE / 2;

// The garden is the front of the lot: past the driving lane below the last row.
const GARDEN_GAP = 34;
const GARDEN_H = 46;
const GARDEN_X = MAIN_X - 8;
const GARDEN_W = RIGHT - MAIN_X + 16;
const GARDEN_TOP = MAIN_BOTTOM + GARDEN_GAP;
const GARDEN_BOTTOM = GARDEN_TOP + GARDEN_H;

const FALLBACK_ID = "C14";

function svgEl(name, attrs, parent) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (parent) parent.appendChild(node);
  return node;
}

function buildModel() {
  const stalls = [];

  const addEast = (zone, top, count, pitch) => {
    for (let i = 0; i < count; i += 1) {
      stalls.push({
        id: `${zone}${i + 1}`,
        zone,
        n: i + 1,
        x: LEFT_X + 3,
        y: top + i * pitch + 1,
        w: LD - 3,
        h: pitch - 2,
        open: "east",
      });
    }
  };

  const addWest = (zone, top, count, pitch) => {
    for (let i = 0; i < count; i += 1) {
      stalls.push({
        id: `${zone}${i + 1}`,
        zone,
        n: i + 1,
        x: B_X - LD,
        y: top + i * pitch + 1,
        w: LD - 3,
        h: pitch - 2,
        open: "west",
      });
    }
  };

  addEast("A", A_TOP, A_COUNT, A_PITCH);
  addWest("B", A_TOP, B_COUNT, A_PITCH);
  addEast("E", E_TOP, E_COUNT, E_PITCH);

  for (let row = 0; row < ROWS; row += 1) {
    const y = MAIN_TOP + row * (SD + ROW_LANE);
    for (let i = 0; i < PER_SIDE; i += 1) {
      const n = row * PER_SIDE + i + 1;
      stalls.push({
        id: `C${n}`,
        zone: "C",
        n,
        x: MAIN_X + i * SW + 1,
        y: y + 3,
        w: SW - 2,
        h: SD - 3,
        open: "south",
      });
      stalls.push({
        id: `D${n}`,
        zone: "D",
        n,
        x: D_X + i * SW + 1,
        y: y + 3,
        w: SW - 2,
        h: SD - 3,
        open: "south",
      });
    }
  }

  return stalls;
}

function numberPoint(stall) {
  if (stall.open === "east") return [stall.x + stall.w * 0.24, stall.y + stall.h / 2];
  if (stall.open === "west") return [stall.x + stall.w * 0.76, stall.y + stall.h / 2];
  return [stall.x + stall.w / 2, stall.y + stall.h * 0.24];
}

function markerOrigin(stall) {
  if (stall.open === "east") return [stall.x + stall.w * 0.66, stall.y + stall.h / 2, -90];
  if (stall.open === "west") return [stall.x + stall.w * 0.34, stall.y + stall.h / 2, 90];
  return [stall.x + stall.w / 2, stall.y + stall.h * 0.7, 0];
}

function pinOrigin(stall) {
  if (stall.open === "east") return [stall.x + stall.w + 2, stall.y + stall.h / 2, -90];
  if (stall.open === "west") return [stall.x - 2, stall.y + stall.h / 2, 90];
  return [stall.x + stall.w / 2, stall.y - 1, 0];
}

function drawCar(parent) {
  const car = svgEl("g", { class: "car" }, parent);
  svgEl("rect", { x: -5.5, y: -8, width: 11, height: 16, rx: 2.6, fill: "#f7f4ee" }, car);
  svgEl("rect", { x: -4.2, y: -2.2, width: 8.4, height: 5.6, rx: 1.4, fill: "#243038" }, car);
}

function drawPin(parent) {
  const pin = svgEl("g", { class: "pin" }, parent);
  svgEl("path", { d: "M0 0 L-4.2 -9.5 A4.2 4.2 0 1 1 4.2 -9.5 Z", fill: "#f0b429" }, pin);
  svgEl("circle", { cy: -11.2, r: 1.7, fill: "#1c1608" }, pin);
}

export function mountMap(host, { mode = "focus", selectedId = null, centerId = null, onSelect } = {}) {
  const stalls = buildModel();
  const byId = new Map(stalls.map((stall) => [stall.id, stall]));
  let selected = selectedId ? byId.get(selectedId) || null : null;

  host.replaceChildren();
  const svg = svgEl("svg", {
    role: "application",
    "aria-label": "Top-down map of the parking floor. Drag to pan, pinch to zoom, tap a slot.",
  }, host);

  const defs = svgEl("defs", {}, svg);
  const glowId = `glow-${mode}`;
  const filter = svgEl("filter", { id: glowId, x: "-40%", y: "-40%", width: "180%", height: "180%" }, defs);
  svgEl("feGaussianBlur", { stdDeviation: "2.4", result: "blur" }, filter);
  const merge = svgEl("feMerge", {}, filter);
  svgEl("feMergeNode", { in: "blur" }, merge);
  svgEl("feMergeNode", { in: "SourceGraphic" }, merge);

  svgEl("style", {}, svg).textContent = `
    .bay { fill: #232b27; stroke: #c9c2b4; stroke-width: 1.35; }
    .stall.is-on .bay { fill: #f0b429; stroke: #ffe7a3; stroke-width: 2.6; }
    .glow { fill: #f0b429; opacity: 0.72; display: none; }
    .hit { fill: transparent; stroke: none; }
    .stall.is-on .glow { display: block; }
    .num {
      fill: #f4f0e6;
      font-family: Outfit, sans-serif;
      font-weight: 650;
      text-anchor: middle;
      dominant-baseline: central;
      pointer-events: none;
    }
    .stall.is-on .num { fill: #1c1608; }
    .car, .pin { display: none; pointer-events: none; }
    .stall.is-on .car, .stall.is-on .pin { display: block; }
    .spine, .cross { stroke: #e7e1d4; stroke-linecap: square; fill: none; pointer-events: none; }
    .spine { stroke-width: 4; }
    .cross { stroke-width: 5; }
    .aisle { stroke: #d5cec0; stroke-width: 2.4; fill: none; pointer-events: none; }
    .back { stroke: #d9d3c6; stroke-width: 2.2; fill: none; pointer-events: none; }
    .floor { fill: #161c19; stroke: none; pointer-events: none; }
    .lane { stroke: #6f6a5f; stroke-width: 1.6; stroke-dasharray: 8 6; fill: none; pointer-events: none; }
    .garden { fill: #1f4a2c; stroke: #3f8a52; stroke-width: 1.6; pointer-events: none; }
    .tree { fill: #3f9a58; pointer-events: none; }
    .tree-hi { fill: #5fc07a; pointer-events: none; }
    .bush { fill: #2f7a45; pointer-events: none; }
    .garden-label {
      fill: #d9f2d2;
      font-family: Outfit, sans-serif;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 0.08em;
      text-anchor: middle;
      dominant-baseline: central;
      pointer-events: none;
    }
    .zone {
      fill: #f0b429;
      font-family: Outfit, sans-serif;
      font-weight: 750;
      font-size: 18px;
      text-anchor: middle;
      dominant-baseline: central;
      pointer-events: none;
    }
  `;

  svgEl("rect", {
    class: "floor",
    x: LEFT_X - 8,
    y: A_TOP - 8,
    width: LD + 16,
    height: E_BOTTOM - A_TOP + 16,
    rx: 6,
  }, svg);
  svgEl("rect", {
    class: "floor",
    x: B_X - LD - 6,
    y: A_TOP - 8,
    width: LD + 14,
    height: B_COUNT * A_PITCH + 16,
    rx: 6,
  }, svg);
  svgEl("rect", {
    class: "floor",
    x: MAIN_X - 8,
    y: WALL_Y - 4,
    width: RIGHT - MAIN_X + 16,
    height: MAIN_BOTTOM - WALL_Y + 14,
    rx: 6,
  }, svg);

  svgEl("line", { class: "spine", x1: LEFT_X, y1: A_TOP - 2, x2: LEFT_X, y2: E_BOTTOM + 2 }, svg);
  svgEl("line", { class: "spine", x1: B_X, y1: A_TOP - 2, x2: B_X, y2: B_SPINE_END }, svg);
  svgEl("line", { class: "cross", x1: MAIN_X - 4, y1: WALL_Y, x2: RIGHT + 4, y2: WALL_Y }, svg);
  svgEl("line", { class: "aisle", x1: AISLE_X, y1: WALL_Y, x2: AISLE_X, y2: MAIN_BOTTOM }, svg);

  for (let row = 0; row < ROWS; row += 1) {
    const y = MAIN_TOP + row * (SD + ROW_LANE);
    svgEl("line", { class: "back", x1: MAIN_X, y1: y, x2: MAIN_X + SIDE, y2: y }, svg);
    svgEl("line", { class: "back", x1: D_X, y1: y, x2: D_X + SIDE, y2: y }, svg);
  }
  svgEl("line", { class: "back", x1: LEFT_X, y1: A_TOP, x2: LEFT_X, y2: A_BOTTOM }, svg);
  svgEl("line", { class: "back", x1: LEFT_X, y1: E_TOP, x2: LEFT_X, y2: E_BOTTOM }, svg);
  svgEl("line", { class: "back", x1: B_X, y1: A_TOP, x2: B_X, y2: A_TOP + B_COUNT * A_PITCH }, svg);

  // Driving lane below the block, then the garden. None of it is a stall.
  svgEl("line", { class: "lane", x1: GARDEN_X + 6, y1: MAIN_BOTTOM + GARDEN_GAP / 2 + 2, x2: GARDEN_X + GARDEN_W - 6, y2: MAIN_BOTTOM + GARDEN_GAP / 2 + 2 }, svg);
  const garden = svgEl("g", { class: "garden-area", "aria-hidden": "true" }, svg);
  svgEl("rect", { class: "garden", x: GARDEN_X, y: GARDEN_TOP, width: GARDEN_W, height: GARDEN_H, rx: 8 }, garden);
  const planted = [[0.07, 0.5, 7], [0.2, 0.34, 5], [0.31, 0.66, 4], [0.66, 0.66, 4], [0.79, 0.34, 5], [0.93, 0.5, 7]];
  for (const [fx, fy, r] of planted) {
    const cx = GARDEN_X + GARDEN_W * fx;
    const cy = GARDEN_TOP + GARDEN_H * fy;
    if (r >= 5) {
      svgEl("circle", { class: "tree", cx, cy, r: r + 4 }, garden);
      svgEl("circle", { class: "tree-hi", cx: cx - 2, cy: cy - 2.5, r: r * 0.5 }, garden);
    } else {
      svgEl("circle", { class: "bush", cx, cy, r: r + 1.5 }, garden);
    }
  }
  svgEl("text", { class: "garden-label", x: GARDEN_X + GARDEN_W / 2, y: GARDEN_TOP + GARDEN_H / 2 }, garden).textContent = "GARDEN";

  for (const stall of stalls) {
    const group = svgEl("g", {
      class: selected && stall.id === selected.id ? "stall is-on" : "stall",
      "data-stall": stall.id,
      role: "button",
      "aria-label": `Zone ${stall.zone}, slot ${stall.n}`,
    }, svg);
    svgEl("rect", {
      class: "glow",
      x: stall.x - 3,
      y: stall.y - 3,
      width: stall.w + 6,
      height: stall.h + 6,
      rx: 3,
      filter: `url(#${glowId})`,
    }, group);
    svgEl("rect", {
      class: "bay",
      x: stall.x,
      y: stall.y,
      width: stall.w,
      height: stall.h,
      rx: 1.5,
    }, group);
    const [mx, my, rot] = markerOrigin(stall);
    drawCar(svgEl("g", { class: "car", transform: `translate(${mx} ${my}) rotate(${rot})` }, group));
    const [px, py, prot] = pinOrigin(stall);
    drawPin(svgEl("g", { class: "pin", transform: `translate(${px} ${py}) rotate(${prot})` }, group));
    const [nx, ny] = numberPoint(stall);
    const size = Math.min(stall.w * 0.46, stall.h * 0.42);
    const text = svgEl("text", { class: "num", x: nx, y: ny, "font-size": size.toFixed(2) }, group);
    text.textContent = String(stall.n);
    const padX = stall.open === "south" ? 1 : 4;
    const padY = stall.open === "south" ? 4 : 1;
    svgEl("rect", {
      class: "hit",
      x: stall.x - padX,
      y: stall.y - padY,
      width: stall.w + padX * 2,
      height: stall.h + padY * 2,
    }, group);
  }

  const labels = [
    ["A", LEFT_X - 14, A_TOP + (A_COUNT * A_PITCH) / 2],
    ["B", B_X + 16, A_TOP + (B_COUNT * A_PITCH) / 2],
    ["E", LEFT_X - 14, E_TOP + (E_COUNT * E_PITCH) / 2],
    ["C", MAIN_X + SIDE / 2, WALL_Y - 14],
    ["D", D_X + SIDE / 2, WALL_Y - 14],
  ];
  for (const [letter, x, y] of labels) {
    const node = svgEl("text", { class: "zone", x, y }, svg);
    node.textContent = letter;
  }

  const bounds = { minX: -4, minY: 4, maxX: RIGHT + 28, maxY: Math.max(E_BOTTOM, GARDEN_BOTTOM) + 18 };
  const view = { cx: 0, cy: 0, w: 160 };
  let spotLocked = Boolean(selected);
  const stage = host.parentElement;
  let full = false;

  const apply = () => {
    const width = svg.clientWidth;
    const height = svg.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    const h = view.w / aspect;
    // Keep the lot in frame: centre it when the view is bigger than the lot,
    // otherwise keep the view centre inside the lot.
    const clampAxis = (centre, size, lo, hi) => (size >= hi - lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, centre)));
    view.cx = clampAxis(view.cx, view.w, bounds.minX, bounds.maxX);
    view.cy = clampAxis(view.cy, h, bounds.minY, bounds.maxY);
    svg.setAttribute("viewBox", `${view.cx - view.w / 2} ${view.cy - h / 2} ${view.w} ${h}`);
  };

  const fitWidth = () => {
    const bw = bounds.maxX - bounds.minX;
    const bh = bounds.maxY - bounds.minY;
    const aspect = (svg.clientWidth || 1) / (svg.clientHeight || 1);
    return Math.max(bw, bh * aspect) * 1.06;
  };

  const thumbWidth = () => {
    const width = svg.clientWidth || 390;
    return (20 * width) / 48;
  };

  const minWidth = () => {
    const width = svg.clientWidth || 390;
    return (20 * width) / 80;
  };

  const centerOf = (stall) => ({ x: stall.x + stall.w / 2, y: stall.y + stall.h / 2 });

  const zonePoint = (zone) => {
    const list = stalls.filter((stall) => stall.zone === zone);
    const minX = Math.min(...list.map((stall) => stall.x));
    const maxX = Math.max(...list.map((stall) => stall.x + stall.w));
    const minY = Math.min(...list.map((stall) => stall.y));
    const maxY = Math.max(...list.map((stall) => stall.y + stall.h));
    return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  };

  const lookAt = (point, width) => {
    view.w = Math.min(fitWidth(), Math.max(minWidth(), width));
    view.cx = point.x;
    view.cy = point.y;
    apply();
  };

  const frame = () => {
    const anchor = selected || byId.get(centerId || "");
    lookAt(anchor ? centerOf(anchor) : zonePoint("C"), thumbWidth());
  };

  const zoomBy = (factor) => {
    const rect = svg.getBoundingClientRect();
    const mid = clientToMap(rect.left + rect.width / 2, rect.top + rect.height / 2);
    view.w = Math.min(fitWidth(), Math.max(minWidth(), view.w * factor));
    apply();
    const after = clientToMap(rect.left + rect.width / 2, rect.top + rect.height / 2);
    view.cx += mid.x - after.x;
    view.cy += mid.y - after.y;
    spotLocked = false;
    markSpotButton();
    apply();
  };

  const markSpotButton = () => {
    const button = host.parentElement?.querySelector("[data-cam='spot']");
    button?.classList.toggle("is-on", spotLocked);
  };

  const paint = () => {
    svg.querySelectorAll(".stall").forEach((node) => {
      const on = Boolean(selected && node.dataset.stall === selected.id);
      node.classList.toggle("is-on", on);
      node.setAttribute("aria-pressed", on ? "true" : "false");
    });
  };

  const choose = (id, { notify = true } = {}) => {
    const stall = byId.get(id);
    if (!stall) return;
    selected = stall;
    paint();
    spotLocked = true;
    lookAt(centerOf(stall), thumbWidth());
    markSpotButton();
    if (notify && mode === "pick") onSelect?.(stall);
  };

  const clientToMap = (clientX, clientY) => {
    const rect = svg.getBoundingClientRect();
    const box = svg.viewBox.baseVal;
    return {
      x: box.x + ((clientX - rect.left) / rect.width) * box.width,
      y: box.y + ((clientY - rect.top) / rect.height) * box.height,
    };
  };

  const pointers = new Map();
  let pinch = null;
  let dragged = false;

  svg.addEventListener("pointerdown", (event) => {
    try { svg.setPointerCapture(event.pointerId); } catch { /* already released */ }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    dragged = false;
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      pinch = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        w: view.w,
      };
    }
  });

  svg.addEventListener("pointermove", (event) => {
    const prev = pointers.get(event.pointerId);
    if (!prev) return;
    event.preventDefault();
    const next = { x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, next);
    if (pointers.size >= 2 && pinch) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || pinch.dist;
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const before = clientToMap(mid.x, mid.y);
      view.w = Math.min(fitWidth(), Math.max(minWidth(), pinch.w * (pinch.dist / dist)));
      apply();
      const after = clientToMap(mid.x, mid.y);
      view.cx += before.x - after.x;
      view.cy += before.y - after.y;
      dragged = true;
      spotLocked = false;
      markSpotButton();
      apply();
      return;
    }
    const before = clientToMap(prev.x, prev.y);
    const after = clientToMap(next.x, next.y);
    if (Math.hypot(next.x - prev.x, next.y - prev.y) > 3) dragged = true;
    if (!dragged) return;
    view.cx += before.x - after.x;
    view.cy += before.y - after.y;
    spotLocked = false;
    markSpotButton();
    apply();
  }, { passive: false });

  const endPointer = (event) => {
    const wasDrag = dragged;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!wasDrag && pointers.size === 0 && (mode === "pick" || full)) {
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const hit = under?.closest?.("[data-stall]") || event.target.closest?.("[data-stall]");
      if (hit && hit.ownerSVGElement === svg) {
        choose(hit.dataset.stall);
        if (full) setFull(false);
      }
    }
    if (pointers.size === 0) dragged = false;
  };
  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    dragged = false;
  });

  const spotButton = stage?.querySelector("[data-cam='spot']");
  spotButton?.addEventListener("click", () => {
    spotLocked = true;
    const anchor = selected || byId.get(centerId || "") || byId.get(FALLBACK_ID);
    lookAt(centerOf(anchor), thumbWidth());
    markSpotButton();
  });

  const fullBtn = stage?.querySelector("[data-zoom='full']");
  const fullIcon = fullBtn?.innerHTML || "";
  const setFull = (on) => {
    full = on;
    stage?.classList.toggle("is-full", on);
    document.body.classList.toggle("map-full", on);
    if (fullBtn) {
      fullBtn.setAttribute("aria-label", on ? "Close full screen" : "Full screen");
      fullBtn.setAttribute("aria-pressed", on ? "true" : "false");
      fullBtn.innerHTML = on
        ? `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4.5 4.5 L13.5 13.5 M13.5 4.5 L4.5 13.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
        : fullIcon;
    }
    requestAnimationFrame(apply);
  };
  stage?.querySelector("[data-zoom='in']")?.addEventListener("click", () => zoomBy(0.8));
  stage?.querySelector("[data-zoom='out']")?.addEventListener("click", () => zoomBy(1.25));
  fullBtn?.addEventListener("click", () => setFull(!full));

  const kick = () => {
    if (!svg.clientWidth || !svg.clientHeight) {
      requestAnimationFrame(kick);
      return;
    }
    frame();
    markSpotButton();
    window.__parkingReady = true;
    window.__parkingBackend = "svg";
    window.__parkingDebug = {
      stalls: stalls.length,
      selected: selected ? selected.id : null,
      mode,
      view: mode === "plan" ? "fit" : "spot",
    };
  };
  kick();
  new ResizeObserver(() => apply()).observe(host);

  return {
    select(id) {
      choose(id);
    },
    get selected() {
      return selected;
    },
  };
}

export function el(tag, attrs = {}, children = []) {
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

export function icon(path) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 22 22");
  svg.setAttribute("width", "22");
  svg.setAttribute("height", "22");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = path;
  return svg;
}

export const cameraIcon = (size) => {
  const svg = icon(`<path d="M3.2 7.2 H6.2 L7.6 5 H14.4 L15.8 7.2 H18.8 a1.6 1.6 0 0 1 1.6 1.6 V16.4 a1.6 1.6 0 0 1 -1.6 1.6 H3.2 a1.6 1.6 0 0 1 -1.6 -1.6 V8.8 a1.6 1.6 0 0 1 1.6 -1.6 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="11" cy="12.2" r="2.7" fill="none" stroke="currentColor" stroke-width="1.6"/>`);
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  return svg;
};
export const closeIcon = () => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "12");
  svg.setAttribute("height", "12");
  svg.setAttribute("viewBox", "0 0 12 12");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<path d="M2.4 2.4 L9.6 9.6 M9.6 2.4 L2.4 9.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;
  return svg;
};


export const pinIcon = (size = 18) => {
  const svg = icon(`<path d="M9 15.6s4.6-4.1 4.6-7.4a4.6 4.6 0 1 0-9.2 0c0 3.3 4.6 7.4 4.6 7.4Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="8.1" r="1.45" fill="currentColor"/>`);
  svg.setAttribute("viewBox", "0 0 18 18");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  return svg;
};

export const homeIcon = (size = 18) => {
  const svg = icon(`<path d="M2.8 8.1 L9 3.1 L15.2 8.1 V15 H11.4 V10.4 H6.6 V15 H2.8 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`);
  svg.setAttribute("viewBox", "0 0 18 18");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  return svg;
};

export const walkIcon = () => icon(`<circle cx="13.2" cy="3.4" r="1.7" fill="currentColor"/><path d="M6.8 19.2 L10.2 12.2 L8 8.4 M10.2 12.2 L14.6 12.8 L17.2 19.2 M8 8.4 L11.4 6.8 L14.6 9.4 L17 9.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`);

export const fullIcon = (size = 16) => {
  const svg = icon(`<path d="M3 6.2 V3 H6.2 M9.8 3 H13 V6.2 M13 9.8 V13 H9.8 M6.2 13 H3 V9.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`);
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  return svg;
};

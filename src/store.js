const DB_NAME = "parked";
const STORE = "spots";
const HISTORY_LIMIT = 20;
const PLACES = "places";
const DB_VERSION = 4;
// Apartment zones C and D used 7 slots per side; they now have 11. Slot numbers
// run row by row, so an old number maps to the same physical bay: same row,
// same position.
const OLD_PER_SIDE = 7;
const NEW_PER_SIDE = 11;
const PLACE_LIMIT = 12;

function openRequest() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const from = event.oldVersion;
      const db = request.result;
      const store = db.objectStoreNames.contains(STORE)
        ? request.transaction.objectStore(STORE)
        : db.createObjectStore(STORE, { keyPath: "id" });
      if (from > 0 && from < 2) purgeDeleted(store);
      if (from > 0 && from < 4) remapMainZones(store);
      if (!db.objectStoreNames.contains(PLACES)) db.createObjectStore(PLACES, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function remapSlot(slot) {
  const n = Number(slot);
  if (!Number.isInteger(n) || n < 1) return slot;
  const row = Math.floor((n - 1) / OLD_PER_SIDE);
  return row * NEW_PER_SIDE + ((n - 1) % OLD_PER_SIDE) + 1;
}

function remapMainZones(store) {
  const cursorRequest = store.openCursor();
  cursorRequest.onsuccess = () => {
    const cursor = cursorRequest.result;
    if (!cursor) return;
    const spot = cursor.value;
    const isApartment = spot && (spot.kind === undefined || spot.kind === "apartment");
    if (isApartment && (spot.zone === "C" || spot.zone === "D")) {
      cursor.update({ ...spot, slot: remapSlot(spot.slot) });
    }
    cursor.continue();
  };
}

function purgeDeleted(store) {
  const cursorRequest = store.openCursor();
  cursorRequest.onsuccess = () => {
    const cursor = cursorRequest.result;
    if (!cursor) return;
    if (cursor.value?.deleted) cursor.delete();
    cursor.continue();
  };
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, run) {
  const db = await openRequest();
  try {
    const transaction = db.transaction(STORE, mode);
    const done = new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    const result = await run(transaction.objectStore(STORE));
    await done;
    return result;
  } finally {
    db.close();
  }
}

function normalizeSpot(spot) {
  return { kind: "apartment", place: "Apartment", placeId: "apartment", ...spot };
}

function visibleSpots(spots) {
  return spots
    .filter((spot) => !spot.deleted)
    .map(normalizeSpot)
    .sort((a, b) => Number(b.current) - Number(a.current) || b.savedAt.localeCompare(a.savedAt));
}

function excessIds(spots) {
  const past = spots
    .filter((spot) => !spot.current)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return past.slice(HISTORY_LIMIT).map((spot) => spot.id);
}

export async function loadSpots() {
  const rows = await withStore("readonly", (store) => requestToPromise(store.getAll()));
  const stale = rows.filter((spot) => spot.deleted).map((spot) => spot.id);
  if (stale.length) {
    try {
      await deleteIds(stale);
    } catch {
      /* The list below already hides these rows. The next launch tries again. */
    }
  }
  return visibleSpots(rows);
}

function deleteIds(ids) {
  return openRequest().then((db) => new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    for (const id of ids) store.delete(id);
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }));
}

function change(build) {
  return openRequest().then((db) => new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    const getRequest = store.getAll();
    getRequest.onsuccess = () => {
      const all = getRequest.result;
      const live = all.filter((spot) => !spot.deleted);
      const { puts = [], deletes = [] } = build(live);
      const removed = new Set(deletes);
      for (const spot of all) {
        if (spot.deleted) store.delete(spot.id);
      }
      for (const id of deletes) store.delete(id);
      for (const spot of puts) {
        if (!removed.has(spot.id)) store.put(spot);
      }
      const byId = new Map(live.map((spot) => [spot.id, spot]));
      for (const spot of puts) {
        if (!removed.has(spot.id)) byId.set(spot.id, spot);
      }
      for (const id of removed) byId.delete(id);
      transaction.oncomplete = () => {
        db.close();
        resolve(visibleSpots([...byId.values()]));
      };
    };
    getRequest.onerror = () => reject(getRequest.error);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }));
}

export function saveSpot(draft) {
  const now = new Date().toISOString();
  const base = {
    id: crypto.randomUUID(),
    note: (draft.note || "").trim().slice(0, 240),
    photo: draft.photo || null,
    savedAt: now,
    leftAt: null,
    current: true,
    deleted: false,
  };
  const spot = draft.kind === "mall"
    ? {
      ...base,
      kind: "mall",
      placeId: draft.placeId,
      place: draft.placeName,
      floor: draft.floor,
      letter: draft.letter || "",
      number: draft.number || "",
      code: mallCode(draft),
      color: draft.color || "",
      gate: (draft.gate || "").trim().slice(0, 60),
      geo: draft.geo || null,
    }
    : { ...base, kind: "apartment", placeId: "apartment", place: "Apartment", zone: draft.zone, slot: draft.slot };
  return change((spots) => {
    const puts = [spot];
    const next = spots.map((item) => {
      if (!item.current) return item;
      const updated = { ...item, current: false, leftAt: item.leftAt || now };
      puts.push(updated);
      return updated;
    });
    return { puts, deletes: excessIds([spot, ...next]) };
  });
}

export function leaveSpot(id) {
  const now = new Date().toISOString();
  return change((spots) => {
    const puts = [];
    const next = spots.map((spot) => {
      if (spot.id !== id || !spot.current) return spot;
      const updated = { ...spot, current: false, leftAt: now };
      puts.push(updated);
      return updated;
    });
    return { puts, deletes: excessIds(next) };
  });
}

export function deleteSpot(id) {
  return change((spots) => {
    const next = spots.filter((spot) => spot.id !== id);
    return { puts: [], deletes: [id, ...excessIds(next)] };
  });
}

export function mallCode(draft) {
  const letter = (draft.letter || "").trim();
  const number = String(draft.number || "").trim();
  if (letter && number) return `${letter}-${number}`;
  return letter || number;
}

function readPlaces() {
  return openRequest().then((db) => new Promise((resolve, reject) => {
    const request = db.transaction(PLACES, "readonly").objectStore(PLACES).getAll();
    request.onsuccess = () => {
      db.close();
      resolve(request.result.sort((x, y) => y.lastUsedAt.localeCompare(x.lastUsedAt)));
    };
    request.onerror = () => reject(request.error);
  }));
}

export function loadPlaces() {
  return readPlaces().catch(() => []);
}

function writePlaces(build) {
  return openRequest().then((db) => new Promise((resolve, reject) => {
    const transaction = db.transaction(PLACES, "readwrite");
    const store = transaction.objectStore(PLACES);
    const request = store.getAll();
    request.onsuccess = () => {
      const all = request.result;
      const { puts = [], deletes = [], result } = build(all);
      for (const id of deletes) store.delete(id);
      for (const place of puts) store.put(place);
      const merged = new Map(all.map((place) => [place.id, place]));
      for (const id of deletes) merged.delete(id);
      for (const place of puts) merged.set(place.id, place);
      const sorted = [...merged.values()].sort((x, y) => y.lastUsedAt.localeCompare(x.lastUsedAt));
      for (const old of sorted.slice(PLACE_LIMIT)) store.delete(old.id);
      transaction.oncomplete = () => {
        db.close();
        resolve({ places: sorted.slice(0, PLACE_LIMIT), result });
      };
    };
    request.onerror = () => reject(request.error);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }));
}

export function addPlace(name) {
  const clean = name.trim().replace(/\s+/g, " ").slice(0, 40);
  return writePlaces((all) => {
    const existing = all.find((place) => place.name.toLowerCase() === clean.toLowerCase());
    const place = existing
      ? { ...existing, lastUsedAt: new Date().toISOString() }
      : { id: crypto.randomUUID(), name: clean, geo: null, lastUsedAt: new Date().toISOString() };
    return { puts: [place], result: place };
  });
}

export function deletePlace(id) {
  return writePlaces(() => ({ deletes: [id], result: id }));
}

export function touchPlace(id, geo) {
  return writePlaces((all) => {
    const existing = all.find((place) => place.id === id);
    if (!existing) return { puts: [], result: null };
    const place = { ...existing, geo: geo || existing.geo || null, lastUsedAt: new Date().toISOString() };
    return { puts: [place], result: place };
  });
}

export function requestPersistentStorage() {
  try {
    const storage = navigator.storage;
    if (!storage?.persist || !storage.persisted) return;
    storage.persisted()
      .then((already) => {
        if (!already) return storage.persist();
      })
      .catch(() => undefined);
  } catch {
    /* Persistence is a hint. The spots still live in IndexedDB. */
  }
}

export async function compressPhoto(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("photo");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.72));
  if (!blob) throw new Error("photo");
  return blob;
}

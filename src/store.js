const DB_NAME = "parked";
const STORE = "spots";
const HISTORY_LIMIT = 20;
const DB_VERSION = 2;

function openRequest() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      const store = db.objectStoreNames.contains(STORE)
        ? request.transaction.objectStore(STORE)
        : db.createObjectStore(STORE, { keyPath: "id" });
      if (request.oldVersion > 0 && request.oldVersion < 2) purgeDeleted(store);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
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

function visibleSpots(spots) {
  return spots
    .filter((spot) => !spot.deleted)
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

export function saveSpot({ zone, slot, note, photo }) {
  const now = new Date().toISOString();
  const spot = {
    id: crypto.randomUUID(),
    zone,
    slot,
    note: note.trim().slice(0, 240),
    photo: photo || null,
    savedAt: now,
    leftAt: null,
    current: true,
    deleted: false,
  };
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

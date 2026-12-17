const EARTH_RADIUS_M = 6371000;
const WINDOW_MS = 120000;
const WALK_M_PER_MIN = 80;
const FAR_THRESHOLD_M = 200;
const NEARBY_M = 1500;

const rad = (deg) => (deg * Math.PI) / 180;

export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function toFix(position) {
  const { latitude, longitude, accuracy } = position.coords;
  return { lat: latitude, lng: longitude, accuracy: Number.isFinite(accuracy) ? accuracy : 9999, time: Date.now() };
}

export function geoAvailable() {
  return typeof navigator !== "undefined" && "geolocation" in navigator;
}

export function getFix({ timeout = 8000, maximumAge = 0 } = {}) {
  return new Promise((resolve) => {
    if (!geoAvailable()) return resolve(null);
    try {
      navigator.geolocation.getCurrentPosition(
        (position) => resolve(toFix(position)),
        () => resolve(null),
        { enableHighAccuracy: true, timeout, maximumAge },
      );
    } catch {
      resolve(null);
    }
  });
}

export function watchFixes(onFix, onError) {
  if (!geoAvailable()) {
    onError?.();
    return () => undefined;
  }
  let id;
  try {
    id = navigator.geolocation.watchPosition(
      (position) => onFix(toFix(position)),
      () => onError?.(),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
    );
  } catch {
    onError?.();
    return () => undefined;
  }
  return () => navigator.geolocation.clearWatch(id);
}

export function bestRecent(fixes, now = Date.now()) {
  let best = null;
  for (const fix of fixes) {
    if (now - fix.time > WINDOW_MS) continue;
    if (!best || fix.accuracy < best.accuracy) best = fix;
  }
  return best;
}

export function nearestPlace(places, fix) {
  if (!fix) return null;
  let best = null;
  for (const place of places) {
    if (!place.geo) continue;
    const distance = haversine(fix, place.geo);
    if (distance <= NEARBY_M && (!best || distance < best.distance)) best = { place, distance };
  }
  return best?.place || null;
}

export function walkBack(saved, fix) {
  if (!saved || !fix) return null;
  const distance = haversine(fix, saved);
  const effective = distance - (fix.accuracy || 0) - (saved.accuracy || 0);
  if (!(effective > FAR_THRESHOLD_M)) return null;
  return { distance, minutes: Math.max(1, Math.round(distance / WALK_M_PER_MIN)) };
}

export function formatDistance(meters) {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function isIos() {
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function mapsUrl(saved) {
  const point = `${saved.lat},${saved.lng}`;
  if (isIos()) return `https://maps.apple.com/?daddr=${point}&dirflg=w`;
  return `https://www.google.com/maps/dir/?api=1&destination=${point}&travelmode=walking`;
}

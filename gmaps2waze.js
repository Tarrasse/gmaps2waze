// Convert Google Maps URLs to Waze URLs.
// Works in the browser (window.GMaps2Waze) and in Node (require('./gmaps2waze')).
(function (root) {
  'use strict';

  const COORD = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;
  const SHORT_HOSTS = /(^|\.)(maps\.app\.goo\.gl|goo\.gl|g\.co)$/i;

  function validCoords(lat, lng) {
    lat = Number(lat);
    lng = Number(lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat, lng };
  }

  function parseCoords(text) {
    const m = COORD.exec(text || '');
    return m ? validCoords(m[1], m[2]) : null;
  }

  function decode(s) {
    try {
      return decodeURIComponent(s.replace(/\+/g, ' '));
    } catch (e) {
      return s;
    }
  }

  function isShortLink(input) {
    try {
      const u = new URL(input.trim());
      return SHORT_HOSTS.test(u.hostname);
    } catch (e) {
      return false;
    }
  }

  // google.com, maps.google.com, www.google.co.uk, google.com.eg, consent.google.com ...
  const GOOGLE_HOST = /^([\w-]+\.)*google\.([a-z]{2,3})(\.[a-z]{2})?$/i;

  // Returns { lat, lng } or { query } or null.
  function parseGoogleMaps(input) {
    const raw = (input || '').trim();
    if (!raw) return null;

    // Plain "lat,lng" text.
    const plain = parseCoords(raw);
    if (plain) return plain;

    let url;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
    } catch (e) {
      return null;
    }
    if (!GOOGLE_HOST.test(url.hostname)) return null;
    const p = url.searchParams;
    const path = decode(url.pathname);

    // Google can send an expanded short link to its cookie consent page first:
    // consent.google.com/ml?continue=<the real Maps link>.
    const next = p.get('continue');
    if (next && /(^|\.)(consent|accounts)\.google\./i.test(url.hostname)) return parseGoogleMaps(next);

    // 1. Explicit destination / query parameters.
    for (const key of ['destination', 'daddr', 'query', 'q', 'll', 'center', 'sll']) {
      const v = p.get(key);
      if (!v) continue;
      const c = parseCoords(v.replace(/^loc:/i, ''));
      if (c) return c;
      if (key === 'll' || key === 'center' || key === 'sll') continue;
      return { query: v.trim() };
    }

    // 2. Place pin in the data blob: !3d<lat>!4d<lng> (the real place, not the viewport).
    const full = decode(url.href);
    const pins = [...full.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
    if (pins.length) {
      const last = pins[pins.length - 1];
      const c = validCoords(last[1], last[2]);
      if (c) return c;
    }

    // Split first, then decode: a name can contain an encoded slash ("A%2FB Cafe").
    const segs = url.pathname.split('/').filter(Boolean).map(decode);
    // The place names end at the viewport (@lat,lng) or, if there is none, at the data blob.
    const at = segs.findIndex((s) => s.startsWith('@') || s.startsWith('data='));
    const before = at >= 0 ? segs.slice(0, at) : segs;

    // 3. /maps/dir/<origin>/<destination>/ -> last stop.
    const dir = before.indexOf('dir');
    if (dir >= 0 && before.length > dir + 1) {
      const dest = before[before.length - 1];
      return parseCoords(dest) || { query: dest };
    }

    // 4. /maps/place/<name>/ or /maps/search/<text>/
    for (const kw of ['place', 'search']) {
      const i = before.indexOf(kw);
      if (i >= 0 && before[i + 1]) {
        const v = before[i + 1];
        return parseCoords(v) || { query: v };
      }
    }

    // 5. Viewport center: /@lat,lng,zoom
    const m = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(path);
    if (m) {
      const c = validCoords(m[1], m[2]);
      if (c) return c;
    }

    return null;
  }

  // Plus codes (Open Location Code). Google puts one in front of the address when a place has no name:
  // "5FG2+RQ8 African Village, ... Dubai". A full code has 8 digits before "+"; a short code needs a
  // reference location near it (the city), and Waze does not know plus codes at all.
  const OLC = '23456789CFGHJMPQRVWX';
  const PLUS_CODE = /^([23456789CFGHJMPQRVWX]{2,8})[+ ]([23456789CFGHJMPQRVWX]{2,7})(?=[\s,]|$)[\s,]*/i;
  const PAIR_RES = [20, 1, 0.05, 0.0025, 0.000125];

  function splitPlusCode(q) {
    const m = PLUS_CODE.exec(q || '');
    if (!m || m[1].length % 2) return null;
    return { code: (m[1] + '+' + m[2]).toUpperCase(), full: m[1].length === 8, rest: q.slice(m[0].length).trim() };
  }

  function decodePlusCode(code) {
    const digits = code.replace('+', '').toUpperCase();
    let lat = -90, lng = -180, latRes = 0, lngRes = 0;
    for (let i = 0; i < digits.length && i < 10; i += 2) {
      latRes = lngRes = PAIR_RES[i / 2];
      lat += OLC.indexOf(digits[i]) * latRes;
      lng += OLC.indexOf(digits[i + 1]) * lngRes;
    }
    for (let i = 10; i < digits.length; i++) {
      const d = OLC.indexOf(digits[i]);
      latRes /= 5;
      lngRes /= 4;
      lat += Math.floor(d / 4) * latRes;
      lng += (d % 4) * lngRes;
    }
    return { lat: round(lat + latRes / 2), lng: round(lng + lngRes / 2) };
  }

  function encodePrefix(lat, lng, length) {
    let a = lat + 90, b = lng + 180, out = '';
    for (let i = 0; i < length / 2; i++) {
      const r = PAIR_RES[i];
      const da = Math.min(19, Math.floor(a / r)), db = Math.min(19, Math.floor(b / r));
      out += OLC[da] + OLC[db];
      a -= da * r;
      b -= db * r;
    }
    return out;
  }

  // Short code + reference location -> the nearest full code's center.
  function recoverPlusCode(short, ref) {
    const pad = 8 - short.indexOf('+');
    const res = Math.pow(20, 2 - pad / 2);
    const c = decodePlusCode(encodePrefix(ref.lat, ref.lng, pad) + short);
    if (ref.lat + res / 2 < c.lat && c.lat - res >= -90) c.lat -= res;
    else if (ref.lat - res / 2 > c.lat && c.lat + res <= 90) c.lat += res;
    if (ref.lng + res / 2 < c.lng) c.lng -= res;
    else if (ref.lng - res / 2 > c.lng) c.lng += res;
    return { lat: round(c.lat), lng: round(c.lng) };
  }

  function round(x) {
    return Math.round(x * 1e7) / 1e7;
  }

  function cleanQuery(q) {
    const pc = splitPlusCode(q);
    return (pc && pc.rest) || q;
  }

  function toWaze(target, opts) {
    const navigate = !opts || opts.navigate !== false;
    const params = new URLSearchParams();
    if (target.lat !== undefined) {
      params.set('ll', `${target.lat},${target.lng}`);
    } else {
      params.set('q', cleanQuery(target.query));
    }
    if (navigate) params.set('navigate', 'yes');
    const query = params.toString().replace(/%2C/g, ',');
    // waze:// opens the app directly; https://waze.com/ul opens it only from a tap.
    return (opts && opts.app ? 'waze://?' : 'https://waze.com/ul?') + query;
  }

  // Returns { waze, target } or throws an Error with a user-facing message.
  // Shared text from the Google Maps app often looks like "Place name\nAddress\nhttps://maps.app.goo.gl/...".
  function convert(input, opts) {
    const text = (input || '').trim();
    // The link runs to the end of its line: a decoded link can contain spaces.
    const found = /https?:\/\/[^\n]+/i.exec(text);
    const link = found ? found[0].trim() : text;
    if (isShortLink(link)) {
      // A browser cannot expand a short link, so search Waze for the place name if there is one.
      const name = text.replace(link, '').split('\n').map((s) => s.trim()).filter(Boolean)[0];
      if (!name) throw new Error('SHORT_LINK');
      const target = { query: name, fromShortLink: true };
      return { waze: toWaze(target, opts), target };
    }
    let target = parseGoogleMaps(link);
    if (!target) throw new Error('Could not find a location in this URL.');
    const pc = target.query !== undefined && splitPlusCode(target.query);
    if (pc && pc.full) target = decodePlusCode(pc.code);
    else if (pc && pc.rest) target = { query: target.query, plusCode: pc.code, area: pc.rest };
    return { waze: toWaze(target, opts), target };
  }

  // Area text "Warqa 5 - Al Warqa - Dubai - United Arab Emirates" -> candidates from specific to broad.
  function areaCandidates(area) {
    const parts = area.split(/\s+-\s+|,\s*/).map((x) => x.trim()).filter(Boolean);
    const out = [];
    for (let i = 0; i < parts.length; i++) out.push(parts.slice(i).join(', '));
    return out;
  }

  // geocode(text) -> Promise<{lat, lng} | null>. The city is enough: the reference only has to be
  // within about 50 km of the place.
  async function convertAsync(input, opts, geocode) {
    const result = convert(input, opts);
    const t = result.target;
    if (!t.plusCode) return result;
    // "City, Country" first. The country alone is too far from most places (its center can be
    // more than half a degree away), so use it only when it is the only part.
    const c = areaCandidates(t.area);
    const order = c.length === 1 ? c : [...new Set([c[c.length - 2], c[c.length - 3], c[0]].filter(Boolean))];
    for (const text of order) {
      const ref = await geocode(text).catch(() => null);
      if (!ref) continue;
      const target = Object.assign(recoverPlusCode(t.plusCode, ref), { plusCode: t.plusCode });
      return { waze: toWaze(target, opts), target };
    }
    return result;
  }

  // Default geocoder: OpenStreetMap Nominatim (allows browser calls).
  async function nominatim(text) {
    const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(text);
    const res = await fetch(url, { headers: typeof window === 'undefined' ? { 'User-Agent': 'gmaps2waze' } : {} });
    const data = await res.json();
    return data[0] ? { lat: Number(data[0].lat), lng: Number(data[0].lon) } : null;
  }

  const api = {
    convert, convertAsync, nominatim, parseGoogleMaps, toWaze, isShortLink, decodePlusCode, recoverPlusCode,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GMaps2Waze = api;
})(typeof self !== 'undefined' ? self : this);

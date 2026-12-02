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
    const p = url.searchParams;
    const path = decode(url.pathname);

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

    const segs = path.split('/').filter(Boolean);
    const at = segs.findIndex((s) => s.startsWith('@'));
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

  function toWaze(target, opts) {
    const navigate = !opts || opts.navigate !== false;
    const params = new URLSearchParams();
    if (target.lat !== undefined) {
      params.set('ll', `${target.lat},${target.lng}`);
    } else {
      params.set('q', target.query);
    }
    if (navigate) params.set('navigate', 'yes');
    return 'https://waze.com/ul?' + params.toString().replace(/%2C/g, ',');
  }

  // Returns { waze, target } or throws an Error with a user-facing message.
  // Shared text from the Google Maps app often looks like "Place name\nAddress\nhttps://maps.app.goo.gl/...".
  function convert(input, opts) {
    const text = (input || '').trim();
    const found = /https?:\/\/\S+/i.exec(text);
    const link = found ? found[0] : text;
    if (isShortLink(link)) {
      // A browser cannot expand a short link, so search Waze for the place name if there is one.
      const name = text.replace(link, '').split('\n').map((s) => s.trim()).filter(Boolean)[0];
      if (!name) throw new Error('SHORT_LINK');
      const target = { query: name, fromShortLink: true };
      return { waze: toWaze(target, opts), target };
    }
    const target = parseGoogleMaps(link);
    if (!target) throw new Error('Could not find a location in this URL.');
    return { waze: toWaze(target, opts), target };
  }

  const api = { convert, parseGoogleMaps, toWaze, isShortLink };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GMaps2Waze = api;
})(typeof self !== 'undefined' ? self : this);

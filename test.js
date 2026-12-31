'use strict';
const assert = require('assert');
const { convert, convertAsync, decodePlusCode, recoverPlusCode } = require('./gmaps2waze');

const cases = [
  // Place URL: the !3d!4d pin wins over the @ viewport.
  ['https://www.google.com/maps/place/Burj+Khalifa/@25.197197,55.2721877,17z/data=!3m1!4b1!4m6!3m5!1s0x3e5f43348a67e24b:0xff45e502e1ceb7e2!8m2!3d25.197197!4d55.2743764!16zL20vMDNjNnZk',
    'https://waze.com/ul?ll=25.197197,55.2743764&navigate=yes'],
  ['https://www.google.com/maps/@40.7484405,-73.9856644,17z',
    'https://waze.com/ul?ll=40.7484405,-73.9856644&navigate=yes'],
  ['https://www.google.com/maps?q=48.8584,2.2945',
    'https://waze.com/ul?ll=48.8584,2.2945&navigate=yes'],
  ['https://maps.google.com/?q=Eiffel+Tower,+Paris',
    'https://waze.com/ul?q=Eiffel+Tower,+Paris&navigate=yes'],
  ['https://www.google.com/maps/search/?api=1&query=47.5951518,-122.3316393',
    'https://waze.com/ul?ll=47.5951518,-122.3316393&navigate=yes'],
  ['https://www.google.com/maps/dir/?api=1&destination=Pike+Place+Market',
    'https://waze.com/ul?q=Pike+Place+Market&navigate=yes'],
  ['https://www.google.com/maps/dir/Home/Dubai+Mall/@25.19,55.27,12z',
    'https://waze.com/ul?q=Dubai+Mall&navigate=yes'],
  ['https://www.google.com/maps/dir/25.1,55.1/25.2,55.3/',
    'https://waze.com/ul?ll=25.2,55.3&navigate=yes'],
  ['https://www.google.com/maps/search/coffee+near+me/@25.2,55.27,14z',
    'https://waze.com/ul?q=coffee+near+me&navigate=yes'],
  ['https://maps.google.com/maps?ll=-33.8688,151.2093&z=12',
    'https://waze.com/ul?ll=-33.8688,151.2093&navigate=yes'],
  ['google.com/maps/place/51.5007,-0.1246',
    'https://waze.com/ul?ll=51.5007,-0.1246&navigate=yes'],
  // Directions with route data but no viewport: the data blob is not a stop.
  ['https://www.google.com/maps/dir/Home/Dubai+Mall/data=!4m2!4m1!3e0',
    'https://waze.com/ul?q=Dubai+Mall&navigate=yes'],
  // An encoded slash is part of the name.
  ['https://www.google.com/maps/place/A%2FB+Cafe/@25.1,55.1,17z',
    'https://waze.com/ul?q=A%2FB+Cafe&navigate=yes'],
  ['https://www.google.co.uk/maps?q=51.5,-0.12',
    'https://waze.com/ul?ll=51.5,-0.12&navigate=yes'],
  // Consent page in front of the real link (seen from the iOS Shortcut).
  ['https://consent.google.com/ml?continue=https://maps.google.com/maps?q%3D25.2993758,55.3574336%26entry%3Dgps%26shh%3DCAE%26lucs%3D',
    'https://waze.com/ul?ll=25.2993758,55.3574336&navigate=yes'],
  ['https://consent.google.com/ml?continue=https://www.google.com/maps/place/Burj%2BKhalifa/%4025.19,55.27,17z/data%3D!3d25.197197!4d55.2743764&gl=AE',
    'https://waze.com/ul?ll=25.197197,55.2743764&navigate=yes'],
  ['25.2048, 55.2708', 'https://waze.com/ul?ll=25.2048,55.2708&navigate=yes'],
];

for (const [input, expected] of cases) {
  assert.strictEqual(convert(input).waze, expected, input);
}

assert.strictEqual(convert('25.2,55.3', { navigate: false }).waze, 'https://waze.com/ul?ll=25.2,55.3');
assert.throws(() => convert('https://maps.app.goo.gl/abc123'), /SHORT_LINK/);
assert.strictEqual(
  convert('Burj Khalifa\n1 Sheikh Mohammed bin Rashid Blvd, Dubai\nhttps://maps.app.goo.gl/abc123').waze,
  'https://waze.com/ul?q=Burj+Khalifa&navigate=yes');
assert.strictEqual(
  convert('Check this: https://www.google.com/maps?q=48.8584,2.2945').waze,
  'https://waze.com/ul?ll=48.8584,2.2945&navigate=yes');
assert.throws(() => convert('https://example.com/nothing'), /Could not find/);
assert.throws(() => convert('https://example.com/?q=hello'), /Could not find/);
assert.throws(() => convert('https://google.com.evil.example/?q=hello'), /Could not find/);

// A decoded link with spaces (from ?url=) and a short plus code in front of the address.
assert.strictEqual(
  convert("https://www.google.com/maps?q=5FG2 RQ8 African Village, Warqa 5 - Al Warqa'a Fifth - Al Warqa - Dubai - United Arab Emirates&ftid").waze,
  "https://waze.com/ul?q=African+Village,+Warqa+5+-+Al+Warqa%27a+Fifth+-+Al+Warqa+-+Dubai+-+United+Arab+Emirates&navigate=yes");
assert.strictEqual(
  convert('https://www.google.com/maps?q=5FG2%2BRQ8+African+Village,+Dubai&ftid=0x3e5f:0x1').waze,
  'https://waze.com/ul?q=African+Village,+Dubai&navigate=yes');
assert.strictEqual(convert('https://maps.google.com/?q=Eiffel+Tower', { app: true }).waze, 'waze://?q=Eiffel+Tower&navigate=yes');

// Plus codes.
assert.deepStrictEqual(decodePlusCode('8FW4V75V+8Q'), { lat: 48.8583125, lng: 2.2944375 });
assert.deepStrictEqual(recoverPlusCode('5FG2+RQ8', { lat: 25.0742823, lng: 55.1885624 }), { lat: 25.1770375, lng: 55.4519531 });
// Reference across a 1-degree cell border still finds the nearest code.
assert.deepStrictEqual(recoverPlusCode('5FG2+RQ8', { lat: 24.9, lng: 55.9 }), { lat: 25.1770375, lng: 55.4519531 });
assert.strictEqual(convert('https://www.google.com/maps?q=7HQQ5FG2%2BRQ8').waze,
  'https://waze.com/ul?ll=25.1770375,55.4519531&navigate=yes');

// index.html must load the current script version (run `node build.js` after a change).
{
  const fs = require('fs');
  const hash = require('crypto').createHash('sha1').update(fs.readFileSync(__dirname + '/gmaps2waze.js', 'utf8')).digest('hex').slice(0, 8);
  assert.ok(fs.readFileSync(__dirname + '/index.html', 'utf8').includes(`gmaps2waze.js?v=${hash}`), 'index.html is not stamped: run node build.js');
}

(async () => {
  const asked = [];
  const fakeGeocode = async (t) => { asked.push(t); return t === 'Dubai, United Arab Emirates' ? { lat: 25.07, lng: 55.19 } : null; };
  const r = await convertAsync(
    "https://www.google.com/maps?q=5FG2 RQ8 African Village, Warqa 5 - Al Warqa'a Fifth - Al Warqa - Dubai - United Arab Emirates&ftid",
    undefined, fakeGeocode);
  assert.strictEqual(r.waze, 'https://waze.com/ul?ll=25.1770375,55.4519531&navigate=yes');
  assert.deepStrictEqual(asked, ['Dubai, United Arab Emirates']);
  // No geocoder result: fall back to a search for the address.
  const f = await convertAsync('https://www.google.com/maps?q=5FG2+RQ8+African+Village,+Dubai', undefined, async () => null);
  assert.strictEqual(f.waze, 'https://waze.com/ul?q=African+Village,+Dubai&navigate=yes');
  console.log(`ok: ${cases.length + 17} checks passed`);
})().catch((e) => { console.error(e); process.exit(1); });

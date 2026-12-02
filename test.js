'use strict';
const assert = require('assert');
const { convert } = require('./gmaps2waze');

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

// A decoded link with spaces (from ?url=) and a short plus code in front of the address.
assert.strictEqual(
  convert("https://www.google.com/maps?q=5FG2 RQ8 African Village, Warqa 5 - Al Warqa'a Fifth - Al Warqa - Dubai - United Arab Emirates&ftid").waze,
  "https://waze.com/ul?q=African+Village,+Warqa+5+-+Al+Warqa%27a+Fifth+-+Al+Warqa+-+Dubai+-+United+Arab+Emirates&navigate=yes");
assert.strictEqual(
  convert('https://www.google.com/maps?q=5FG2%2BRQ8+African+Village,+Dubai&ftid=0x3e5f:0x1').waze,
  'https://waze.com/ul?q=African+Village,+Dubai&navigate=yes');
assert.strictEqual(convert('https://maps.google.com/?q=Eiffel+Tower', { app: true }).waze, 'waze://?q=Eiffel+Tower&navigate=yes');

console.log(`ok: ${cases.length + 8} checks passed`);

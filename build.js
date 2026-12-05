// 1. Stamp index.html with a hash of gmaps2waze.js, so browsers load a changed script at once
//    (GitHub Pages lets browsers cache files for 10 minutes).
// 2. Inline gmaps2waze.js into index.html -> dist/gmaps2waze.html (one self-contained file).
'use strict';
const fs = require('fs');
const crypto = require('crypto');

const js = fs.readFileSync(__dirname + '/gmaps2waze.js', 'utf8');
const version = crypto.createHash('sha1').update(js).digest('hex').slice(0, 8);
const SCRIPT = /<script src="gmaps2waze\.js(\?v=\w+)?"><\/script>/;

let html = fs.readFileSync(__dirname + '/index.html', 'utf8');
if (!SCRIPT.test(html)) throw new Error('script tag not found in index.html');
html = html.replace(SCRIPT, `<script src="gmaps2waze.js?v=${version}"></script>`);
fs.writeFileSync(__dirname + '/index.html', html);

const out = html.replace(SCRIPT, () => `<script>\n${js}</script>`);
fs.mkdirSync(__dirname + '/dist', { recursive: true });
fs.writeFileSync(__dirname + '/dist/gmaps2waze.html', out);
console.log(`stamped index.html with v=${version}, wrote dist/gmaps2waze.html`);
module.exports = { version };

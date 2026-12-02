// Inline gmaps2waze.js into index.html -> dist/gmaps2waze.html (one self-contained file).
'use strict';
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const js = fs.readFileSync(__dirname + '/gmaps2waze.js', 'utf8');
const out = html.replace('<script src="gmaps2waze.js"></script>', () => `<script>\n${js}</script>`);
if (out === html) throw new Error('script tag not found in index.html');
fs.mkdirSync(__dirname + '/dist', { recursive: true });
fs.writeFileSync(__dirname + '/dist/gmaps2waze.html', out);
console.log('wrote dist/gmaps2waze.html');

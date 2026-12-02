#!/usr/bin/env node
// Usage: node cli.js <google-maps-url> [--no-navigate] [--open]
// Short links (maps.app.goo.gl, goo.gl/maps) are followed to the full URL.
'use strict';

const { execFile } = require('child_process');
const { convertAsync, isShortLink, nominatim } = require('./gmaps2waze');

async function expand(url) {
  let current = url;
  for (let i = 0; i < 10; i++) {
    const res = await fetch(current, { redirect: 'manual' });
    const next = res.headers.get('location');
    if (!next) return current;
    current = new URL(next, current).href;
    if (!isShortLink(current) && !/consent\.google/.test(current)) return current;
    // Google sometimes routes through consent.google.com?continue=<real url>
    const cont = new URL(current).searchParams.get('continue');
    if (cont) return cont;
  }
  return current;
}

async function main() {
  const args = process.argv.slice(2);
  const navigate = !args.includes('--no-navigate');
  const open = args.includes('--open');
  let input = args.filter((a) => !a.startsWith('--')).join(' ');

  if (!input) {
    console.error('Usage: gmaps2waze <google-maps-url> [--no-navigate] [--open]');
    process.exit(2);
  }

  if (isShortLink(input)) {
    input = await expand(input);
    if (isShortLink(input)) throw new Error('Could not expand the short link. It may be invalid or expired.');
  }

  const { waze } = await convertAsync(input, { navigate }, nominatim);
  console.log(waze);
  if (open) execFile(process.platform === 'darwin' ? 'open' : 'xdg-open', [waze]);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});

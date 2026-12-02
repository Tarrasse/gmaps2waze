# gmaps2waze

Convert Google Maps URLs to Waze URLs.

## Web page

Open `index.html` in a browser. Paste a link. Click "Open in Waze" or "Copy".
You can also pass a link: `index.html?url=<google maps url>`.

A browser cannot expand short links (`maps.app.goo.gl/...`). Open the short link first, then paste the full URL. Or use the CLI.

## CLI (Node 18+)

```bash
node cli.js "https://www.google.com/maps/place/...."          # prints the Waze URL
node cli.js "https://maps.app.goo.gl/xxxx" --open             # expands the short link, opens Waze
node cli.js "25.2048,55.2708" --no-navigate                   # show the place, no navigation
```

## Supported inputs

- `/maps/place/<name>/@lat,lng,z/data=...!3d<lat>!4d<lng>`: uses the place pin, not the map center
- `?q=`, `?query=`, `?destination=`, `?daddr=`, `?ll=`, `?center=`
- `/maps/dir/<from>/<to>/`: uses the last stop
- `/maps/search/<text>/`, `/maps/@lat,lng,z`
- Plain `lat,lng` text
- Short links (CLI only)

Coordinates give `https://waze.com/ul?ll=lat,lng&navigate=yes`. Text gives `https://waze.com/ul?q=text&navigate=yes`.

## Tests

```bash
node test.js
```

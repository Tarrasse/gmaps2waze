# gmaps2waze

Convert Google Maps URLs to Waze URLs.

## Web page

Open `index.html` in a browser. Paste a link. Click "Open in Waze" or "Copy".
You can also pass a link: `index.html?url=<google maps url>`. Add `&go=1` to open Waze at once.
If you paste the shared text with a short link and a place name, the page searches Waze for the name.

A browser cannot expand short links (`maps.app.goo.gl/...`). Open the short link first, then paste the full URL. Or use the CLI.

## iPhone Shortcut (short links)

A browser cannot expand short links (`maps.app.goo.gl`). An iOS Shortcut can. Make it by hand in the Shortcuts app:

1. Tap **+** and name the Shortcut "Maps to Waze".
2. Open the Shortcut settings (ⓘ). Turn on **Show in Share Sheet**.
3. In the first block "Receive … from Share Sheet", select **URLs** and **Text**. Set "If there's no input" to **Get Clipboard**.
4. Add **Get URLs from Input**. Set its input to **Shortcut Input**.
5. Add **Expand URL**.
6. Add **URL Encode**.
7. Add **Text**. Type `https://tarrasse.github.io/gmaps2waze/?go=1&url=`, then insert the variable **URL Encoded Text**.
8. Add **Open URLs**.

Use: in Google Maps, tap Share, then More, then "Maps to Waze". The page opens Waze at once (`go=1`).

A generated `.shortcut` file was tried first. After import, the actions "Get URLs from Input", "Expand URL" and "URL Encode" gave empty output, so the file was removed.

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

## Build

After a change to `gmaps2waze.js`, run `node build.js`. It stamps `index.html` with a new script version, so phones do not use a cached old script. `node test.js` fails if you forget.

## Tests

```bash
node test.js
```

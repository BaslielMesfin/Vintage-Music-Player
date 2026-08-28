# Music Player

A private, tactile progressive web app for listening to local music through distinct visual worlds.

The first release includes two complete presentations over one shared library:

- **Modern** — a playful editorial player with large artwork, expressive typography, and waveform progress.
- **Vinyl** — a focused stylized turntable with a record, sleeve, tonearm progress, and precise controls.

## Features

- Local audio import with embedded metadata and artwork extraction
- One-click freely licensed demo track for testing the player immediately
- App-managed offline storage using IndexedDB
- Instant world switching without losing the current page or playback state
- Songs, albums, artists, playlists, favorites, and recent collections
- Custom playlist covers and automatic cover collages
- Editable song metadata
- Confirmed online artwork lookup for missing covers
- Editable queue; selecting a song does not automatically queue its collection
- Media Session integration for operating-system playback controls
- Installable PWA with an offline application shell
- Responsive desktop/tablet UI and portrait-focused phone layouts
- Automatic support for the system Reduce Motion preference

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Verify

```bash
npm test
npm run build
```

## Product direction

See [docs/DESIGN.md](docs/DESIGN.md) for the agreed experience, interaction rules, and delivery phases.

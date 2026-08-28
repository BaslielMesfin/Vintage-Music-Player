# Music Player — Product and Design Specification

## Product statement

Music Player is a private, local-first player in which one music library can be experienced through distinct visual worlds. Worlds are not color themes: each changes the app's typography, layout, controls, browsing patterns, materials, and progress visualization while preserving the same data and playback state.

The player remains the focus. Worlds frame artwork, song information, timing, progress, and familiar controls; they do not become elaborate room simulators.

## Locked experience decisions

- The whole interface transforms when the world changes.
- World switching is instant and preserves the current page, selected content, queue, and playback position.
- Modern is the first-run world; the app later restores the last-used world.
- The first complete release contains Modern and Vinyl.
- Pocket Player and Cassette are later original devices inspired by their eras.
- Each world owns one art-directed atmosphere rather than conventional light and dark variants.
- Album colors influence only small accents and decorative echoes.
- Worlds use stylized graphics; later worlds may choose another rendering approach.
- Motion is fast and functional. The system Reduce Motion setting is respected.
- There are no interface sound effects.
- Primary artwork is always shown uncropped. Decorative echoes may transform it.
- Standard buttons remain available even when a world offers physical interactions.
- Desktop shows a compact queue; phone uses a slide-up queue.
- Phone layouts are portrait-focused close-ups. Tablets use the desktop composition.
- Libraries use world-specific browsing without environmental scenes.
- Imported songs live in app-managed storage; original files are never modified.
- Reopening restores the last paused song and position but never autoplays.
- Selecting one song plays only that song. Albums and playlists require explicit collection playback.
- Songs transition seamlessly without crossfade.
- Missing artwork uses a restrained placeholder until the user confirms an online match.
- No account, public profile, social feed, lyrics, equalizer, speed control, normalization, or visual customization is required initially.

## World language

### Modern

- Contemporary Space Grotesk/Manrope typography
- Bright, crisp paper-like background
- Oversized fully visible artwork with restrained transformed echoes
- Editorial labeling and bold title hierarchy
- Waveform/progress-line timing
- Card, grid, and list-based library browsing

### Vinyl

- Mono labels paired with geometric display typography
- Warm neutral palette and lightly mechanical materials
- Stylized record, center label, sleeve, and tonearm
- Tonearm progress plus a precise seek timeline
- Sleeve grids and lightweight flip-through presentation
- No room, furniture, weather, or collectible-decoration system

## Responsive rules

- Desktop is a two-column listening composition: main player and compact queue.
- Tablet reuses the desktop information architecture with touch-friendly controls.
- Phone centers the active device/artwork, metadata, timing, and controls.
- Phone navigation uses a persistent bottom bar; the mini-player sits above it while browsing.
- Queue and world selection open as sheets/dialogs on small screens.
- Essential touch targets remain at least approximately 40–44 pixels.

## Delivery phases

### Phase 1 — Shared foundation and Modern

Local importing, metadata, managed persistence, playback, search, library views, queue, playlists, favorites, recents, editing, responsive navigation, PWA installation, and Modern art direction.

### Phase 2 — Vinyl and first complete release

Focused turntable, record/sleeve treatment, tonearm progress, Vinyl typography, sleeve-based browsing, context-preserving world switching, and final responsive/accessibility polish.

### Phase 3 — Library refinement

Better metadata matching, richer confirmed artwork results, explicit album/playlist playback, playlist editing, backup/restore, storage management, and large-library performance work.

### Phase 4 — Pocket Player

Portrait device layout, original click-wheel interaction, compact menus, cover browsing, and world-native mini-player.

### Phase 5 — Cassette

Tape cases, label-led artwork, reel progress, tactile controls, and mixtape-focused playlist representation.

### Later

URL importing, optional private synchronization, native packaging, and other audio tools only after the core visual experience is mature.


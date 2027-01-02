# 03 — Real lyrics

**What to build:** The lyrics panel shows the lyrics embedded in the playing track's file instead of the same made-up lines for every song.

**Blocked by:** none

**Status:** ready

Spec: [Show real covers and lyrics](../spec.md), "Lyrics".

- [ ] `/api/tracks/{track_id}/lyrics` returns the embedded lyrics with their line breaks, `null` when there are none, and 404 for an unknown track.
- [ ] The track list response doesn't carry lyrics.
- [ ] Opening the panel shows the playing track's lyrics; changing track while it is open shows the new one's.
- [ ] A late answer for an earlier track never replaces the current track's lyrics.
- [ ] The panel says so when a track has no lyrics, and when they couldn't be loaded.
- [ ] No line is highlighted, and long lyrics scroll in the desktop and phone layouts.
- [ ] The made-up lyrics are gone from the code.

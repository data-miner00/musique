# 03 — Real lyrics

**What to build:** The lyrics panel shows the lyrics embedded in the playing track's file instead of the same made-up lines for every song.

**Blocked by:** none

**Status:** done

Spec: [Show real covers and lyrics](../spec.md), "Lyrics".

- [x] `/api/tracks/{track_id}/lyrics` returns the embedded lyrics with their line breaks, `null` when there are none, and 404 for an unknown track.
- [x] The track list response doesn't carry lyrics.
- [x] Opening the panel shows the playing track's lyrics; changing track while it is open shows the new one's.
- [x] A late answer for an earlier track never replaces the current track's lyrics.
- [x] The panel says so when a track has no lyrics, and when they couldn't be loaded.
- [x] No line is highlighted, and long lyrics scroll in the desktop and phone layouts.
- [x] The made-up lyrics are gone from the code.

## Comments

Implemented on 2027-01-02, and checked in headless Chromium against a Docker build in desktop and phone layouts: the owner's track shows all 69 lines and scrolls, a track without lyrics says so, and a failed request says so and is retried when the panel is reopened.

Also changed: the lyrics button in the now-playing bar used to only light up. It now opens the full-screen player with the lyrics showing.

Review found that a file damaged after the scan could make the lyrics and cover requests answer 500. Both now answer 404.

Known limits, left as they are:

- If a file holds several lyrics with the same language and description, which the ID3 rules forbid, mutagen keeps only the last one.
- With nothing playing, the panel says "No lyrics for this song."

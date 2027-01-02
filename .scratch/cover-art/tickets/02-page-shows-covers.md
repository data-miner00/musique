# 02 — The page shows covers

**What to build:** Real covers replace the striped placeholder everywhere it appears, and show on the lock screen. Tracks without a cover keep the stripes.

**Blocked by:** 01 — The backend finds and serves covers

**Status:** ready

Spec: [Show real covers and lyrics](../spec.md), "Showing covers".

- [ ] Covers show in the home page, sidebar, library, playlist, search and queue lists, the now-playing bar, the mini player and the full-screen player.
- [ ] "All Tracks" shows the cover of its first track that has one.
- [ ] The stripes show when there is no cover, while it loads, and when it fails to load.
- [ ] After a failed cover, moving to a track with a working one shows it.
- [ ] Non-square covers are cropped, not stretched, and keep the rounded corners.
- [ ] Covers in lists load lazily.
- [ ] The media session carries the current track's cover.
- [ ] Checked in Docker with the real music folder, in desktop and phone layouts.

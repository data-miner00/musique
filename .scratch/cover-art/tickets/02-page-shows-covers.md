# 02 — The page shows covers

**What to build:** Real covers replace the striped placeholder everywhere it appears, and show on the lock screen. Tracks without a cover keep the stripes.

**Blocked by:** 01 — The backend finds and serves covers

**Status:** done

Spec: [Show real covers and lyrics](../spec.md), "Showing covers".

- [x] Covers show in the home page, sidebar, library, playlist, search and queue lists, the now-playing bar, the mini player and the full-screen player.
- [x] "All Tracks" shows the cover of its first track that has one.
- [x] The stripes show when there is no cover, while it loads, and when it fails to load.
- [x] After a failed cover, moving to a track with a working one shows it.
- [x] Non-square covers are cropped, not stretched, and keep the rounded corners.
- [x] Covers in lists load lazily.
- [x] The media session carries the current track's cover.
- [x] Checked in Docker with the real music folder, in desktop and phone layouts.

## Comments

Implemented on 2027-01-02, and checked in headless Chromium against a Docker build: the real music folder in desktop and phone layouts, a folder with a track that has no cover, and covers that fail to load. One desktop visit downloads the owner's cover once. The lock screen was only checked as far as the cover handed to the browser, not on a real phone.

Review found that a cover that failed once stayed hidden for the rest of an album, because its tracks share one address. `Cover` now takes the track or playlist itself, so the next track tries again.

The Svelte autofixer that `frontend/CLAUDE.md` asks for wasn't available in the session; `svelte-check` and ESLint stood in for it.

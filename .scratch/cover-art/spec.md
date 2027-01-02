# Show real covers and lyrics

## Problem Statement

Every track and playlist in Musique shows a striped placeholder, even when the mp3 file has a cover embedded in it. The phone's lock screen shows no picture either. The lyrics panel shows the same made-up lines for every song, even when the file has its real lyrics embedded.

## Solution

The scan notes which tracks have a cover, and the backend serves it straight from the mp3 file. The page shows it everywhere the placeholder appears today, and the placeholder stays for tracks without one. The lyrics panel shows the lyrics embedded in the playing track's file, or says that there are none.

## User Stories

1. As the owner, I want to see a track's own cover in lists, the now-playing bar and the full-screen player, so that I recognise songs at a glance.
2. As the owner, I want a playlist to show a cover from one of its tracks, so that the home page and sidebar look like my music.
3. As the owner, I want the cover on my phone's lock screen, so that the media controls look right.
4. As the owner, I want tracks without a cover, or with a damaged one, to keep the striped placeholder, so that I never see a broken image.
5. As the owner, I want covers to load once and then come from the browser's cache, so that browsing on my phone stays quick.
6. As the owner, I want a changed cover to show after I restart the app, so that caching never leaves me with the old one.
7. As the owner, I want to read the real lyrics of the playing track, so that I can follow along.
8. As the owner, I want the panel to say so when a track has no lyrics, so that I never see another song's or made-up words.

## Implementation Decisions

**Finding covers (backend scan)**

- **Source:** pictures embedded in the mp3's ID3 tags (`APIC` frames). The front cover wins; otherwise the first usable picture is used.
- **Accepted formats:** JPEG, PNG, WebP and GIF, recognised by their first bytes. The type written in the tag is not trusted. Anything else, including a link in place of image data, counts as no cover.
- **Cover id:** a hash of the image bytes. Tracks on one album with the same picture share one id, so the browser downloads it once.
- **Memory:** the Library keeps the cover id and which file holds it, never the image itself.
- **A bad picture never drops a track.** It is listed without a cover. (A file whose whole tag header is broken is still skipped by the scan, as before.)

**Serving covers (backend API)**

- **`GET /api/covers/{cover_id}`** reads the picture from the mp3 on each request and returns it with its detected type and `X-Content-Type-Options: nosniff`.
- **Caching:** `public, max-age=31536000, immutable`. The id changes whenever the picture does, so this is safe.
- **404** for an unknown id, a missing file, or a file whose picture no longer matches the id. The next restart picks up the new one.
- **`cover_id`** (string or null) is added to each track and playlist in the existing responses. A playlist uses its first track that has a cover, in playlist order.

**Showing covers (frontend)**

- **The `Cover` component** takes the track or playlist it is for. The stripes stay as its background, so they show while the image loads, when it fails, and when there is none. After a failure, the next track tries again, even if it shares the same cover.
- **Images** fill the square (cropped, not stretched), load lazily, and have empty alt text because the title is always beside them.
- **"All Tracks"** is built in the page, so it picks its cover there by the same rule.
- **Lock screen:** the media session gets the current track's cover.

**Lyrics**

- **Source:** the unsynchronised lyrics embedded in the mp3's ID3 tags (`USLT` frames). The first one with any text is used. Line breaks and section labels such as `[Chorus]` are kept as written.
- **`GET /api/tracks/{track_id}/lyrics`** reads them from the mp3 on request and returns `{"lyrics": string or null}`. It returns 404 for an unknown track. Lyrics stay out of the track list, which would otherwise grow with text nobody is looking at.
- **Loading:** the page asks for lyrics when the panel is open, and again when the track changes while it is open. A late answer for an earlier track is ignored.
- **Display:** plain scrolling text. These lyrics have no timing, so no line is highlighted and the panel doesn't scroll by itself. The made-up lines are removed.
- **Opening:** the lyrics button in the now-playing bar opens the full-screen player with the lyrics showing, like the queue button beside it. Until now it only lit up.
- **No lyrics:** the panel says "No lyrics for this song". A failed request says the lyrics couldn't be loaded.

## Testing Decisions

- **Scan tests use real mp3 files:** copies of the smoke test's `Silence.mp3`, tagged by the test with mutagen. The existing fakes can't show that real tags are read correctly.
- **HTTP tests** check status, type, bytes and cache headers through the existing test client.
- **Frontend tests** cover the `Cover` component (image, no image, failed image) the "All Tracks" cover, and the lyrics states: loaded, none, failed, and a late answer for an earlier track.
- **By hand:** the real music folder in Docker, in desktop and phone layouts.

## Out of Scope

- **Image files beside the music** (`cover.jpg`, `folder.jpg`).
- **Resized thumbnails.** Lists load full-size covers, which are about 300 KB in the owner's file. Lazy loading and caching should be enough on a home network. Revisit if a large Library feels slow.
- **Timed lyrics,** `.lrc` files and looking lyrics up online.
- **Year and genre tags.** The owner's file has neither, so nothing would change on screen.
- **SQLite, a rescan without a restart, album and artist pages, and editing tags.**

## Further Notes

- The owner's one track has a 295 KB JPEG front cover but no album tag, so it will keep showing "Unknown Album". It also has full embedded lyrics, so both features will show for it straight away.
